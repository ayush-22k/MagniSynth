export default function UnitCellSVG({
  L_mm = 13.28,
  G_mm = 1.53,
  h_mm = 1.6,
  eps_r = 4.4,
}) {
  const L = Number(L_mm) || 12;
  const G = Number(G_mm) || 1;
  const p = L + G;

  const viewSize = 320;
  const maxBox = 200;
  const originX = (viewSize - maxBox) / 2;
  const originY = 48;

  const patchRatio = Math.max(0.2, Math.min(0.96, L / p));
  const patchSize = maxBox * patchRatio;
  const patchOffset = (maxBox - patchSize) / 2;
  const halfGap = G / 2;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm flex flex-col justify-between">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">
            2D Unit-Cell Geometry (Top View)
          </h3>
          <p className="text-xs text-slate-400">
            Proportional copper patch on grounded dielectric
          </p>
        </div>
        <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-mono text-amber-300">
          εr = {Number(eps_r).toFixed(2)}
        </span>
      </div>

      <div className="flex items-center justify-center">
        <svg
          viewBox={`0 0 ${viewSize} ${viewSize}`}
          className="w-full max-w-[300px] h-auto select-none"
          role="img"
          aria-label="AMC Unit Cell Top View"
        >
          <defs>
            <linearGradient id="copperGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
            <pattern id="subGrid" width="16" height="16" patternUnits="userSpaceOnUse">
              <path
                d="M 16 0 L 0 0 0 16"
                fill="none"
                stroke="#334155"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>

          {/* Outer dielectric substrate (periodicity p) */}
          <rect
            x={originX}
            y={originY}
            width={maxBox}
            height={maxBox}
            rx={4}
            fill="#0f172a"
            stroke="#475569"
            strokeWidth="1.5"
          />
          <rect
            x={originX}
            y={originY}
            width={maxBox}
            height={maxBox}
            fill="url(#subGrid)"
            opacity="0.55"
          />

          {/* Centered square copper patch (length L) */}
          <rect
            x={originX + patchOffset}
            y={originY + patchOffset}
            width={patchSize}
            height={patchSize}
            rx={2}
            fill="url(#copperGrad)"
            stroke="#fde68a"
            strokeWidth="1.5"
          />

          {/* Top periodicity dimension line (p) */}
          <line
            x1={originX}
            y1={originY - 18}
            x2={originX + maxBox}
            y2={originY - 18}
            stroke="#38bdf8"
            strokeWidth="1.3"
          />
          <line x1={originX} y1={originY - 23} x2={originX} y2={originY - 13} stroke="#38bdf8" strokeWidth="1.3" />
          <line x1={originX + maxBox} y1={originY - 23} x2={originX + maxBox} y2={originY - 13} stroke="#38bdf8" strokeWidth="1.3" />
          <text
            x={originX + maxBox / 2}
            y={originY - 26}
            textAnchor="middle"
            fill="#7dd3fc"
            fontSize="11"
            fontFamily="monospace"
          >
            p = {p.toFixed(2)} mm
          </text>

          {/* Patch length label inside patch (L) */}
          <text
            x={originX + maxBox / 2}
            y={originY + maxBox / 2 + 4}
            textAnchor="middle"
            fill="#0f172a"
            fontSize="12"
            fontWeight="bold"
            fontFamily="monospace"
          >
            L = {L.toFixed(2)} mm
          </text>

          {/* Bottom gap & thickness readout */}
          <text
            x={viewSize / 2}
            y={originY + maxBox + 24}
            textAnchor="middle"
            fill="#cbd5e1"
            fontSize="11"
            fontFamily="monospace"
          >
            Gap G = {G.toFixed(2)} mm (G/2 = {halfGap.toFixed(2)} mm/side)
          </text>
          <text
            x={viewSize / 2}
            y={originY + maxBox + 42}
            textAnchor="middle"
            fill="#94a3b8"
            fontSize="11"
            fontFamily="monospace"
          >
            Substrate h = {Number(h_mm).toFixed(2)} mm
          </text>
        </svg>
      </div>
    </div>
  );
}
