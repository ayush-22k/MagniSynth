import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  Search,
  UploadCloud,
} from "lucide-react";
import {
  exportDatasetCsv,
  fetchDatasetPreview,
  generateDataset,
  uploadDatasetCsv,
} from "../api/client";

export default function DatasetManager({ onDatasetUpdated }) {
  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Generator controls
  const [nSamples, setNSamples] = useState(400);
  const [genSubstrate, setGenSubstrate] = useState("multi");

  // Upload & Action states
  const [dragActive, setDragActive] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const loadPreview = useCallback(async () => {
    setLoadingPreview(true);
    try {
      const data = await fetchDatasetPreview();
      setPreview(data);
    } catch (err) {
      setActionError(err.message || "Failed to load dataset preview.");
    } finally {
      setLoadingPreview(false);
    }
  }, []);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  async function handleFileUpload(file) {
    if (!file) return;
    setActionLoading(true);
    setActionMessage("");
    setActionError("");
    try {
      const res = await uploadDatasetCsv(file);
      setActionMessage(`${res.message} (Best: ${res.best_model})`);
      await loadPreview();
      if (onDatasetUpdated) await onDatasetUpdated();
    } catch (err) {
      setActionError(err.message || "CSV upload failed.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleGenerate(e) {
    e.preventDefault();
    setActionLoading(true);
    setActionMessage("");
    setActionError("");
    try {
      const payload = {
        n_samples: Number(nSamples),
        eps_r: genSubstrate === "multi" ? null : Number(genSubstrate),
      };
      const res = await generateDataset(payload);
      setActionMessage(`${res.message} (Best: ${res.best_model})`);
      await loadPreview();
      if (onDatasetUpdated) await onDatasetUpdated();
    } catch (err) {
      setActionError(err.message || "Dataset generation failed.");
    } finally {
      setActionLoading(false);
    }
  }

  const summary = preview?.summary;
  const rows = preview?.rows || [];
  const filteredRows = rows.filter((row) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return Object.values(row).some((val) => String(val).toLowerCase().includes(q));
  });

  return (
    <div className="space-y-6">
      {(actionMessage || actionError) && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
            actionError
              ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
              : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
          }`}
        >
          {actionError ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
          )}
          <span>{actionError || actionMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. External HFSS / CST / openEMS CSV Uploader */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">
                Import External HFSS / CST / openEMS CSV
              </h2>
              <p className="text-xs text-slate-400">
                Upload a parametric sweep CSV to validate and retrain all ML models on the fly
              </p>
            </div>
            {actionLoading && <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />}
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] font-mono text-slate-300">
            Required schema:{" "}
            <span className="text-cyan-300">L_mm, G_mm, h_mm, f0_GHz, BW_GHz</span>{" "}
            <span className="text-slate-500">(optional: eps_r, min 30 rows)</span>
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) handleFileUpload(dropped);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-7 text-center transition-colors ${
              dragActive
                ? "border-cyan-400 bg-cyan-500/10"
                : "border-slate-700 bg-slate-950/40 hover:border-slate-600"
            }`}
          >
            <UploadCloud className="h-8 w-8 text-cyan-400 mb-2" />
            <span className="text-sm font-medium text-slate-200">
              Drop your .csv file here, or click to browse
            </span>
            <span className="text-xs text-slate-500 mt-1">
              Automatically retrains SVR, MLP, XGBoost, Gradient Boosting, KNN & Inverse MLP
            </span>
            <input
              type="file"
              accept=".csv"
              className="hidden"
              disabled={actionLoading}
              onChange={(e) => {
                const selected = e.target.files?.[0];
                if (selected) handleFileUpload(selected);
                e.target.value = "";
              }}
            />
          </label>
        </section>

        {/* 2. Parametric Dataset Generator */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Parametric Physics Dataset Generator
            </h2>
            <p className="text-xs text-slate-400">
              Synthesize a fresh analytical EM dataset and retrain all surrogate models
            </p>
          </div>

          <form onSubmit={handleGenerate} className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label className="font-medium text-slate-300">
                  Sample Count (100–600)
                </label>
                <span className="font-mono text-cyan-300">{nSamples} samples</span>
              </div>
              <input
                type="range"
                min={100}
                max={600}
                step={50}
                value={nSamples}
                onChange={(e) => setNSamples(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Substrate Sampling Mode
              </label>
              <select
                value={genSubstrate}
                onChange={(e) => setGenSubstrate(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                <option value="multi">Multi-Substrate (2.2, 3.55, 4.4, 6.15)</option>
                <option value="4.4">FR-4 Only (εr = 4.4)</option>
                <option value="3.55">Rogers RO4003C Only (εr = 3.55)</option>
                <option value="2.2">RT/duroid 5880 Only (εr = 2.2)</option>
                <option value="6.15">Rogers RO3006 Only (εr = 6.15)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={actionLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-4 py-2.5 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-500/25 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${actionLoading ? "animate-spin" : ""}`} />
              {actionLoading ? "Generating & Retraining..." : "Generate & Retrain Models"}
            </button>
          </form>
        </section>
      </div>

      {/* 3. Dataset Summary & Preview Table */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 font-mono text-slate-200">
              Total Rows: {summary?.total_rows ?? "—"}
            </span>
            <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 font-mono text-cyan-300">
              f₀: {summary ? `${summary.f0_min_ghz.toFixed(2)}–${summary.f0_max_ghz.toFixed(2)} GHz` : "—"}
            </span>
            <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 font-mono text-emerald-300">
              BW: {summary ? `${summary.bw_min_ghz.toFixed(2)}–${summary.bw_max_ghz.toFixed(2)} GHz` : "—"}
            </span>
            <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 font-mono text-amber-300">
              εr: {summary ? summary.substrates.join(", ") : "—"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                placeholder="Filter rows..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={exportDatasetCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400 hover:text-cyan-300 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Download CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-lg border border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-medium">#</th>
                <th className="py-2.5 px-3 font-medium text-right">L_mm</th>
                <th className="py-2.5 px-3 font-medium text-right">G_mm</th>
                <th className="py-2.5 px-3 font-medium text-right">h_mm</th>
                <th className="py-2.5 px-3 font-medium text-right">eps_r</th>
                <th className="py-2.5 px-3 font-medium text-right">f0_GHz</th>
                <th className="py-2.5 px-3 font-medium text-right">BW_GHz</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {loadingPreview ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 font-sans">
                    Loading dataset preview...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 font-sans">
                    No matching rows found.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/40">
                    <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                    <td className="py-2 px-3 text-right text-amber-300">{Number(row.L_mm).toFixed(4)}</td>
                    <td className="py-2 px-3 text-right text-sky-300">{Number(row.G_mm).toFixed(4)}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{Number(row.h_mm).toFixed(4)}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{Number(row.eps_r).toFixed(2)}</td>
                    <td className="py-2 px-3 text-right text-cyan-300">{Number(row.f0_GHz).toFixed(4)}</td>
                    <td className="py-2 px-3 text-right text-emerald-300">{Number(row.BW_GHz).toFixed(4)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
