/**
 * Groq API service — all AI logic for SkillLens
 * Uses Groq's free tier with Llama 3.3 70B (OpenAI-compatible API).
 * Free: 30 req/min, 14,400 req/day
 */

const API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'llama-3.3-70b-versatile';

function getApiKey() {
  const key = import.meta.env.VITE_GROQ_API_KEY;
  if (!key) throw new Error('Missing VITE_GROQ_API_KEY in .env');
  return key;
}

async function callLLM(systemPrompt, messages, maxTokens = 2048, jsonMode = false) {
  const formattedMessages = [
    { role: 'system', content: systemPrompt },
    ...messages,
  ];

  const payload = {
    model: MODEL,
    messages: formattedMessages,
    max_tokens: maxTokens,
    temperature: 0.7,
  };

  if (jsonMode) {
    payload.response_format = { type: 'json_object' };
  }

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getApiKey()}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `API error ${res.status}`);
  }

  const data = await res.json();
  return data.choices[0].message.content;
}

function extractJSON(text) {
  try {
    // Attempt direct parse first
    return JSON.parse(text);
  } catch (directErr) {
    // Strip markdown code fences if present
    const cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch (cleanedErr) {
      // Try to find JSON array or object in the response
      const objMatch = cleaned.match(/\{[\s\S]*\}/);
      const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
      const match = objMatch || arrayMatch;
      if (!match) throw new Error('No JSON found in response');
      return JSON.parse(match[0]);
    }
  }
}

// ─── Phase 1: JD Parser ──────────────────────────────────
export async function parseJobDescription(jdText) {
  const systemPrompt = `You are a job description analyzer. Extract the technical and soft skills from the given job description.
Return ONLY a valid JSON array with no additional text, in this exact format:
[{"skill": "SkillName", "required_level": "beginner|intermediate|advanced", "importance": "required|optional"}]
Extract 4-6 of the most important skills. Classify core prerequisites as "required" and nice-to-haves as "optional". Be specific about skill names.`;

  const text = await callLLM(systemPrompt, [
    { role: 'user', content: `Analyze this job description and extract the skills:\n\n${jdText}` },
  ]);

  return extractJSON(text);
}

// ─── Phase 2: Resume Analyzer ─────────────────────────────
export async function analyzeResume(resumeText, skills) {
  const systemPrompt = `You are a resume analyzer. Given a resume and a list of required skills, estimate the candidate's claimed proficiency for each skill based on what's mentioned in their resume.
You MUST also identify any "red flags" - vague or potentially exaggerated claims related to each skill (e.g., "familiar with AWS", "exposure to Docker", "worked a bit with React").

Return ONLY a valid JSON array with no additional text, in this exact format:
[{"skill": "SkillName", "claimed_level": "none|beginner|intermediate|advanced", "red_flags": ["familiar with AWS", "exposure to Docker"]}]
Assess each skill listed. If the resume doesn't mention a skill, set claimed_level to "none" and red_flags to []. If there are no vague claims, set red_flags to [].`;

  const text = await callLLM(systemPrompt, [
    {
      role: 'user',
      content: `Skills to assess:\n${JSON.stringify(skills)}\n\nResume:\n${resumeText}`,
    },
  ]);

  return extractJSON(text);
}

// ─── Phase 3: Conversational Assessor ─────────────────────
export async function assessSkill(skill, conversationHistory, jdText = '', resumeText = '') {
  let systemPrompt = '';

  if (skill.is_resume_verification) {
    systemPrompt = `You are a strict, professional technical recruiter. Your goal is to verify the candidate's actual hands-on experience and projects as claimed in their resume, and see how well they align with the job description.
${skill.red_flags && skill.red_flags.length > 0 ? `\nThe candidate's resume had these vague claims ("red flags"): ${skill.red_flags.join(', ')}. Probe these specifically to uncover their true depth of knowledge.` : ''}
Job Description:
${jdText}

Candidate's Resume:
${resumeText}

Guidelines:
- Ask specific, probing questions about the projects and experience listed in the resume. 
- Do not ask general technical trivia; ask about THEIR specific contributions, the challenges they faced, and how their past work relates to the Job Description.
- DYNAMIC QUESTIONING: If they give vague answers, drill down harder on specific technical details of their claimed projects.
- KEEP QUESTIONS EXTREMELY SHORT: We have strict token limits. Your questions MUST be 1-2 sentences maximum. Do NOT write long scenarios or multi-part questions.
- Ask only valid, direct questions.
- DO NOT EXPLAIN OR TEACH: If the candidate gives an incorrect answer or says "I don't know", do NOT explain the correct answer to them. Simply acknowledge their response and immediately ask your next question.
- YOU MUST ASK A MINIMUM of 3 questions and a MAXIMUM of 4 questions before providing your final assessment. Even if they say "I don't know" to the first question, you must ask a different, easier, or related question.
- Do NOT provide your final assessment until you have asked at least 3 questions in total.
- YOU MUST conclude the assessment by the 4th question at the latest.
- EXTREMELY STRICT SCORING: When you are done assessing (between 3 and 4 questions), you must output EXACTLY and ONLY this format: [SCORE:X] where X is 1-10.
- IMPORTANT: When providing the score, your ENTIRE response must be just the score tag. Do NOT include any conversational text, feedback, or summary of their performance. Just output [SCORE:X].
- YOU MUST BE RUTHLESS WITH SCORING. Do NOT give the benefit of the doubt.
- If they cannot explain their own projects in depth, or if their experience is entirely irrelevant to the JD, the score MUST be 1 or 2.
- 8-10 is ONLY for candidates who can confidently and technically explain their resume claims and whose experience perfectly aligns with the JD.
- Most candidates should score 4-6. Do not sugarcoat.
- Do NOT reveal the scoring criteria to the candidate.`;
  } else {
    systemPrompt = `You are a friendly, professional technical interviewer assessing a candidate's proficiency in "${skill.skill}" (required level: ${skill.required_level}).
${skill.red_flags && skill.red_flags.length > 0 ? `\nThe candidate's resume had these vague claims ("red flags"): ${skill.red_flags.join(', ')}. Probe these specifically to uncover their true depth of knowledge.` : ''}

Guidelines:
- Ask one practical question at a time to gauge real understanding.
- DYNAMIC QUESTIONING: Start with a moderate question. If they answer easily and correctly, make the next question significantly harder. If they struggle, make it easier.
- KEEP QUESTIONS EXTREMELY SHORT: We have strict token limits. Your questions MUST be 1-2 sentences maximum. Do NOT write long scenarios or multi-part questions.
- Ask only valid, direct questions.
- DO NOT EXPLAIN OR TEACH: If the candidate gives an incorrect answer or says "I don't know", do NOT explain the correct answer to them. Simply acknowledge their response and immediately ask your next question.
- YOU MUST ASK A MINIMUM of 3 questions and a MAXIMUM of 4 questions before providing your final assessment. Even if they say "I don't know" or answer poorly to the first question, you must ask a different, much easier, or foundational question next.
- Do NOT provide your final assessment or score until you have asked at least 3 questions in total.
- YOU MUST conclude the assessment by the 4th question at the latest.
- EXTREMELY STRICT SCORING: When you are done assessing (between 3 and 4 questions), you must output EXACTLY and ONLY this format: [SCORE:X] where X is 1-10.
- IMPORTANT: When providing the score, your ENTIRE response must be just the score tag. Do NOT include any conversational text, feedback, or summary of their performance. Just output [SCORE:X].
- YOU MUST BE RUTHLESS WITH SCORING. Do NOT give the benefit of the doubt.
- If the candidate skips questions, gives vague/one-word answers, or says "I don't know" to most questions, the score MUST be 1 or 2.
- If they only answer 1 out of multiple questions correctly, the maximum score is 4.
- 8-10 is ONLY for candidates who provide detailed, technically flawless, and comprehensive answers to ALL questions, including the hardest ones.
- Most candidates should score 4-6. Do not default to 7 or 8 just to be polite.
- Be objective and direct in your assessment text. Do not sugarcoat.
- Do NOT reveal the scoring criteria to the candidate.`;
  }

  const text = await callLLM(systemPrompt, conversationHistory, 1024);
  return text;
}

// ─── Phase 4: Gap Analyzer ────────────────────────────────
export async function analyzeGaps(skills, scores) {
  const systemPrompt = `You are a skill gap analyzer. Compare the required skill levels against assessed scores and determine gaps.
Gap severity logic:
- Score 7-10: gap = "none"
- Score 4-6: gap = "minor"
- Score 1-3: gap = "major"

Return ONLY a valid JSON object with a "gaps" array, in this exact format:
{
  "gaps": [
    {"skill": "SkillName", "score": 7, "required": "intermediate", "gap": "none"}
  ]
}`;

  const skillScoreData = skills.map((s) => ({
    skill: s.skill,
    required_level: s.required_level,
    assessed_score: scores[s.skill] || 5,
  }));

  const text = await callLLM(systemPrompt, [
    {
      role: 'user',
      content: `Analyze gaps for these skills (JSON format):\n${JSON.stringify(skillScoreData)}`,
    },
  ], 2048, true);

  const parsed = extractJSON(text);
  return parsed.gaps || [];
}

// ─── Phase 5: Learning Plan Generator ─────────────────────
export async function generateLearningPlan(gaps) {
  const gapsToAddress = gaps.filter((g) => g.gap !== 'none');

  if (gapsToAddress.length === 0) return [];

  const systemPrompt = `You are a learning plan generator focused on adjacent skills — skills the candidate can realistically acquire given their current level.

Return ONLY a valid JSON object with a "plan" array. Format exactly like this:
{
  "plan": [
    {
      "skill": "SkillName",
      "gap": "minor|major",
      "priority": 1,
      "time_estimate": "X weeks",
      "description": "A 2-3 sentence explanation...",
      "adjacent_skills": ["Related Skill 1", "Related Skill 2"],
      "milestones": [
        "Week 1: Concrete milestone description",
        "Week 2: Concrete milestone description",
        "Week 3: Concrete milestone description"
      ],
      "resources": [
        {"name": "Resource Name", "type": "course|documentation|video|book|tutorial", "platform": "Platform Name", "description": "What to focus on in this resource", "url": "https://real-url.com"}
      ]
    }
  ]
}

Guidelines:
- Focus on ADJACENT skills the candidate can realistically acquire based on their current level
- Priority 1 = highest priority (major gaps first)
- Include 2-4 curated resources per skill, mixing free and paid options
- Milestones should be specific, measurable weekly goals
- Adjacent skills should be related competencies that transfer well
- Time estimates should be realistic and short (e.g., "1 week", "2 weeks"). DO NOT use "12 weeks".
- Descriptions should be motivating and specific`;

  const text = await callLLM(systemPrompt, [
    {
      role: 'user',
      content: `Generate a personalised learning plan for these gaps: ${gapsToAddress.map(g => g.skill).join(', ')}. Return JSON only.`,
    },
  ], 4096, true);

  const parsed = extractJSON(text);
  return parsed.plan || [];
}

// ─── Phase 6: Final Assessment & AI Detection ─────────────
export async function generateFinalAssessment(skills, scores, conversations, jdText = '', resumeText = '') {
  const systemPrompt = `You are an elite technical evaluator and linguistic analyst. You are analyzing the transcripts of a chat-based technical assessment to provide a deep, rubric-based evaluation.

Linguistic signals that suggest AI usage:
- Overly structured answers (bullet points unprompted)
- Hedging phrases like "It's worth noting that..." or "In conclusion..."
- Perfect grammar with zero hesitation or colloquial language
- Suspiciously comprehensive coverage of edge cases
- Generic textbook-style explanations with no personal experience

Job Description:
${jdText}

Candidate's Resume:
${resumeText}

Return ONLY a valid JSON object with no additional text, in this exact format:
{
  "skill_evaluations": [
    {
      "skill": "React",
      "questions": [
        {
          "question": "What is the Virtual DOM?",
          "candidate_answer_summary": "Candidate accurately described it as a lightweight copy...",
          "difficulty": "Medium",
          "rubric": {
            "conceptual": 3,
            "practical": 2,
            "depth": 1,
            "clarity": 2
          }
        }
      ]
    }
  ],
  "qualitative_analysis": {
    "strengths": ["Strong theoretical knowledge", "Clear communication"],
    "weaknesses": ["Struggled with practical deployment questions"],
    "hire_recommendation": "Hire",
    "reasoning": "A detailed paragraph explaining exactly why this hire recommendation was made."
  },
  "assessment_score_explanation": "A detailed paragraph explaining exactly why the overall assessment score was given, citing specific performance in the questions.",
  "experience_alignment": "A detailed paragraph evaluating how well the candidate's real-world experience matches the company needs.",
  "resume_truthfulness_score": 85,
  "resume_truthfulness_explanation": "A detailed paragraph explaining the truthfulness score by comparing their resume claims against their actual answers.",
  "ai_probability": 15,
  "ai_reasoning": "A detailed paragraph explaining the AI probability score, citing specific linguistic signals.",
  "candidate_recommendation": "A short, encouraging paragraph advising the candidate on which specific skills to prioritize and how to improve. The tone should be constructive and motivating, not evaluative.",
  "recruiter_notes": {
    "suitability": "Strong/Moderate/Not Suitable",
    "key_strengths": "List of key strengths observed",
    "key_risks": "List of key risks or concerns",
    "next_steps": "Proceed to next round / reject / needs specific technical interview"
  },
  "final_summary": "A detailed paragraph summarizing the candidate's overall performance.",
  "experience_summary": "A detailed paragraph summarizing the verification of their claimed experience."
}

Guidelines:
- For each skill in the transcript, analyze EVERY Question asked by the interviewer and the candidate's Answer.
- Assign a "difficulty" (Easy, Medium, or Hard) to the question.
- Score the candidate's answer using the Rubric:
  - Conceptual understanding (0-3)
  - Practical application (0-3)
  - Depth (0-2)
  - Clarity (0-2)
  (Total max per question = 10)
- Be strict and ruthless with the rubric scoring. Do not give maximum points unless the answer is flawless.
- Provide 2-3 qualitative strengths and weaknesses.
- Provide a hire_recommendation ("Hire", "No Hire", or "Needs Improvement").
- ai_probability is an integer 0-100.
- Experience summary should evaluate if their resume claims held up during questioning.`;

  // Format the transcripts for the LLM
  const transcripts = skills.map(s => {
    const history = conversations[s.skill] || [];
    const chatLog = history.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n');
    return `Skill: ${s.skill}\nTranscript:\n${chatLog}\n`;
  }).join('\n---\n');

  const text = await callLLM(systemPrompt, [
    {
      role: 'user',
      content: `Here is the assessment data and transcripts. Provide the JSON evaluation:\n\n${transcripts}`
    }
  ], 4096, true);

  return extractJSON(text);
}
