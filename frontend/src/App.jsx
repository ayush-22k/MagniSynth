import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { fetchHealth, fetchModelMetrics } from "./api/client";
import DatasetManager from "./components/DatasetManager";
import InverseDesigner from "./components/InverseDesigner";
import ModelBenchmark from "./components/ModelBenchmark";
import Navbar from "./components/Navbar";
import PhysicsOverview from "./components/PhysicsOverview";

export default function App() {
  const [activeTab, setActiveTab] = useState("inverse");
  const [health, setHealth] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [isOnline, setIsOnline] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadAppState = useCallback(async () => {
    try {
      const [healthData, metricsData] = await Promise.all([
        fetchHealth(),
        fetchModelMetrics(),
      ]);
      setHealth(healthData);
      setMetrics(metricsData);
      setIsOnline(true);
    } catch {
      setIsOnline(false);
    }
  }, []);

  useEffect(() => {
    loadAppState();
  }, [loadAppState]);

  const handleDatasetUpdated = useCallback(async () => {
    await loadAppState();
    setRefreshKey((prev) => prev + 1);
  }, [loadAppState]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        health={health}
        isOnline={isOnline}
      />

      {!isOnline && (
        <div className="border-b border-rose-500/30 bg-rose-500/10">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs text-rose-200 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
              <span>
                FastAPI backend is offline. Start it from{" "}
                <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-rose-300">
                  backend/
                </code>{" "}
                with{" "}
                <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-cyan-300">
                  uvicorn app.main:app --reload
                </code>
                .
              </span>
            </div>
            <button
              type="button"
              onClick={loadAppState}
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 font-medium text-rose-100 hover:bg-rose-500/30"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === "inverse" && <InverseDesigner refreshKey={refreshKey} />}
        {activeTab === "benchmark" && <ModelBenchmark metrics={metrics} />}
        {activeTab === "dataset" && (
          <DatasetManager onDatasetUpdated={handleDatasetUpdated} />
        )}
        {activeTab === "physics" && <PhysicsOverview metrics={metrics} />}
      </main>
    </div>
  );
}
