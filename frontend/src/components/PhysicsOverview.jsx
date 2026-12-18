import { Clock, Cpu, Filter, Layers, Zap } from "lucide-react";

export default function PhysicsOverview({ metrics }) {
  const speedup = metrics?.speedup_comparison || {
    full_wave_sweep_est_min: 180,
    ml_single_inference_ms: 1.96,
    design_cycle_reduction_pct: 99.9,
  };

  return (
    <div className="space-y-6">
      {/* 1. Computational Speedup Comparison */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-6 backdrop-blur-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Conventional Full-Wave Solver
            </span>
            <Clock className="h-5 w-5 text-amber-400" />
          </div>
          <div className="font-mono text-3xl font-bold text-amber-400 tabular-nums">
            ~{speedup.full_wave_sweep_est_min} min
          </div>
          <p className="mt-2 text-xs text-slate-300 leading-relaxed">
            Representative 100-point parametric sweep in commercial full-wave 3D
            solvers (ANSYS HFSS / CST Microwave Studio) requiring iterative mesh
            refinement and manual frequency-band tuning.
          </p>
        </div>

        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-6 backdrop-blur-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              MagniSynth ML Surrogate
            </span>
            <Zap className="h-5 w-5 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-3xl font-bold text-emerald-300 tabular-nums">
              {Number(speedup.ml_single_inference_ms).toFixed(2)} ms
            </span>
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-200">
              {speedup.design_cycle_reduction_pct}% faster
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-200 leading-relaxed">
            Instantaneous forward & inverse surrogate inference paired with
            millisecond analytical EM verification—eliminating repetitive
            full-wave trial-and-error sweeps.
          </p>
        </div>
      </section>

      {/* 2. Electromagnetic Principles Cards */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm space-y-2.5">
          <div className="flex items-center gap-2 text-cyan-300">
            <Layers className="h-4 w-4" />
            <h3 className="text-sm font-semibold text-white">
              PEC vs. AMC Reflection Behavior
            </h3>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            A Perfect Electric Conductor (PEC) reflects incident waves with a{" "}
            <span className="font-mono text-amber-300">180°</span> phase reversal,
            forcing antennas to sit at least{" "}
            <span className="font-mono text-slate-100">λ/4</span> above the ground
            plane. An Artificial Magnetic Conductor (AMC) synthesizes a high-impedance
            surface (<span className="font-mono text-cyan-300">Γ = (Zₛ − η₀)/(Zₛ + η₀)</span>)
            that reflects waves{" "}
            <span className="font-mono text-emerald-300">in-phase (0°)</span>, enabling
            ultra-low-profile 5G, IoT, and wearable antennas.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm space-y-2.5">
          <div className="flex items-center gap-2 text-amber-300">
            <Cpu className="h-4 w-4" />
            <h3 className="text-sm font-semibold text-white">
              Equivalent Parallel-LC Model
            </h3>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Near resonance, the periodic metallic patch array acts as a capacitive
            grid impedance <span className="font-mono text-cyan-300">Z_g = 1/(jωC)</span>{" "}
            in parallel with the grounded dielectric slab inductance{" "}
            <span className="font-mono text-cyan-300">Z_d</span>, resonating at{" "}
            <span className="font-mono text-amber-300">f_res = 1 / (2π√LC)</span>.
            Increasing patch length <span className="font-mono">L</span> or narrowing
            gap <span className="font-mono">G</span> increases capacitance{" "}
            <span className="font-mono">C</span> and shifts <span className="font-mono">f₀</span>{" "}
            downward.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm space-y-2.5">
          <div className="flex items-center gap-2 text-emerald-300">
            <Filter className="h-4 w-4" />
            <h3 className="text-sm font-semibold text-white">
              ±180° Phase-Wrap Artifact Filtering
            </h3>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Raw phase curves wrap discontinuously between{" "}
            <span className="font-mono text-amber-300">+180°</span> and{" "}
            <span className="font-mono text-amber-300">−180°</span>, which naive
            zero-crossing detectors misclassify as resonances. MagniSynth guards
            every <span className="font-mono">0°</span>,{" "}
            <span className="font-mono">+90°</span>, and{" "}
            <span className="font-mono">−90°</span> crossing with{" "}
            <span className="font-mono text-emerald-300">|Δφ| &lt; 90°</span> to
            extract clean, physically valid training labels.
          </p>
        </div>
      </section>
    </div>
  );
}
