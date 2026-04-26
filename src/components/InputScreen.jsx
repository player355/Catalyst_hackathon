import { useState, useRef } from 'react';
import { extractTextFromPDF } from '../services/pdfParser';

export default function InputScreen({ onStart }) {
  const [jd, setJd] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  async function handleFile(file) {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setError('Please upload a PDF file');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const text = await extractTextFromPDF(file);
      setResumeText(text);
      setFileName(file.name);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    handleFile(file);
  }

  function handleSubmit() {
    if (!jd.trim()) {
      setError('Please paste a job description');
      return;
    }
    if (!resumeText.trim()) {
      setError('Please upload a resume PDF');
      return;
    }
    setError('');
    onStart(jd.trim(), resumeText.trim());
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 relative z-10">
      {/* Hero */}
      <div className="text-center mb-12 animate-fade-in-up">
        <div className="inline-flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="11" cy="11" r="7" />
              <path strokeLinecap="round" d="M16 16 l5 5" />
            </svg>
          </div>
          <h1 className="text-4xl font-extrabold gradient-text tracking-tight">SkillLens</h1>
        </div>
        <p className="text-dark-400 text-lg font-medium italic">"Beyond the resume."</p>
        <p className="text-dark-500 mt-2 max-w-xl mx-auto text-sm">
          AI-powered skill assessment that goes deeper than keywords. Paste a job description,
          upload a resume, and discover real proficiency through conversation.
        </p>
      </div>

      {/* Main Card */}
      <div className="w-full max-w-3xl glass-card glow-indigo p-8 animate-fade-in-up" style={{ animationDelay: '0.15s' }}>
        {/* Job Description */}
        <div className="mb-8">
          <label htmlFor="jd-input" className="flex items-center gap-2 text-sm font-semibold text-dark-300 mb-3 uppercase tracking-wider">
            <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Job Description
          </label>
          <textarea
            id="jd-input"
            value={jd}
            onChange={(e) => setJd(e.target.value)}
            placeholder="Paste the full job description here..."
            rows={7}
            className="w-full bg-dark-900/80 border border-dark-700 rounded-xl px-4 py-3 text-dark-200 placeholder-dark-600 text-sm leading-relaxed resize-none focus:outline-none focus:border-indigo-500/50 focus:ring-2 focus:ring-indigo-500/20 transition-all-300"
          />
        </div>

        {/* Resume Upload */}
        <div className="mb-8">
          <label className="flex items-center gap-2 text-sm font-semibold text-dark-300 mb-3 uppercase tracking-wider">
            <svg className="w-4 h-4 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            Resume (PDF)
          </label>
          <div
            id="resume-dropzone"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={`
              relative cursor-pointer border-2 border-dashed rounded-xl p-8 text-center
              transition-all-300
              ${dragOver
                ? 'border-indigo-400 bg-indigo-500/10'
                : fileName
                  ? 'border-emerald-500/40 bg-emerald-500/5'
                  : 'border-dark-700 hover:border-dark-500 hover:bg-dark-800/50'
              }
            `}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              onChange={(e) => handleFile(e.target.files[0])}
              className="hidden"
              id="resume-file-input"
            />

            {loading ? (
              <div className="flex flex-col items-center gap-3">
                <div className="loading-dots">
                  <span></span><span></span><span></span>
                </div>
                <p className="text-dark-400 text-sm">Parsing PDF...</p>
              </div>
            ) : fileName ? (
              <div className="flex flex-col items-center gap-2">
                <svg className="w-10 h-10 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-emerald-400 font-medium text-sm">{fileName}</p>
                <p className="text-dark-500 text-xs">{resumeText.length.toLocaleString()} characters extracted</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <svg className="w-10 h-10 text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m6.75 12l-3-3m0 0l-3 3m3-3v6m-1.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
                <p className="text-dark-400 text-sm font-medium">Drop your resume PDF here or click to browse</p>
                <p className="text-dark-600 text-xs">Parsed entirely in your browser — nothing leaves your machine</p>
              </div>
            )}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 flex items-center gap-2 text-rose-400 text-sm bg-rose-500/10 border border-rose-500/20 rounded-lg px-4 py-3 animate-fade-in">
            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            {error}
          </div>
        )}

        {/* Submit */}
        <button
          id="start-assessment-btn"
          onClick={handleSubmit}
          disabled={!jd.trim() || !resumeText.trim()}
          className={`
            w-full py-4 rounded-xl font-bold text-sm uppercase tracking-wider
            transition-all-300 flex items-center justify-center gap-3
            ${jd.trim() && resumeText.trim()
              ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-500 hover:to-purple-500 shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5 active:translate-y-0'
              : 'bg-dark-800 text-dark-600 cursor-not-allowed'
            }
          `}
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Start Assessment
        </button>
      </div>

      {/* Features */}
      <div className="w-full max-w-3xl mt-10 grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
        {[
          { icon: '🔍', title: 'Deep Analysis', desc: 'Goes beyond keyword matching' },
          { icon: '💬', title: 'Conversational', desc: 'Real skill probing via chat' },
          { icon: '📋', title: 'Learning Plan', desc: 'Personalised gap remediation' },
        ].map((f) => (
          <div key={f.title} className="glass-card p-5 text-center hover:border-indigo-500/30 transition-all-300 hover:-translate-y-1">
            <div className="text-2xl mb-2">{f.icon}</div>
            <h3 className="text-dark-200 font-semibold text-sm mb-1">{f.title}</h3>
            <p className="text-dark-500 text-xs">{f.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
