import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

function PhaseTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const phase = payload[0]?.value;
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-xl">
      <div className="font-mono text-slate-300">
        f = <span className="text-white font-semibold">{Number(label).toFixed(3)} GHz</span>
      </div>
      <div className="font-mono text-cyan-300 mt-0.5">
        ∠Γ = <span className="font-semibold">{Number(phase).toFixed(2)}°</span>
      </div>
    </div>
  );
}

export default function ReflectionPhaseChart({
  curve = [],
  fLowGhz,
  fHighGhz,
  targetF0Ghz,
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Verified Reflection Phase Response (1–10 GHz)
          </h3>
          <p className="text-xs text-slate-400">
            0° AMC resonance with shaded ±90° operating bandwidth
          </p>
        </div>
        {fLowGhz != null && fHighGhz != null && (
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-mono text-emerald-300">
            ±90° Band: {fLowGhz.toFixed(3)} – {fHighGhz.toFixed(3)} GHz
          </span>
        )}
      </div>

      <div className="h-72 w-full">
        {curve.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">
            No reflection-phase curve available.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={curve}
              margin={{ top: 10, right: 16, left: -12, bottom: 8 }}
            >
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis
                dataKey="freq"
                type="number"
                domain={[1, 10]}
                tickCount={10}
                stroke="#94a3b8"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                label={{
                  value: "Frequency (GHz)",
                  position: "insideBottom",
                  offset: -4,
                  fill: "#94a3b8",
                  fontSize: 11,
                }}
              />
              <YAxis
                domain={[-180, 180]}
                ticks={[-180, -90, 0, 90, 180]}
                stroke="#94a3b8"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                unit="°"
              />
              <Tooltip content={<PhaseTooltip />} />

              {fLowGhz != null && fHighGhz != null && (
                <ReferenceArea
                  x1={fLowGhz}
                  x2={fHighGhz}
                  fill="#10b981"
                  fillOpacity={0.14}
                  strokeOpacity={0}
                />
              )}

              <ReferenceLine y={90} stroke="#10b981" strokeDasharray="4 4" strokeOpacity={0.6} />
              <ReferenceLine y={0} stroke="#cbd5e1" strokeWidth={1.2} strokeOpacity={0.7} />
              <ReferenceLine y={-90} stroke="#10b981" strokeDasharray="4 4" strokeOpacity={0.6} />

              {targetF0Ghz != null && (
                <ReferenceLine
                  x={targetF0Ghz}
                  stroke="#f59e0b"
                  strokeDasharray="5 4"
                  strokeWidth={1.6}
                  label={{
                    value: `Target ${Number(targetF0Ghz).toFixed(2)} GHz`,
                    position: "top",
                    fill: "#fbbf24",
                    fontSize: 11,
                  }}
                />
              )}

              <Line
                type="monotone"
                dataKey="phase"
                stroke="#22d3ee"
                strokeWidth={2.2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
