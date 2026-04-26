import { useState, useEffect, useRef } from 'react';
import { assessSkill } from '../services/claude';

export default function AssessmentScreen({ skills, claimedLevels, jd, resumeText, onComplete }) {
  const [currentSkillIndex, setCurrentSkillIndex] = useState(0);
  const [conversations, setConversations] = useState({}); // { skillName: [{role, content}] }
  const [scores, setScores] = useState({});
  const [userInput, setUserInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [chatMessages, setChatMessages] = useState([]); // visible messages for current skill
  const chatEndRef = useRef(null);
  const inputRef = useRef(null);

  // Combine skill with its claimed level red flags
  const baseSkill = skills[currentSkillIndex];
  const claimedLevelInfo = claimedLevels?.find(c => c.skill === baseSkill?.skill) || {};
  const currentSkill = baseSkill ? { ...baseSkill, red_flags: claimedLevelInfo.red_flags || [] } : null;

  const totalSkills = skills.length;
  const progress = ((currentSkillIndex) / totalSkills) * 100;

  // Scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isThinking]);

  // Focus input
  useEffect(() => {
    if (!isThinking) inputRef.current?.focus();
  }, [isThinking, currentSkillIndex]);

  // Start first question for current skill
  useEffect(() => {
    if (currentSkill && !conversations[currentSkill.skill]) {
      askFirstQuestion();
    } else if (currentSkill && conversations[currentSkill.skill]) {
      // Restore visible messages for this skill
      const hist = conversations[currentSkill.skill];
      const visible = hist.map((m) => ({
        role: m.role,
        content: cleanScoreFromMessage(m.content),
      }));
      setChatMessages(visible);
    }
  }, [currentSkillIndex]);

  function cleanScoreFromMessage(text) {
    return text.replace(/\[SCORE:\d+\]/g, '').trim();
  }

  function extractScore(text) {
    const match = text.match(/\[SCORE:(\d+)\]/);
    return match ? parseInt(match[1], 10) : null;
  }

  async function askFirstQuestion() {
    setIsThinking(true);
    setChatMessages([]);

    const initialHistory = [
      { role: 'user', content: `Please begin assessing my proficiency in ${currentSkill.skill}. Start with your first question.` },
    ];

    try {
      const response = await assessSkill(currentSkill, initialHistory, jd, resumeText);
      const score = extractScore(response);
      const cleanResponse = cleanScoreFromMessage(response);

      const fullHistory = [
        ...initialHistory,
        { role: 'assistant', content: response },
      ];

      setConversations((prev) => ({ ...prev, [currentSkill.skill]: fullHistory }));
      if (cleanResponse) {
        setChatMessages([{ role: 'assistant', content: cleanResponse }]);
      }

      if (score !== null) {
        handleScoreReceived(score, fullHistory);
      }
    } catch (err) {
      setChatMessages([{ role: 'assistant', content: `I'm sorry, I encountered an error: ${err.message}. Let me try again.` }]);
    } finally {
      setIsThinking(false);
    }
  }

  async function handleSend() {
    if (!userInput.trim() || isThinking) return;

    const message = userInput.trim();
    setUserInput('');
    setIsThinking(true);

    // Add user message to visible chat
    const newVisible = [...chatMessages, { role: 'user', content: message }];
    setChatMessages(newVisible);

    // Build full conversation history for Claude
    const prevHistory = conversations[currentSkill.skill] || [];
    const updatedHistory = [...prevHistory, { role: 'user', content: message }];

    try {
      const response = await assessSkill(currentSkill, updatedHistory, jd, resumeText);
      const score = extractScore(response);
      const cleanResponse = cleanScoreFromMessage(response);

      const fullHistory = [...updatedHistory, { role: 'assistant', content: response }];
      setConversations((prev) => ({ ...prev, [currentSkill.skill]: fullHistory }));
      if (cleanResponse) {
        setChatMessages((prev) => [...prev, { role: 'assistant', content: cleanResponse }]);
      }

      if (score !== null) {
        handleScoreReceived(score, fullHistory);
      }
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Sorry, I encountered an error: ${err.message}` },
      ]);
    } finally {
      setIsThinking(false);
    }
  }

  function handleScoreReceived(score, latestHistory) {
    const newScores = { ...scores, [currentSkill.skill]: score };
    setScores(newScores);

    // Move to next skill after a brief delay
    setTimeout(() => {
      if (currentSkillIndex + 1 < totalSkills) {
        setCurrentSkillIndex((prev) => prev + 1);
      } else {
        // Prepare the final conversations object
        setConversations(prevConversations => {
          const finalConversations = { ...prevConversations, [currentSkill.skill]: latestHistory };
          onComplete(newScores, finalConversations);
          return finalConversations;
        });
      }
    }, 2500);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const isSkillDone = scores[currentSkill?.skill] !== undefined;

  return (
    <div className="min-h-screen flex flex-col relative z-10">
      {/* Header */}
      <header className="sticky top-0 z-20 glass-card rounded-none border-t-0 border-x-0 px-6 py-4">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center">
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <div>
                <h2 className="text-sm font-bold text-dark-200">Assessing: <span className="gradient-text">{currentSkill?.skill}</span></h2>
                <p className="text-xs text-dark-500">Skill {currentSkillIndex + 1} of {totalSkills}</p>
              </div>
            </div>
            <div className="flex gap-1.5">
              {skills.map((s, i) => (
                <div
                  key={s.skill}
                  className={`w-2.5 h-2.5 rounded-full transition-all-300 ${
                    i < currentSkillIndex
                      ? 'bg-emerald-400'
                      : i === currentSkillIndex
                        ? 'bg-indigo-400 ring-2 ring-indigo-400/30'
                        : 'bg-dark-700'
                  }`}
                  title={s.skill}
                />
              ))}
            </div>
          </div>

          {/* Progress bar */}
          <div className="h-1.5 bg-dark-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-700 ease-out relative"
              style={{ width: `${progress}%` }}
            >
              <div className="absolute inset-0 progress-shimmer rounded-full" />
            </div>
          </div>
        </div>
      </header>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto space-y-4">
          {/* Skill intro badge */}
          <div className="flex justify-center mb-4 animate-fade-in">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-dark-800 border border-dark-700 text-xs text-dark-400">
              <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
              Now assessing: {currentSkill?.skill} ({currentSkill?.required_level})
            </div>
          </div>

          {/* Messages */}
          {chatMessages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}
            >
              <div
                className={`max-w-[80%] px-5 py-3.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bubble-user text-white'
                    : 'bubble-ai text-dark-200'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex items-center gap-2 mb-2 text-xs text-indigo-400 font-semibold">
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 14.5M14.25 3.104c.251.023.501.05.75.082M19.8 14.5l-2.303-2.303a2.25 2.25 0 00-1.591-.659H8.094a2.25 2.25 0 00-1.591.659L4.2 14.5m15.6 0l.1.1a2.25 2.25 0 012.1 2.245v3.655a2.25 2.25 0 01-2.25 2.25h-15A2.25 2.25 0 012.7 20.5v-3.655a2.25 2.25 0 012.1-2.245l.1-.1" />
                    </svg>
                    SkillLens
                  </div>
                )}
                <div className="whitespace-pre-wrap">{msg.content}</div>
              </div>
            </div>
          ))}

          {/* Thinking indicator */}
          {isThinking && (
            <div className="flex justify-start animate-fade-in">
              <div className="bubble-ai px-5 py-4 flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs text-indigo-400 font-semibold mb-0">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 14.5M14.25 3.104c.251.023.501.05.75.082M19.8 14.5l-2.303-2.303a2.25 2.25 0 00-1.591-.659H8.094a2.25 2.25 0 00-1.591.659L4.2 14.5m15.6 0l.1.1a2.25 2.25 0 012.1 2.245v3.655a2.25 2.25 0 01-2.25 2.25h-15A2.25 2.25 0 012.7 20.5v-3.655a2.25 2.25 0 012.1-2.245l.1-.1" />
                  </svg>
                  SkillLens is typing
                </div>
                <div className="loading-dots !mb-0 translate-y-0.5">
                  <span></span><span></span><span></span>
                </div>
              </div>
            </div>
          )}

          {/* Skill Complete Status */}
          {isSkillDone && (
            <div className="flex justify-center animate-fade-in-up">
              <div className="inline-flex items-center gap-3 px-6 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-sm font-semibold">
                  {currentSkill?.skill} assessed. Detailed analysis will be available at the end.
                </span>
                {currentSkillIndex + 1 < totalSkills && (
                  <span className="text-xs text-emerald-500/70">Moving to next skill...</span>
                )}
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="sticky bottom-0 glass-card rounded-none border-b-0 border-x-0 px-4 py-4">
        <div className="max-w-3xl mx-auto flex gap-3">
          <textarea
            ref={inputRef}
            id="chat-input"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isSkillDone ? 'Moving to next skill...' : 'Type your answer...'}
            disabled={isThinking || isSkillDone}
            rows={1}
            className="flex-1 bg-dark-900/80 border border-dark-700 rounded-xl px-4 py-3 text-dark-200 placeholder-dark-600 text-sm resize-none focus:outline-none focus:border-indigo-500/50 focus:ring-2 focus:ring-indigo-500/20 transition-all-300 disabled:opacity-50"
            style={{ minHeight: '44px', maxHeight: '120px' }}
          />
          <button
            id="send-btn"
            onClick={handleSend}
            disabled={!userInput.trim() || isThinking || isSkillDone}
            className={`
              px-5 rounded-xl font-semibold text-sm transition-all-300 flex items-center gap-2
              ${userInput.trim() && !isThinking && !isSkillDone
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-500 hover:to-purple-500 shadow-lg shadow-indigo-500/20'
                : 'bg-dark-800 text-dark-600 cursor-not-allowed'
              }
            `}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
            </svg>
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
