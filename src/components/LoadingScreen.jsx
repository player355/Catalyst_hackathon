export default function LoadingScreen({ message, subMessage }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative z-10">
      <div className="glass-card glow-indigo p-12 text-center animate-fade-in-up max-w-md">
        {/* Animated logo */}
        <div className="relative w-20 h-20 mx-auto mb-6">
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 animate-pulse" />
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center">
            <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="11" cy="11" r="7" />
              <path strokeLinecap="round" d="M16 16 l5 5" />
            </svg>
          </div>
        </div>

        <h2 className="text-xl font-bold text-dark-200 mb-2">{message}</h2>
        <p className="text-dark-500 text-sm mb-6">{subMessage}</p>

        {/* Loading bar */}
        <div className="h-1.5 bg-dark-800 rounded-full overflow-hidden max-w-[200px] mx-auto">
          <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full w-2/3 progress-shimmer" />
        </div>
      </div>
    </div>
  );
}
