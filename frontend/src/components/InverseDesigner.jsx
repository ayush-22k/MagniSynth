import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Sparkles, Zap } from "lucide-react";
import { predictInverse } from "../api/client";
import ReflectionPhaseChart from "./ReflectionPhaseChart";
import UnitCellSVG from "./UnitCellSVG";

const FREQ_PRESETS = [
  { label: "Wi-Fi / ISM (2.45 GHz)", value: 2.45 },
  { label: "5G Sub-6 (3.50 GHz)", value: 3.5 },
  { label: "Base Paper (5.40 GHz)", value: 5.4 },
];

const SUBSTRATE_PRESETS = [
  { label: "FR-4 (εr = 4.4)", value: "4.4" },
  { label: "Rogers RO4003C (εr = 3.55)", value: "3.55" },
  { label: "RT/duroid 5880 (εr = 2.2)", value: "2.2" },
  { label: "Rogers RO3006 (εr = 6.15)", value: "6.15" },
  { label: "Custom εr", value: "custom" },
];

export default function InverseDesigner({ refreshKey }) {
  const [targetF0, setTargetF0] = useState(5.4);
  const [hMm, setHMm] = useState(1.6);
  const [substrateMode, setSubstrateMode] = useState("4.4");
  const [customEpsR, setCustomEpsR] = useState(4.4);
  const [refine, setRefine] = useState(true);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const debounceRef = useRef(null);

  const effectiveEpsR =
    substrateMode === "custom" ? Number(customEpsR) || 4.4 : Number(substrateMode);

  const runSynthesis = useCallback(async (f0Val, hVal, epsVal, refineVal) => {
    setLoading(true);
    setError("");
    try {
      const data = await predictInverse({
        target_f0_ghz: Number(f0Val),
        h_mm: Number(hVal),
        eps_r: Number(epsVal),
        refine: Boolean(refineVal),
      });
      setResult(data);
    } catch (err) {
      setError(err.message || "Inverse synthesis failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      runSynthesis(targetF0, hMm, effectiveEpsR, refine);
    }, 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [targetF0, hMm, effectiveEpsR, refine, refreshKey, runSynthesis]);

  const errorPassed = result && result.error_pct < 2.0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Control Panel */}
        <section className="lg:col-span-4 rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">
                Inverse Synthesis Controls
              </h2>
              <p className="text-xs text-slate-400">
                Target frequency → physical unit-cell dimensions
              </p>
            </div>
            {loading && <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />}
          </div>

          {/* Target f0 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="target-f0" className="font-medium text-slate-300">
                Target 0° Resonance f₀ (GHz)
              </label>
              <input
                id="target-f0"
                type="number"
                min={1.8}
                max={7.5}
                step={0.05}
                value={targetF0}
                onChange={(e) => setTargetF0(Number(e.target.value))}
                className="w-20 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-right font-mono text-xs text-cyan-300 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <input
              type="range"
              min={1.8}
              max={7.5}
              step={0.05}
              value={targetF0}
              onChange={(e) => setTargetF0(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {FREQ_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setTargetF0(preset.value)}
                  className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                    Math.abs(targetF0 - preset.value) < 0.01
                      ? "border-amber-400/60 bg-amber-500/15 text-amber-300"
                      : "border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-600"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Substrate Thickness h */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="substrate-h" className="font-medium text-slate-300">
                Substrate Thickness h (mm)
              </label>
              <input
                id="substrate-h"
                type="number"
                min={1.2}
                max={3.6}
                step={0.1}
                value={hMm}
                onChange={(e) => setHMm(Number(e.target.value))}
                className="w-20 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-right font-mono text-xs text-cyan-300 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <input
              type="range"
              min={1.2}
              max={3.6}
              step={0.1}
              value={hMm}
              onChange={(e) => setHMm(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          {/* Substrate Material */}
          <div className="space-y-2">
            <label
              htmlFor="substrate-select"
              className="block text-xs font-medium text-slate-300"
            >
              Substrate Material (εr)
            </label>
            <select
              id="substrate-select"
              value={substrateMode}
              onChange={(e) => setSubstrateMode(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            >
              {SUBSTRATE_PRESETS.map((sub) => (
                <option key={sub.value} value={sub.value}>
                  {sub.label}
                </option>
              ))}
            </select>
            {substrateMode === "custom" && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-slate-400">Custom εr (1.5–12.0):</span>
                <input
                  type="number"
                  min={1.5}
                  max={12.0}
                  step={0.05}
                  value={customEpsR}
                  onChange={(e) => setCustomEpsR(Number(e.target.value))}
                  className="w-24 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-right font-mono text-xs text-cyan-300 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Physics Refinement Toggle */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-200">
                  Physics Refinement
                </div>
                <div className="text-[11px] text-slate-400">
                  Bounded Nelder-Mead polish on MLP output
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={refine}
                onClick={() => setRefine((prev) => !prev)}
                className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  refine ? "bg-cyan-500" : "bg-slate-700"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                    refine ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            {result && (
              <div className="text-[11px] font-mono text-slate-400 pt-1 border-t border-slate-800/80">
                MLP Init: L={result.ml_init_L_mm.toFixed(2)}, G={result.ml_init_G_mm.toFixed(2)} mm
                {" → "}
                <span className="text-cyan-300">
                  Final: L={result.L_mm.toFixed(2)}, G={result.G_mm.toFixed(2)} mm
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => runSynthesis(targetF0, hMm, effectiveEpsR, refine)}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-400 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? "Synthesizing..." : "Synthesize Geometry"}
          </button>
        </section>

        {/* Right Workspace: KPI Cards + Charts */}
        <section className="lg:col-span-8 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* 5 KPI Metric Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
              <div className="text-[11px] font-medium text-slate-400">
                Predicted Patch L
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-amber-400 tabular-nums">
                {result ? `${result.L_mm.toFixed(2)} mm` : "—"}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">Square copper</div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
              <div className="text-[11px] font-medium text-slate-400">
                Predicted Gap G
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-sky-400 tabular-nums">
                {result ? `${result.G_mm.toFixed(2)} mm` : "—"}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                {result ? `p = ${result.p_mm.toFixed(2)} mm` : "Periodicity p"}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
              <div className="text-[11px] font-medium text-slate-400">
                Verified Resonance f₀
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-cyan-300 tabular-nums">
                {result ? `${result.sim_f0_ghz.toFixed(3)} GHz` : "—"}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-emerald-400">
                {result ? `±90° BW: ${result.sim_bw_ghz.toFixed(3)} GHz` : "EM Verified"}
              </div>
            </div>

            <div
              className={`rounded-xl border p-3.5 ${
                errorPassed
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : "border-slate-800 bg-slate-900/80"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-300">
                <span>Verification Error</span>
                {errorPassed && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
              </div>
              <div
                className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                  errorPassed ? "text-emerald-300" : "text-amber-300"
                }`}
              >
                {result ? `${result.error_pct.toFixed(3)}%` : "—"}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                {result ? `${result.error_mhz.toFixed(2)} MHz` : "Target delta"}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
                <span>ML Inference</span>
                <Zap className="h-3.5 w-3.5 text-cyan-400" />
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                {result ? `${result.inference_ms.toFixed(2)} ms` : "—"}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">Surrogate latency</div>
            </div>
          </div>

          {/* Reflection Phase Chart + 2D Unit Cell SVG */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <ReflectionPhaseChart
                curve={result?.curve || []}
                fLowGhz={result?.f_low_ghz}
                fHighGhz={result?.f_high_ghz}
                targetF0Ghz={result?.target_f0_ghz ?? targetF0}
              />
            </div>
            <div className="xl:col-span-5">
              <UnitCellSVG
                L_mm={result?.L_mm}
                G_mm={result?.G_mm}
                h_mm={result?.h_mm ?? hMm}
                eps_r={result?.eps_r ?? effectiveEpsR}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
