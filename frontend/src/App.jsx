function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-xl w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              MagniSynth
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              ML-Assisted Artificial Magnetic Conductor Designer
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Phase 1 Ready
          </span>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-300 space-y-2">
          <p>
            React, Vite, and Tailwind CSS are configured and ready for the
            scientific engineering dashboard.
          </p>
          <p className="rf-readout text-xs text-cyan-400">
            STATUS: SCAFFOLD_VERIFIED | THEME: SLATE_950_DARK
          </p>
        </div>
      </div>
    </div>
  );
}

export default App;
