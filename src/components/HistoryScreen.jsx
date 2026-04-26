import { useState, useEffect } from 'react';
import { getUserDashboards } from '../services/db';
import { useAuth } from '../contexts/AuthContext';

export default function HistoryScreen({ onViewDashboard, onNewAssessment }) {
  const { currentUser } = useAuth();
  const [dashboards, setDashboards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadDashboards() {
      if (!currentUser) return;
      try {
        const data = await getUserDashboards(currentUser.uid);
        setDashboards(data);
      } catch (err) {
        setError('Failed to load history.');
      } finally {
        setLoading(false);
      }
    }
    loadDashboards();
  }, [currentUser]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-slate-400 font-medium">Loading history...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-8 max-w-5xl mx-auto animate-fade-in-up">
      <div className="flex items-center justify-between mb-12">
        <div>
          <h1 className="text-3xl font-light text-slate-100 tracking-tight">
            Your <span className="font-semibold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-fuchsia-400">Dashboards</span>
          </h1>
          <p className="text-slate-400 mt-2">View your past skill assessments and reports.</p>
        </div>
        <button
          onClick={onNewAssessment}
          className="bg-white/10 hover:bg-white/20 text-white border border-white/10 px-6 py-2.5 rounded-xl font-medium transition-all shadow-lg backdrop-blur-md flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Assessment
        </button>
      </div>

      {error && (
        <div className="mb-8 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
          {error}
        </div>
      )}

      {dashboards.length === 0 && !error ? (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center backdrop-blur-xl">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-indigo-500/10 mb-6">
            <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-xl font-medium text-slate-200 mb-2">No assessments yet</h3>
          <p className="text-slate-400 mb-6 max-w-md mx-auto">
            You haven't completed any skill assessments. Start your first one to analyze your resume against a job description.
          </p>
          <button
            onClick={onNewAssessment}
            className="bg-gradient-to-r from-indigo-500 to-fuchsia-500 hover:from-indigo-400 hover:to-fuchsia-400 text-white px-8 py-3 rounded-xl font-medium transition-all shadow-lg shadow-indigo-500/25"
          >
            Start Assessment
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {dashboards.map((dashboard) => {
            const date = new Date(dashboard.createdAt).toLocaleDateString(undefined, { 
              year: 'numeric', month: 'short', day: 'numeric' 
            });
            const numSkills = dashboard.skills?.length || 0;
            
            // Calculate average score if scores exist
            let avgScore = 0;
            if (dashboard.scores && Object.keys(dashboard.scores).length > 0) {
               const total = Object.values(dashboard.scores).reduce((acc, curr) => acc + curr, 0);
               avgScore = Math.round(total / Object.keys(dashboard.scores).length);
            }

            return (
              <div 
                key={dashboard.id} 
                className="group bg-white/5 border border-white/10 hover:border-indigo-500/50 rounded-2xl p-6 backdrop-blur-xl transition-all hover:shadow-2xl hover:shadow-indigo-500/10 cursor-pointer relative overflow-hidden"
                onClick={() => onViewDashboard(dashboard)}
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-indigo-500/10 to-fuchsia-500/10 blur-2xl rounded-full transform translate-x-1/2 -translate-y-1/2 group-hover:scale-150 transition-transform duration-500" />
                
                <div className="flex justify-between items-start mb-4 relative z-10">
                  <div className="text-xs font-semibold text-indigo-400 tracking-wider uppercase bg-indigo-500/10 px-3 py-1 rounded-full">
                    {date}
                  </div>
                  {avgScore > 0 && (
                    <div className="text-sm font-bold text-white bg-slate-800 px-3 py-1 rounded-full border border-slate-700">
                      Avg Score: {avgScore}%
                    </div>
                  )}
                </div>
                
                <h3 className="text-lg font-medium text-slate-200 mb-2 line-clamp-2 relative z-10">
                  Assessment Report
                </h3>
                
                <p className="text-slate-400 text-sm mb-6 relative z-10">
                  Analyzed {numSkills} skills based on your resume and job description.
                </p>
                
                <div className="flex items-center text-indigo-400 text-sm font-medium group-hover:text-indigo-300 transition-colors relative z-10">
                  View Full Dashboard
                  <svg className="w-4 h-4 ml-1 transform group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
