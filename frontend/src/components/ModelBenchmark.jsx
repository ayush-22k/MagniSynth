import { useEffect, useState } from "react";
import { AlertCircle, Award, Loader2, Play } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { predictForward } from "../api/client";

export default function ModelBenchmark({ metrics }) {
  const benchmarks = metrics?.benchmarks || [];
  const parityData = metrics?.parity_data || {};
  const bestModel = metrics?.best_model || "";

  const [selectedParityModel, setSelectedParityModel] = useState(
    bestModel || "SVR (RBF)"
  );

  // Forward Playground state
  const [Lmm, setLmm] = useState(12.0);
  const [Gmm, setGmm] = useState(1.0);
  const [hmm, setHmm] = useState(1.6);
  const [epsR, setEpsR] = useState(4.4);
  const [fwdModel, setFwdModel] = useState(bestModel || "SVR (RBF)");
  const [fwdResult, setFwdResult] = useState(null);
  const [fwdLoading, setFwdLoading] = useState(false);
  const [fwdError, setFwdError] = useState("");

  useEffect(() => {
    if (bestModel) {
      setSelectedParityModel(bestModel);
      setFwdModel(bestModel);
    }
  }, [bestModel]);

  const activeParity = parityData[selectedParityModel] || [];
  const fMin = metrics?.f0_min_ghz ?? 2.0;
  const fMax = metrics?.f0_max_ghz ?? 7.5;
  const idealLine = [
    { actual: fMin, predicted: fMin },
    { actual: fMax, predicted: fMax },
  ];

  async function handleForwardPredict(e) {
    e.preventDefault();
    setFwdLoading(true);
    setFwdError("");
    try {
      const res = await predictForward({
        L_mm: Number(Lmm),
        G_mm: Number(Gmm),
        h_mm: Number(hmm),
        eps_r: Number(epsR),
        model_name: fwdModel,
      });
      setFwdResult(res);
    } catch (err) {
      setFwdError(err.message || "Forward prediction failed.");
    } finally {
      setFwdLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Model Comparison Table */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">
              Forward Surrogate Model Benchmark
            </h2>
            <p className="text-xs text-slate-400">
              80/20 train-test split & 5-fold cross-validation ({metrics?.dataset_rows ?? "—"} samples)
            </p>
          </div>
          {bestModel && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <Award className="h-3.5 w-3.5" />
              Best Model: <span className="font-mono">{bestModel}</span>
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Model</th>
                <th className="py-2.5 px-3 font-medium text-right">Test R²</th>
                <th className="py-2.5 px-3 font-medium text-right">5-Fold CV R²</th>
                <th className="py-2.5 px-3 font-medium text-right">MAE (MHz)</th>
                <th className="py-2.5 px-3 font-medium text-right">RMSE (MHz)</th>
                <th className="py-2.5 px-3 font-medium text-right">Train (ms)</th>
                <th className="py-2.5 pl-3 font-medium text-right">Batch Pred (ms)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {benchmarks.map((row) => {
                const isBest = row.model === bestModel;
                return (
                  <tr
                    key={row.model}
                    className={isBest ? "bg-emerald-500/5" : "hover:bg-slate-800/40"}
                  >
                    <td className="py-2.5 pr-4 font-medium text-white flex items-center gap-2">
                      <span>{row.model}</span>
                      {isBest && (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          Best Model
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-cyan-300 tabular-nums">
                      {row.test_r2.toFixed(5)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-200 tabular-nums">
                      {row.cv5_r2.toFixed(5)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-amber-300 tabular-nums">
                      {row.mae_mhz.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                      {row.rmse_mhz.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-400 tabular-nums">
                      {row.train_time_ms.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-slate-400 tabular-nums">
                      {row.batch_predict_ms.toFixed(3)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. MAE Bar Chart + Parity Scatter Plot */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm">
          <h3 className="text-sm font-semibold text-white">
            Mean Absolute Error Comparison (MHz)
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Lower MAE indicates tighter resonance frequency prediction
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={benchmarks}
                layout="vertical"
                margin={{ top: 4, right: 44, left: 20, bottom: 4 }}
              >
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  stroke="#94a3b8"
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                />
                <YAxis
                  dataKey="model"
                  type="category"
                  width={115}
                  stroke="#94a3b8"
                  tick={{ fontSize: 11, fill: "#e2e8f0" }}
                />
                <Tooltip
                  cursor={{ fill: "#1e293b", opacity: 0.4 }}
                  contentStyle={{
                    backgroundColor: "#020617",
                    borderColor: "#334155",
                    borderRadius: "0.5rem",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="mae_mhz" radius={[0, 6, 6, 0]} isAnimationActive={false}>
                  {benchmarks.map((entry) => (
                    <Cell
                      key={entry.model}
                      fill={entry.model === bestModel ? "#10b981" : "#38bdf8"}
                    />
                  ))}
                  <LabelList
                    dataKey="mae_mhz"
                    position="right"
                    fill="#cbd5e1"
                    fontSize={11}
                    formatter={(v) => `${Number(v).toFixed(1)}`}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Parity Plot: Actual vs. Predicted f₀ (GHz)
              </h3>
              <p className="text-xs text-slate-400">
                Held-out 20% test set against ideal y = x diagonal
              </p>
            </div>
            <select
              value={selectedParityModel}
              onChange={(e) => setSelectedParityModel(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            >
              {benchmarks.map((b) => (
                <option key={b.model} value={b.model}>
                  {b.model}
                </option>
              ))}
            </select>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 16, left: -10, bottom: 8 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  dataKey="actual"
                  name="Actual f₀"
                  unit=" GHz"
                  domain={["auto", "auto"]}
                  stroke="#94a3b8"
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                />
                <YAxis
                  type="number"
                  dataKey="predicted"
                  name="Predicted f₀"
                  unit=" GHz"
                  domain={["auto", "auto"]}
                  stroke="#94a3b8"
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  contentStyle={{
                    backgroundColor: "#020617",
                    borderColor: "#334155",
                    borderRadius: "0.5rem",
                    fontSize: "12px",
                  }}
                />
                <ReferenceLine
                  segment={idealLine}
                  stroke="#f59e0b"
                  strokeDasharray="5 4"
                  strokeWidth={1.6}
                />
                <Scatter
                  name={selectedParityModel}
                  data={activeParity}
                  fill="#22d3ee"
                  fillOpacity={0.8}
                  isAnimationActive={false}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 3. Forward Prediction Playground */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Forward Prediction Playground
          </h3>
          <p className="text-xs text-slate-400">
            Enter physical unit-cell geometry to compare all 5 ML models against the EM physics solver
          </p>
        </div>

        <form
          onSubmit={handleForwardPredict}
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 items-end"
        >
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Patch L (mm)</label>
            <input
              type="number"
              step="0.1"
              min="5"
              max="30"
              value={Lmm}
              onChange={(e) => setLmm(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Gap G (mm)</label>
            <input
              type="number"
              step="0.05"
              min="0.1"
              max="5"
              value={Gmm}
              onChange={(e) => setGmm(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Thickness h (mm)</label>
            <input
              type="number"
              step="0.1"
              min="0.8"
              max="5"
              value={hmm}
              onChange={(e) => setHmm(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Substrate εr</label>
            <input
              type="number"
              step="0.05"
              min="1.5"
              max="12"
              value={epsR}
              onChange={(e) => setEpsR(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Surrogate Model</label>
            <select
              value={fwdModel}
              onChange={(e) => setFwdModel(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {benchmarks.map((b) => (
                <option key={b.model} value={b.model}>
                  {b.model}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={fwdLoading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
          >
            {fwdLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Predict f₀ & BW
          </button>
        </form>

        {fwdError && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
            <span>{fwdError}</span>
          </div>
        )}

        {fwdResult && (
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <div className="text-[11px] text-slate-400">ML Predicted f₀</div>
                <div className="font-mono text-base font-bold text-cyan-300">
                  {fwdResult.pred_f0_ghz.toFixed(4)} GHz
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <div className="text-[11px] text-slate-400">Physics Verified f₀</div>
                <div className="font-mono text-base font-bold text-white">
                  {fwdResult.sim_f0_ghz.toFixed(4)} GHz
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <div className="text-[11px] text-slate-400">ML / Sim Bandwidth</div>
                <div className="font-mono text-base font-bold text-emerald-300">
                  {fwdResult.pred_bw_ghz.toFixed(3)} / {fwdResult.sim_bw_ghz.toFixed(3)} GHz
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <div className="text-[11px] text-slate-400">Error & Latency</div>
                <div className="font-mono text-base font-bold text-amber-300">
                  {fwdResult.error_mhz.toFixed(2)} MHz ({fwdResult.inference_ms.toFixed(2)} ms)
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {Object.entries(fwdResult.all_models_f0).map(([name, val]) => (
                <div
                  key={name}
                  className="rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2"
                >
                  <div className="text-[11px] text-slate-400 truncate">{name}</div>
                  <div className="font-mono text-sm font-semibold text-slate-100">
                    {Number(val).toFixed(4)} GHz
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
