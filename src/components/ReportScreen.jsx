import { useState, useEffect } from 'react';
import { analyzeGaps, generateLearningPlan, generateFinalAssessment } from '../services/claude';
import { calculatePerSkillScore, calculateConfidence, calculateOverallScore } from '../services/scoring';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';

export default function ReportScreen({ skills, scores, conversations, claimedLevels, jd, resumeText, historicalReport, userRole, onSaveDashboard, onRestart }) {
  const [gaps, setGaps] = useState([]);
  const [learningPlan, setLearningPlan] = useState([]);
  const [finalAssessment, setFinalAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedItems, setExpandedItems] = useState({});
  const [expandedSkills, setExpandedSkills] = useState({});
  const [simulatedSkills, setSimulatedSkills] = useState(new Set());

  useEffect(() => {
    if (historicalReport) {
      setGaps(historicalReport.gaps || []);
      setLearningPlan(historicalReport.learningPlan || []);
      setFinalAssessment(historicalReport.finalAssessment || null);
      setLoading(false);
    } else {
      generateReport();
    }
  }, [historicalReport]);

  async function generateReport() {
    setLoading(true);
    setError('');
    
    let genGaps = [];
    let genLearningPlan = [];
    let genAssessment = null;

    try {
      // Filter out the pseudo-skill for gap analysis
      const actualSkills = skills.filter(s => !s.is_resume_verification);
      genGaps = await analyzeGaps(actualSkills, scores);
      setGaps(genGaps);

      // Generate deep analytical assessment and learning plan in parallel
      // to improve perceived performance and ensure all data arrives sooner.
      const [assessmentRes, planRes] = await Promise.allSettled([
        generateFinalAssessment(skills, scores, conversations, jd, resumeText),
        generateLearningPlan(genGaps)
      ]);

      if (assessmentRes.status === 'fulfilled') {
        genAssessment = assessmentRes.value;
        setFinalAssessment(genAssessment);
      } else {
        console.error('Final assessment error:', assessmentRes.reason);
        setError('Failed to generate deep analysis: ' + assessmentRes.reason.message);
      }

      if (planRes.status === 'fulfilled') {
        genLearningPlan = Array.isArray(planRes.value) ? planRes.value : [];
        setLearningPlan(genLearningPlan);
      } else {
        console.error('Learning plan error:', planRes.reason);
        setError('Learning plan generation failed: ' + planRes.reason.message);
      }

      // Save the generated dashboard to DB if onSaveDashboard is provided
      if (onSaveDashboard) {
        await onSaveDashboard({
          gaps: genGaps,
          learningPlan: genLearningPlan,
          finalAssessment: genAssessment
        });
      }

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function retryLearningPlan() {
    setError('');
    try {
      const plan = await generateLearningPlan(gaps);
      setLearningPlan(Array.isArray(plan) ? plan : []);
    } catch (err) {
      console.error('Learning plan retry error:', err);
      setError('Learning plan retry failed.');
    }
  }

  function toggleExpand(index) {
    setExpandedItems(prev => ({ ...prev, [index]: !prev[index] }));
  }

  function toggleSkillExpand(skillName) {
    setExpandedSkills(prev => ({ ...prev, [skillName]: !prev[skillName] }));
  }

  // --- Hybrid Aggregation ---
  const skillEvaluations = finalAssessment?.skill_evaluations || [];
  
  // Calculate Actual Job Fit Score
  const actualJobFitScore = skillEvaluations.length > 0 
    ? calculateOverallScore(skillEvaluations, skills) 
    : 0;

  // Radar Data based on Hybrid Per-Skill Scores
  const actualSkillsList = skills.filter(s => !s.is_resume_verification);
  const radarData = actualSkillsList.map(s => {
    const evalData = skillEvaluations.find(e => e.skill.toLowerCase() === s.skill.toLowerCase() || e.skill.includes(s.skill) || s.skill.includes(e.skill));
    const isSimulated = simulatedSkills.has(s.skill);
    const hybridScore = evalData ? calculatePerSkillScore(evalData.questions) : (scores[s.skill] || 0);
    const finalScore = isSimulated ? Math.max(hybridScore, 8) : hybridScore; // Simulated skills get an 8/10
    
    const reqLevelMap = { beginner: 3, intermediate: 6, advanced: 10, expert: 10 };
    
    return {
      subject: s.skill,
      A: finalScore,
      B: reqLevelMap[s.required_level?.toLowerCase()] || 5,
      fullMark: 10,
    };
  });

  // Calculate simulated Job Fit Score
  const projectedJobFitScore = skillEvaluations.length > 0
    ? calculateOverallScore(skillEvaluations.map(e => {
        if (simulatedSkills.has(e.skill)) {
          // Mock a perfect score for simulated skill
          return { ...e, questions: [{ difficulty: 'Hard', rubric: { conceptual: 3, practical: 3, depth: 2, clarity: 2 } }] };
        }
        return e;
      }), skills)
    : 0;

  // Calculate Time to Job Ready
  const timeToJobReady = learningPlan.reduce((total, item) => {
    const weeksMatch = item.time_estimate?.match(/(\d+)/);
    if (weeksMatch) {
      return total + parseInt(weeksMatch[1], 10);
    }
    return total;
  }, 0);

  function getGapBadge(gap) {
    const g = (gap || 'none').toLowerCase();
    if (g === 'none') return { class: 'badge-none', label: 'No Gap' };
    if (g === 'minor') return { class: 'badge-minor', label: 'Minor Gap' };
    return { class: 'badge-major', label: 'Major Gap' };
  }

  function getScoreColor(score) {
    if (score >= 8) return 'text-emerald-400';
    if (score >= 4) return 'text-amber-400';
    return 'text-rose-400';
  }

  function getResourceIcon(type) {
    switch ((type || '').toLowerCase()) {
      case 'course': return '🎓';
      case 'documentation': return '📄';
      case 'video': return '▶️';
      case 'book': return '📚';
      case 'tutorial': return '💻';
      default: return '🔗';
    }
  }

  // Static fallback data so dropdowns always have content immediately
  function getStaticSkillData(skillName) {
    const s = skillName.toLowerCase().trim();
    const data = {
      'react': {
        courses: ['React - The Complete Guide (Udemy)', 'Full Stack Open - React (Helsinki)', 'Epic React by Kent C. Dodds'],
        topics: ['JSX & Component Lifecycle', 'Hooks (useState, useEffect, useContext)', 'State Management (Redux / Zustand)', 'React Router & Navigation', 'Performance Optimization & Memoization'],
        timeline: '3-4 weeks'
      },
      'javascript': {
        courses: ['JavaScript: Understanding the Weird Parts (Udemy)', 'The Complete JavaScript Course (Udemy)', 'JavaScript.info (Free)'],
        topics: ['Closures & Scope', 'Promises, Async/Await', 'Prototypes & Inheritance', 'ES6+ Features (Destructuring, Spread, Modules)', 'Error Handling & Debugging'],
        timeline: '3-4 weeks'
      },
      'css': {
        courses: ['CSS - The Complete Guide (Udemy)', 'Advanced CSS and Sass (Udemy)', 'CSS for JavaScript Developers (Josh Comeau)'],
        topics: ['Flexbox & Grid Layout', 'Responsive Design & Media Queries', 'CSS Variables & Custom Properties', 'Animations & Transitions', 'Specificity & Cascade'],
        timeline: '2-3 weeks'
      },
      'tailwind': {
        courses: ['Tailwind CSS From Scratch (Udemy)', 'Official Tailwind CSS Docs', 'Tailwind CSS Masterclass (Udemy)'],
        topics: ['Utility-First Workflow', 'Responsive Design with Tailwind', 'Custom Themes & Configuration', 'Component Patterns & @apply', 'Dark Mode Implementation'],
        timeline: '1-2 weeks'
      },
      'typescript': {
        courses: ['Understanding TypeScript (Udemy)', 'TypeScript Deep Dive (Free)', 'No BS TS by Jack Herrington (YouTube)'],
        topics: ['Type Annotations & Interfaces', 'Generics & Utility Types', 'Type Guards & Narrowing', 'Module System & Declaration Files', 'Integration with React'],
        timeline: '2-3 weeks'
      },
      'node': {
        courses: ['The Complete Node.js Developer Course (Udemy)', 'Node.js Design Patterns (Book)', 'Node.js - The Complete Guide (Udemy)'],
        topics: ['Event Loop & Async Patterns', 'Express.js & REST APIs', 'Middleware & Error Handling', 'Database Integration (MongoDB/PostgreSQL)', 'Authentication & Security'],
        timeline: '3-4 weeks'
      },
      'python': {
        courses: ['100 Days of Code - Python (Udemy)', 'Automate the Boring Stuff (Free)', 'Python for Everybody (Coursera)'],
        topics: ['Data Structures & Algorithms', 'OOP & Design Patterns', 'File I/O & Exception Handling', 'Libraries (NumPy, Pandas)', 'API Development with Flask/FastAPI'],
        timeline: '3-4 weeks'
      },
      'sql': {
        courses: ['The Complete SQL Bootcamp (Udemy)', 'SQL for Data Science (Coursera)', 'Mode Analytics SQL Tutorial (Free)'],
        topics: ['JOINs & Subqueries', 'Aggregation & GROUP BY', 'Window Functions', 'Indexing & Query Optimization', 'Database Design & Normalization'],
        timeline: '2-3 weeks'
      },
      'docker': {
        courses: ['Docker & Kubernetes: The Practical Guide (Udemy)', 'Docker Deep Dive (Pluralsight)', 'Docker Docs Getting Started (Free)'],
        topics: ['Containers vs VMs', 'Dockerfile & Image Building', 'Docker Compose & Multi-Container Apps', 'Volumes & Networking', 'CI/CD Integration'],
        timeline: '2 weeks'
      },
      'git': {
        courses: ['Git & GitHub Bootcamp (Udemy)', 'Pro Git Book (Free)', 'Git for Professionals (YouTube - Fireship)'],
        topics: ['Branching & Merging Strategies', 'Rebasing & Cherry-Picking', 'Conflict Resolution', 'Git Hooks & Workflows', 'GitHub Actions Basics'],
        timeline: '1 week'
      },
    };
    // Find a match or generate a generic fallback
    const match = Object.keys(data).find(k => s.includes(k) || k.includes(s));
    if (match) return data[match];
    // Generic fallback for any skill
    return {
      courses: [`${skillName} - Complete Guide (Udemy)`, `${skillName} Fundamentals (Coursera)`, `Learn ${skillName} (YouTube - FreeCodeCamp)`],
      topics: [`Core ${skillName} Concepts`, `${skillName} Best Practices`, `Hands-on ${skillName} Projects`, `${skillName} in Real-World Applications`, `Advanced ${skillName} Patterns`],
      timeline: '2-3 weeks'
    };
  }

  const recommendation = finalAssessment?.qualitative_analysis?.hire_recommendation?.toLowerCase() || '';
  const isRecruiter = userRole === 'recruiter';

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center relative z-10">
        <div className="glass-card glow-purple p-12 text-center animate-fade-in-up max-w-md">
          <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center animate-pulse">
            <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-dark-200 mb-2">Generating Deep Analysis</h2>
          <p className="text-dark-500 text-sm mb-6">Evaluating your responses against our scoring rubric...</p>
          <div className="loading-dots">
            <span></span><span></span><span></span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-12 relative z-10 bg-slate-950 text-slate-200 font-sans">
      {/* Header */}
      <header className="glass-card rounded-none border-t-0 border-x-0 px-6 py-4 mb-8 bg-slate-900/50 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center shadow-lg">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-fuchsia-400">Analytical Dashboard</h1>
          </div>
          <button
            onClick={onRestart}
            className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 text-xs font-semibold hover:bg-slate-800 hover:text-white transition-all"
          >
            ← Back to Assessment
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4">
        {error && !error.includes('Learning plan') && (
          <div className="mb-6 flex items-center gap-2 text-rose-400 text-sm bg-rose-500/10 border border-rose-500/20 rounded-lg px-4 py-3">
            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01" />
            </svg>
            {error}
          </div>
        )}

        {/* Top Summary Banner */}
        <div className={`grid grid-cols-1 gap-6 mb-8 ${isRecruiter ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
          {/* Overall Score */}
          <div className="bg-white/5 border border-white/10 backdrop-blur-md p-6 rounded-2xl flex flex-col items-center justify-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 blur-2xl rounded-full transform translate-x-1/2 -translate-y-1/2" />
            <h2 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-4">Job Fit Score</h2>
            <div className="relative w-28 h-28 flex-shrink-0 mb-2">
              <svg className="w-full h-full score-ring transform -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(51,65,85,0.5)" strokeWidth="8" />
                <circle
                  cx="60" cy="60" r="52"
                  fill="none"
                  strokeWidth="8"
                  strokeLinecap="round"
                  className="transition-all duration-1000 ease-out drop-shadow-[0_0_8px_rgba(99,102,241,0.5)]"
                  style={{
                    stroke: actualJobFitScore >= 70 ? '#10b981' : actualJobFitScore >= 40 ? '#f59e0b' : '#f43f5e',
                    strokeDasharray: `${actualJobFitScore * 3.267} 326.7`,
                  }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-3xl font-extrabold ${actualJobFitScore >= 70 ? 'text-emerald-400' : actualJobFitScore >= 40 ? 'text-amber-400' : 'text-rose-400'}`}>
                  {actualJobFitScore}%
                </span>
              </div>
            </div>
            <p className="text-slate-500 text-xs text-center font-medium mt-1">You are {actualJobFitScore}% ready for this role</p>
          </div>

          {/* Resume Truthfulness Score (Recruiter Only) */}
          {isRecruiter && (
            <div className="bg-white/5 border border-white/10 backdrop-blur-md p-6 rounded-2xl flex flex-col justify-center items-center relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 blur-2xl rounded-full transform translate-x-1/2 -translate-y-1/2" />
              <h2 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-4">Resume Truthfulness</h2>
              <div className={`text-4xl font-black mb-3 text-center ${
                (finalAssessment?.resume_truthfulness_score || 0) >= 80 ? 'text-emerald-400 drop-shadow-[0_0_10px_rgba(16,185,129,0.4)]' :
                (finalAssessment?.resume_truthfulness_score || 0) >= 50 ? 'text-amber-400 drop-shadow-[0_0_10px_rgba(245,158,11,0.4)]' :
                'text-rose-400 drop-shadow-[0_0_10px_rgba(244,63,94,0.4)]'
              }`}>
                {finalAssessment?.resume_truthfulness_score || 0}/100
              </div>
              <p className="text-slate-300 text-xs text-center mt-2 leading-relaxed">
                {finalAssessment?.resume_truthfulness_explanation || 'Analyzing resume vs reality...'}
              </p>
            </div>
          )}

          {/* Recommendation / Areas to Focus On */}
          {isRecruiter ? (
            <div className="bg-white/5 border border-white/10 backdrop-blur-md p-6 rounded-2xl flex flex-col justify-center relative overflow-hidden">
               <div className="absolute top-0 right-0 w-32 h-32 bg-fuchsia-500/10 blur-2xl rounded-full transform translate-x-1/2 -translate-y-1/2" />
               <h2 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-4">Recommendation</h2>
               <div className={`text-xl font-black mb-2 uppercase tracking-wider ${
                 recommendation === 'hire' ? 'text-emerald-400 drop-shadow-[0_0_10px_rgba(16,185,129,0.4)]' :
                 recommendation === 'no hire' ? 'text-rose-400 drop-shadow-[0_0_10px_rgba(244,63,94,0.4)]' :
                 'text-amber-400 drop-shadow-[0_0_10px_rgba(245,158,11,0.4)]'
               }`}>
                 {finalAssessment?.qualitative_analysis?.hire_recommendation || 'Pending'}
               </div>
               {finalAssessment?.recruiter_notes && (
                 <div className="mt-2 space-y-2 text-xs text-slate-300">
                   <p><span className="font-semibold text-slate-400">Suitability:</span> {finalAssessment.recruiter_notes.suitability}</p>
                   <p><span className="font-semibold text-slate-400">Strengths:</span> {finalAssessment.recruiter_notes.key_strengths}</p>
                   <p><span className="font-semibold text-slate-400">Risks:</span> {finalAssessment.recruiter_notes.key_risks}</p>
                   <p><span className="font-semibold text-slate-400">Next Step:</span> {finalAssessment.recruiter_notes.next_steps}</p>
                 </div>
               )}
            </div>
          ) : (
            <div className="bg-white/5 border border-white/10 backdrop-blur-md p-6 rounded-2xl flex flex-col justify-center relative overflow-hidden">
               <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 blur-2xl rounded-full transform translate-x-1/2 -translate-y-1/2" />
               <h2 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-4">Areas to Focus On</h2>
               <p className="text-slate-300 text-sm leading-relaxed">
                 {finalAssessment?.candidate_recommendation || 'Analyzing your assessment to find the best areas for improvement...'}
               </p>
            </div>
          )}

          {/* AI Usage & Job Ready */}
          <div className="bg-white/5 border border-white/10 backdrop-blur-md p-6 rounded-2xl flex flex-col justify-between">
            {isRecruiter ? (
              <div>
                <h2 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-2 flex justify-between">
                  <span>AI Usage Probability</span>
                  <span className={finalAssessment?.ai_probability > 60 ? 'text-rose-400' : 'text-emerald-400'}>
                    {finalAssessment?.ai_probability || 0}%
                  </span>
                </h2>
                <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden mb-2">
                  <div 
                    className={`h-full rounded-full ${finalAssessment?.ai_probability > 60 ? 'bg-rose-500' : 'bg-emerald-500'}`} 
                    style={{ width: `${finalAssessment?.ai_probability || 0}%` }}
                  />
                </div>
                <p className="text-xs text-slate-400 mt-3 leading-relaxed">{finalAssessment?.ai_reasoning}</p>
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-center items-center">
                <svg className="w-8 h-8 text-indigo-400 mb-2 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            )}
            
            <div className={`mt-4 pt-4 ${isRecruiter ? 'border-t border-slate-800' : ''} text-center`}>
               <h2 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-1">Time to Job Ready</h2>
               <div className="text-2xl font-bold text-indigo-400">
                 {timeToJobReady > 0 ? `~${timeToJobReady} Weeks` : 'Ready Now!'}
               </div>
            </div>
          </div>
        </div>

        {/* Score Explanation Row */}
        {finalAssessment?.assessment_score_explanation && (
          <div className="bg-indigo-900/20 border border-indigo-500/20 rounded-2xl p-6 mb-8 flex items-start gap-4">
            <div className="mt-1 w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center flex-shrink-0 text-indigo-400">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold text-indigo-300 uppercase tracking-widest mb-2">Why this score?</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {finalAssessment.assessment_score_explanation}
              </p>
            </div>
          </div>
        )}

        {/* Middle Section: Radar & Qualitative */}
        <div className={`grid grid-cols-1 gap-6 mb-12 ${isRecruiter ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
          {/* Radar Chart (Recruiter Only) */}
          {isRecruiter && (
            <div className="lg:col-span-1 bg-white/5 border border-white/10 backdrop-blur-md p-6 rounded-2xl flex flex-col items-center min-h-[350px]">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Skill Proficiency Map</h3>
              <div className="w-full flex-1" style={{ minHeight: '250px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                    <PolarGrid stroke="#334155" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 10]} tick={false} axisLine={false} />
                    <Radar name="Assessed" dataKey="A" stroke="#818cf8" fill="#818cf8" fillOpacity={0.5} />
                    <Radar name="Required" dataKey="B" stroke="#34d399" fill="#34d399" fillOpacity={0.2} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex gap-4 text-[10px] text-slate-400 mt-4">
                <span className="flex items-center gap-1"><div className="w-2 h-2 bg-indigo-400 rounded-sm"></div> Assessed</span>
                <span className="flex items-center gap-1"><div className="w-2 h-2 bg-emerald-400 rounded-sm opacity-50"></div> Required</span>
              </div>
            </div>
          )}

          {/* Qualitative Layer */}
          <div className={`${isRecruiter ? 'lg:col-span-2' : 'lg:col-span-2'} grid grid-cols-1 md:grid-cols-2 gap-6`}>
             <div className="bg-emerald-500/5 border border-emerald-500/20 p-6 rounded-2xl flex flex-col">
               <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                 <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                 Core Strengths
               </h3>
               <ul className="space-y-3 flex-1">
                 {finalAssessment?.qualitative_analysis?.strengths?.map((s, i) => (
                   <li key={i} className="text-sm text-slate-300 flex items-start gap-2">
                     <span className="text-emerald-500 mt-0.5">•</span>
                     {s}
                   </li>
                 ))}
               </ul>
             </div>

             <div className="bg-rose-500/5 border border-rose-500/20 p-6 rounded-2xl flex flex-col">
               <h3 className="text-sm font-bold text-rose-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                 <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                 Areas for Improvement
               </h3>
               <ul className="space-y-3 flex-1">
                 {finalAssessment?.qualitative_analysis?.weaknesses?.map((w, i) => (
                   <li key={i} className="text-sm text-slate-300 flex items-start gap-2">
                     <span className="text-rose-500 mt-0.5">•</span>
                     {w}
                   </li>
                 ))}
               </ul>
             </div>
          </div>
        </div>

        {/* Experience & Projects Alignment (Recruiter Only) */}
        {isRecruiter && finalAssessment?.experience_alignment && (
          <div className="bg-white/5 border border-white/10 backdrop-blur-md p-6 rounded-2xl mb-12">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-widest mb-3 flex items-center gap-2">
              <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              Experience & Projects Alignment
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              {finalAssessment.experience_alignment}
            </p>
          </div>
        )}

        {/* Deep Quantitative Rubric Layer (Candidate Only) */}
        {!isRecruiter && (
          <div className="mb-12">
            <h3 className="text-lg font-bold text-slate-100 mb-6 flex items-center gap-2">
              <svg className="w-5 h-5 text-fuchsia-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2-2h-2a2 2 0 01-2-2z" />
              </svg>
              Rubric-Based Detailed Analysis
            </h3>
            
            <div className="space-y-4">
              {skillEvaluations.map((evalData, i) => {
                const hybridScore = calculatePerSkillScore(evalData.questions);
                const confidence = calculateConfidence(evalData.questions);
                const isExpanded = expandedSkills[evalData.skill];

                return (
                  <div key={i} className={`bg-white/5 border transition-all duration-300 rounded-xl overflow-hidden ${isExpanded ? 'border-fuchsia-500/30 shadow-[0_0_15px_rgba(217,70,239,0.1)]' : 'border-white/10 hover:border-white/20'}`}>
                    {/* Accordion Header */}
                    <button 
                      onClick={() => toggleSkillExpand(evalData.skill)}
                      className="w-full px-6 py-5 flex items-center justify-between text-left focus:outline-none"
                    >
                      <div className="flex items-center gap-6">
                        <h4 className="text-base font-bold text-slate-200 min-w-[120px]">{evalData.skill}</h4>
                        <div className="flex items-center gap-4 text-xs font-medium uppercase tracking-wider text-slate-500">
                          <span className="bg-slate-800 px-3 py-1 rounded-md">Score: <span className={`font-bold ml-1 ${getScoreColor(hybridScore)}`}>{hybridScore}/10</span></span>
                        </div>
                      </div>
                      <div className={`w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center transition-transform duration-300 ${isExpanded ? 'rotate-180 bg-fuchsia-500/20 text-fuchsia-400' : 'text-slate-400'}`}>
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
                      </div>
                    </button>

                    {/* Accordion Body */}
                    {isExpanded && (
                      <div className="px-6 pb-6 border-t border-white/5 pt-4 bg-slate-900/50">
                        <div className="space-y-6">
                          {evalData.questions?.map((q, j) => {
                            const r = q.rubric || {};
                            const totalQScore = (r.conceptual||0) + (r.practical||0) + (r.depth||0) + (r.clarity||0);
                            const diffClass = q.difficulty?.toLowerCase() === 'hard' ? 'text-rose-400 bg-rose-400/10' : q.difficulty?.toLowerCase() === 'medium' ? 'text-amber-400 bg-amber-400/10' : 'text-emerald-400 bg-emerald-400/10';

                            return (
                              <div key={j} className="bg-slate-950/50 border border-slate-800 rounded-lg p-5">
                                <div className="flex justify-between items-start mb-3">
                                  <h5 className="text-sm font-semibold text-slate-300 flex-1 mr-4">Q: {q.question}</h5>
                                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-current ${diffClass}`}>
                                      {q.difficulty}
                                    </span>
                                    <span className={`text-xs font-black ${getScoreColor(totalQScore)}`}>{totalQScore}/10</span>
                                  </div>
                                </div>
                                <p className="text-xs text-slate-400 italic mb-4 pb-4 border-b border-slate-800 border-dashed">
                                  "{q.candidate_answer_summary}"
                                </p>
                                
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                  <div>
                                    <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">Conceptual (0-3)</div>
                                    <div className="flex gap-1">
                                      {[1,2,3].map(n => <div key={n} className={`h-1.5 flex-1 rounded-full ${n <= (r.conceptual||0) ? 'bg-indigo-400 shadow-[0_0_5px_rgba(129,140,248,0.5)]' : 'bg-slate-800'}`} />)}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">Practical (0-3)</div>
                                    <div className="flex gap-1">
                                      {[1,2,3].map(n => <div key={n} className={`h-1.5 flex-1 rounded-full ${n <= (r.practical||0) ? 'bg-fuchsia-400 shadow-[0_0_5px_rgba(232,121,249,0.5)]' : 'bg-slate-800'}`} />)}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">Depth (0-2)</div>
                                    <div className="flex gap-1">
                                      {[1,2].map(n => <div key={n} className={`h-1.5 flex-1 rounded-full ${n <= (r.depth||0) ? 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.5)]' : 'bg-slate-800'}`} />)}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">Clarity (0-2)</div>
                                    <div className="flex gap-1">
                                      {[1,2].map(n => <div key={n} className={`h-1.5 flex-1 rounded-full ${n <= (r.clarity||0) ? 'bg-amber-400 shadow-[0_0_5px_rgba(251,191,36,0.5)]' : 'bg-slate-800'}`} />)}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Skill Gaps & Recommended Resources */}
        {gaps.filter(g => g.gap !== 'none').length > 0 && (
          <div className="mb-12">
            <h3 className="text-lg font-bold text-slate-100 mb-6 flex items-center gap-2">
              <svg className="w-5 h-5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              Skill Gaps
            </h3>
            <div className="grid grid-cols-1 gap-4">
              {gaps.filter(g => g.gap !== 'none').map((g, i) => {
                // Robust, case-insensitive skill matching
                const planItem = learningPlan.find(p => 
                  p.skill.toLowerCase().trim() === g.skill.toLowerCase().trim() ||
                  p.skill.toLowerCase().includes(g.skill.toLowerCase().trim()) ||
                  g.skill.toLowerCase().includes(p.skill.toLowerCase().trim())
                );
                const isExpanded = expandedItems[`gap-${i}`];
                
                return (
                  <div key={i} className="bg-white/5 border border-white/10 rounded-xl overflow-hidden transition-all duration-300">
                    <button 
                      onClick={() => toggleExpand(`gap-${i}`)}
                      className="w-full px-5 py-4 flex items-center justify-between text-left focus:outline-none hover:bg-white/5"
                    >
                      <div>
                        <h4 className="text-slate-200 font-bold text-sm">{g.skill}</h4>
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${g.gap === 'major' ? 'text-rose-400' : 'text-amber-400'}`}>
                          {g.gap} Gap
                        </span>
                      </div>
                      <div className={`w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center transition-transform duration-300 ${isExpanded ? 'rotate-180 text-indigo-400' : 'text-slate-400'}`}>
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
                      </div>
                    </button>
                    {isExpanded && (() => {
                      const staticData = getStaticSkillData(g.skill);
                      const courses = planItem?.resources?.map(r => r.name) || staticData.courses;
                      const topics = planItem?.milestones || staticData.topics;
                      const timeline = planItem?.time_estimate || staticData.timeline;
                      const description = planItem?.description || null;
                      return (
                        <div className="px-5 pb-5 pt-4 bg-slate-900/50 border-t border-white/5">
                          {/* Timeline badge */}
                          <div className="flex items-center gap-3 mb-4">
                            <div className="bg-indigo-500/10 border border-indigo-500/20 px-3 py-1.5 rounded-lg inline-flex items-center gap-2">
                              <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                              <span className="text-xs font-bold text-slate-200">{timeline}</span>
                            </div>
                            {description && <p className="text-xs text-slate-400 flex-1">{description}</p>}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {/* Courses */}
                            <div>
                              <h5 className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-2">📚 Recommended Courses</h5>
                              <ul className="space-y-1.5">
                                {courses.map((c, j) => (
                                  <li key={j} className="text-xs text-slate-300 flex items-start gap-2 bg-slate-950/50 px-3 py-2 rounded border border-slate-800">
                                    <span className="text-indigo-400 mt-0.5">🎓</span>
                                    {c}
                                  </li>
                                ))}
                              </ul>
                            </div>
                            {/* Topics */}
                            <div>
                              <h5 className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest mb-2">✅ Must-Cover Topics</h5>
                              <ul className="space-y-1.5">
                                {topics.map((t, j) => (
                                  <li key={j} className="text-xs text-slate-400 flex items-start gap-2">
                                    <span className="text-emerald-500 font-bold">•</span>
                                    {t}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Horizontal Visual Roadmap */}
        {learningPlan.length > 0 && (
          <div className="mb-12">
            <h3 className="text-lg font-bold text-slate-100 mb-8 flex items-center gap-3">
              <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              Mastery Roadmap
            </h3>
            
            <div className="relative pb-6 overflow-x-auto custom-scrollbar flex items-center">
              {learningPlan
                .sort((a, b) => (a.priority || 99) - (b.priority || 99))
                .map((item, i) => {
                  const isLast = i === learningPlan.length - 1;
                  return (
                    <div key={i} className="flex items-center">
                      <div className="flex flex-col items-center bg-white/5 border border-white/10 p-4 rounded-xl min-w-[140px]">
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Step {i + 1}</span>
                        <h4 className="text-slate-200 font-bold text-sm text-center line-clamp-1">{item.skill}</h4>
                        <span className="text-xs text-indigo-400 font-semibold mt-1">{item.time_estimate}</span>
                      </div>
                      
                      {!isLast && (
                        <div className="flex items-center px-2 text-slate-600">
                          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                          </svg>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* Job Fit Score Simulation */}
        {!isRecruiter && (
          <div className="mb-12 bg-gradient-to-br from-indigo-900/30 to-fuchsia-900/30 border border-indigo-500/30 p-8 rounded-3xl relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-64 h-64 bg-fuchsia-500/20 blur-3xl rounded-full pointer-events-none" />
          
          <div className="relative z-10">
            <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-3">
              <svg className="w-6 h-6 text-fuchsia-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
              Job Fit Simulator
            </h3>
            <p className="text-sm text-indigo-200 mb-6 max-w-2xl">
              Select the skills you plan to learn to see how your Job Fit Score would improve. We assume you will achieve an 8/10 proficiency in the selected skills.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-center">
              <div className="md:col-span-2">
                <div className="flex flex-wrap gap-3">
                  {gaps.filter(g => g.gap !== 'none').map((g, i) => {
                    const isSelected = simulatedSkills.has(g.skill);
                    return (
                      <button
                        key={i}
                        onClick={() => {
                          const newSet = new Set(simulatedSkills);
                          if (isSelected) newSet.delete(g.skill);
                          else newSet.add(g.skill);
                          setSimulatedSkills(newSet);
                        }}
                        className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-all-300 flex items-center gap-2 ${
                          isSelected 
                            ? 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-300 shadow-[0_0_15px_rgba(217,70,239,0.2)]' 
                            : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${isSelected ? 'bg-fuchsia-500 border-fuchsia-500' : 'border-slate-500'}`}>
                          {isSelected && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                        </div>
                        {g.skill}
                      </button>
                    );
                  })}
                  {gaps.filter(g => g.gap !== 'none').length === 0 && (
                    <div className="text-emerald-400 text-sm font-medium">You have no major skill gaps to simulate!</div>
                  )}
                </div>
              </div>
              
              <div className="bg-slate-900/80 border border-indigo-500/30 p-6 rounded-2xl flex flex-col items-center justify-center shadow-xl">
                <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Projected Match</h4>
                <div className="flex items-center justify-center gap-4">
                  <div className="text-center opacity-50">
                    <div className="text-2xl font-bold text-slate-400">{actualJobFitScore}%</div>
                    <div className="text-[10px] text-slate-500 uppercase">Current</div>
                  </div>
                  <svg className="w-6 h-6 text-fuchsia-400 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                  <div className="text-center">
                    <div className={`text-4xl font-black ${projectedJobFitScore > actualJobFitScore ? 'text-emerald-400 drop-shadow-[0_0_10px_rgba(16,185,129,0.5)]' : 'text-slate-200'}`}>
                      {projectedJobFitScore}%
                    </div>
                    <div className="text-[10px] text-fuchsia-400 uppercase font-bold">Projected</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        )}

      </div>
    </div>
  );
}
