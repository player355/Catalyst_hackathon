import { useState } from 'react';
import { getDashboardsByEmail } from '../services/db';

export default function RecruiterLookupScreen({ onViewDashboard }) {
  const [candidateEmail, setCandidateEmail] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSearch(e) {
    e.preventDefault();
    if (!candidateEmail.trim()) return;
    setError('');
    setLoading(true);
    setResults(null);

    try {
      const dashboards = await getDashboardsByEmail(candidateEmail.trim());
      setResults(dashboards);
    } catch (err) {
      setError('Failed to search: ' + err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen p-8 max-w-4xl mx-auto animate-fade-in-up">
      <div className="mb-12">
        <h1 className="text-3xl font-light text-slate-100 tracking-tight">
          Recruiter <span className="font-semibold text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-400 to-indigo-400">Portal</span>
        </h1>
        <p className="text-slate-400 mt-2">Search for a candidate's assessment by their email address.</p>
      </div>

      <form onSubmit={handleSearch} className="mb-10">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <input
              type="email"
              required
              value={candidateEmail}
              onChange={(e) => setCandidateEmail(e.target.value)}
              placeholder="candidate@example.com"
              className="w-full bg-slate-900/50 border border-slate-800 text-slate-200 rounded-xl px-4 py-3.5 pl-11 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/50 focus:border-fuchsia-500/50 transition-all placeholder:text-slate-600"
            />
            <svg className="w-5 h-5 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-gradient-to-r from-fuchsia-500 to-indigo-500 hover:from-fuchsia-400 hover:to-indigo-400 text-white font-medium px-8 py-3.5 rounded-xl shadow-lg shadow-fuchsia-500/25 transition-all disabled:opacity-50"
          >
            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>
      </form>

      {error && (
        <div className="mb-8 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          {error}
        </div>
      )}

      {results !== null && results.length === 0 && (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center backdrop-blur-xl">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-800 mb-6">
            <svg className="w-8 h-8 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-xl font-medium text-slate-200 mb-2">No assessments found</h3>
          <p className="text-slate-400 max-w-md mx-auto">
            No completed assessments were found for <span className="text-fuchsia-400 font-medium">{candidateEmail}</span>. The candidate may not have taken an assessment yet.
          </p>
        </div>
      )}

      {results !== null && results.length > 0 && (
        <div>
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">
            {results.length} assessment{results.length > 1 ? 's' : ''} found for <span className="text-fuchsia-400">{candidateEmail}</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {results.map((dashboard, idx) => {
              const date = new Date(dashboard.createdAt).toLocaleDateString(undefined, {
                year: 'numeric', month: 'short', day: 'numeric'
              });
              const numSkills = dashboard.skills?.length || 0;

              return (
                <div
                  key={idx}
                  className="group bg-white/5 border border-white/10 hover:border-fuchsia-500/50 rounded-2xl p-6 backdrop-blur-xl transition-all hover:shadow-2xl hover:shadow-fuchsia-500/10 cursor-pointer relative overflow-hidden"
                  onClick={() => onViewDashboard(dashboard)}
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-fuchsia-500/10 to-indigo-500/10 blur-2xl rounded-full transform translate-x-1/2 -translate-y-1/2 group-hover:scale-150 transition-transform duration-500" />
                  
                  <div className="flex justify-between items-start mb-4 relative z-10">
                    <div className="text-xs font-semibold text-fuchsia-400 tracking-wider uppercase bg-fuchsia-500/10 px-3 py-1 rounded-full">
                      {date}
                    </div>
                  </div>
                  
                  <h3 className="text-lg font-medium text-slate-200 mb-2 relative z-10">
                    Candidate Assessment
                  </h3>
                  
                  <p className="text-slate-400 text-sm mb-6 relative z-10">
                    {numSkills} skills assessed
                  </p>
                  
                  <div className="flex items-center text-fuchsia-400 text-sm font-medium group-hover:text-fuchsia-300 transition-colors relative z-10">
                    View Recruiter Dashboard
                    <svg className="w-4 h-4 ml-1 transform group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
