import { useState, useEffect } from 'react';
import InputScreen from './components/InputScreen';
import AssessmentScreen from './components/AssessmentScreen';
import ReportScreen from './components/ReportScreen';
import LoadingScreen from './components/LoadingScreen';
import LoginScreen from './components/LoginScreen';
import HistoryScreen from './components/HistoryScreen';
import RecruiterLookupScreen from './components/RecruiterLookupScreen';
import { parseJobDescription, analyzeResume } from './services/claude';
import { useAuth } from './contexts/AuthContext';
import { saveDashboard } from './services/db';

/**
 * SkillLens — AI-powered skill assessment
 *
 * State machine:
 *   login (if not auth) → history (dashboard) → input → analyzing → assessing → report
 */
export default function App() {
  const { currentUser, userRole, logout } = useAuth();
  const [phase, setPhase] = useState('login'); 
  
  const [jd, setJd] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [skills, setSkills] = useState([]);
  const [claimedLevels, setClaimedLevels] = useState([]);
  const [scores, setScores] = useState({});
  const [conversations, setConversations] = useState({});
  const [error, setError] = useState('');

  const [historicalReport, setHistoricalReport] = useState(null);

  // Initial routing based on auth state
  useEffect(() => {
    if (currentUser && phase === 'login') {
      if (userRole === 'recruiter') {
        setPhase('recruiter_lookup');
      } else {
        setPhase('history');
      }
    } else if (!currentUser) {
      setPhase('login');
    }
  }, [currentUser, userRole, phase]);

  async function handleStart(jdText, resumeTextInput) {
    setJd(jdText);
    setResumeText(resumeTextInput);
    setHistoricalReport(null);
    setPhase('analyzing');
    setError('');

    try {
      // Phase 1: Parse JD
      const extractedSkills = await parseJobDescription(jdText);

      // Phase 2: Analyze Resume
      const claimed = await analyzeResume(resumeTextInput, extractedSkills);

      // Add a special pseudo-skill for resume verification
      const skillsWithExperience = [
        ...extractedSkills,
        {
          skill: "Resume Experience & Projects Verification",
          required_level: "advanced",
          is_resume_verification: true
        }
      ];

      setSkills(skillsWithExperience);
      setClaimedLevels(claimed);
      setPhase('assessing');
    } catch (err) {
      setError(err.message);
      setPhase('input');
    }
  }

  function handleAssessmentComplete(assessedScores, finalConversations) {
    setScores(assessedScores);
    setConversations(finalConversations);
    setPhase('report');
  }

  function handleSaveDashboard(reportData) {
    if (currentUser) {
      try {
        saveDashboard(currentUser.uid, currentUser.email, {
          jd,
          resumeText,
          skills,
          claimedLevels,
          scores,
          // Save the generated report data
          gaps: reportData.gaps,
          learningPlan: reportData.learningPlan,
          finalAssessment: reportData.finalAssessment
          // conversations omitted
        });
      } catch (err) {
        console.error("Failed to save dashboard to DB", err);
      }
    }
  }

  function handleRestart() {
    setPhase(userRole === 'recruiter' ? 'recruiter_lookup' : 'history');
    setJd('');
    setResumeText('');
    setSkills([]);
    setClaimedLevels([]);
    setScores({});
    setConversations({});
    setHistoricalReport(null);
    setError('');
  }

  function handleViewHistoryDashboard(dashboardData) {
    setJd(dashboardData.jd || '');
    setResumeText(dashboardData.resumeText || '');
    setSkills(dashboardData.skills || []);
    setClaimedLevels(dashboardData.claimedLevels || []);
    setScores(dashboardData.scores || {});
    setConversations({});
    
    // Set the historical report data to bypass generation
    setHistoricalReport({
      gaps: dashboardData.gaps || [],
      learningPlan: dashboardData.learningPlan || [],
      finalAssessment: dashboardData.finalAssessment || null
    });
    
    setPhase('report');
  }

  return (
    <div className="relative min-h-screen">
      {/* Ambient background */}
      <div className="ambient-bg" />

      {/* Top Navigation Bar */}
      {currentUser && phase !== 'login' && (
        <nav className="absolute top-0 w-full z-40 bg-slate-900/50 backdrop-blur-md border-b border-white/10 px-6 py-4 flex justify-between items-center">
          <div 
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => setPhase(userRole === 'recruiter' ? 'recruiter_lookup' : 'history')}
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <span className="font-semibold text-white tracking-wide">SkillLens</span>
          </div>
          
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-400 hidden sm:inline-block">{currentUser.email}</span>
            <button 
              onClick={() => logout()}
              className="text-sm font-medium text-slate-300 hover:text-white transition-colors border border-white/10 hover:bg-white/5 px-4 py-1.5 rounded-lg"
            >
              Log Out
            </button>
          </div>
        </nav>
      )}

      {/* Main Content Area (Add top padding if nav is present) */}
      <div className={currentUser && phase !== 'login' ? 'pt-20' : ''}>
        {/* Error toast */}
        {error && (phase === 'input' || phase === 'history' || phase === 'recruiter_lookup') && (
          <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 text-rose-400 text-sm bg-rose-500/10 border border-rose-500/20 rounded-lg px-5 py-3 shadow-xl animate-fade-in-up backdrop-blur-lg">
            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            {error}
          </div>
        )}

        {/* Screens */}
        {phase === 'login' && (
          <LoginScreen onLoginSuccess={() => {
             // App state updates handle routing
          }} />
        )}

        {phase === 'recruiter_lookup' && (
          <RecruiterLookupScreen 
            onViewDashboard={handleViewHistoryDashboard} 
          />
        )}

        {phase === 'history' && (
          <HistoryScreen 
            onViewDashboard={handleViewHistoryDashboard} 
            onNewAssessment={() => setPhase('input')}
          />
        )}

        {phase === 'input' && (
          <InputScreen onStart={handleStart} />
        )}

        {phase === 'analyzing' && (
          <LoadingScreen
            message="Analyzing Your Profile"
            subMessage="Extracting skills from the job description and analyzing your resume..."
          />
        )}

        {phase === 'assessing' && (
          <AssessmentScreen
            skills={skills}
            claimedLevels={claimedLevels}
            jd={jd}
            resumeText={resumeText}
            onComplete={handleAssessmentComplete}
          />
        )}

        {phase === 'report' && (
          <ReportScreen
            skills={skills}
            scores={scores}
            conversations={conversations}
            claimedLevels={claimedLevels}
            jd={jd}
            resumeText={resumeText}
            historicalReport={historicalReport}
            userRole={userRole}
            onSaveDashboard={handleSaveDashboard}
            onRestart={handleRestart}
          />
        )}
      </div>
    </div>
  );
}
