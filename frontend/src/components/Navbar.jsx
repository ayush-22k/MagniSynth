import { Activity, Cpu, Database, Layers, SlidersHorizontal } from "lucide-react";

const TABS = [
  { id: "inverse", label: "Inverse Designer", icon: SlidersHorizontal },
  { id: "benchmark", label: "ML Benchmark", icon: Cpu },
  { id: "dataset", label: "Dataset & CSV Lab", icon: Database },
  { id: "physics", label: "Physics & Speedup", icon: Layers },
];

export default function Navbar({
  activeTab,
  onSelectTab,
  health,
  isOnline,
}) {
  const datasetRows = health?.dataset_rows ?? "—";
  const bestModel = health?.best_model || "Loading...";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 shadow-lg shadow-cyan-500/10">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                MagniSynth
              </h1>
              <p className="text-xs text-slate-400">
                ML-Assisted Artificial Magnetic Conductor Designer
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
                isOnline
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-300"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isOnline ? "bg-emerald-400 animate-pulse" : "bg-rose-400"
                }`}
              />
              {isOnline ? "Online" : "Offline"}
            </span>

            <span className="rounded-full border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-slate-300 font-mono tabular-nums">
              {datasetRows} rows
            </span>

            <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-cyan-300 font-medium">
              Best: <span className="font-mono">{bestModel}</span>
            </span>
          </div>
        </div>

        <nav className="-mb-px flex gap-1 overflow-x-auto pb-px">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "border-cyan-400 text-cyan-300"
                    : "border-transparent text-slate-400 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
