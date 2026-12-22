"use client";

import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type GoalPoint = {
  /** Two-line axis label, e.g. ["0-0", "Win %"]. */
  lines: [string, string];
  label: string;
  value: number | null; // the metric, in percent
  target: number; // its goal, in percent
  ratio: number | null; // value ÷ target
  color: string; // same blue → white → red shading as the tiles
};

function Tick({ x, y, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const [a, b] = (payload?.value ?? "").split("|");
  return (
    <text x={x} y={y} textAnchor="middle" fill="#374151" fontSize={11}>
      <tspan x={x} dy={12}>
        {a}
      </tspan>
      <tspan x={x} dy={13}>
        {b}
      </tspan>
    </text>
  );
}

/** Each metric as a percentage of its goal, so 100% means the goal was met exactly. */
export default function GoalBars({ points }: { points: GoalPoint[] }) {
  const data = points.map((p) => ({ ...p, axis: p.lines.join("|"), bar: p.ratio ?? 0 }));
  const top = Math.max(1.5, Math.ceil(Math.max(...data.map((d) => d.bar)) * 4) / 4);
  const ticks = Array.from({ length: Math.round(top / 0.25) + 1 }, (_, i) => i * 0.25).filter((t) => t % 0.5 === 0);

  return (
    <div className="goalbars">
      <ResponsiveContainer width="100%" height={262}>
        <BarChart data={data} margin={{ top: 18, right: 6, bottom: 4, left: 0 }} barCategoryGap="22%">
          <CartesianGrid stroke="#f3f4f6" vertical={false} />
          <XAxis dataKey="axis" tick={<Tick />} interval={0} tickLine={false} axisLine={{ stroke: "#e5e7eb" }} height={34} />
          <YAxis
            domain={[0, top]}
            ticks={ticks}
            tickFormatter={(v: number) => `${Math.round(v * 100)}%`}
            tick={{ fontSize: 11, fill: "#6b7280" }}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <ReferenceLine y={1} stroke="#6b7280" strokeDasharray="4 3" />
          <Tooltip
            cursor={{ fill: "rgba(0,0,0,0.03)" }}
            content={({ active, payload }) => {
              const d = active && payload?.[0]?.payload;
              if (!d) return null;
              return (
                <div className="tip">
                  <div className="t">{d.label}</div>
                  {d.value === null
                    ? "No chances yet"
                    : `${d.value.toFixed(1)}% vs goal ${d.target}% = ${Math.round(d.ratio * 100)}% of goal`}
                </div>
              );
            }}
          />
          <Bar dataKey="bar" isAnimationActive={false} stroke="#d1d5db" strokeWidth={1} radius={[3, 3, 0, 0]}>
            {data.map((d) => (
              <Cell key={d.label} fill={d.color} />
            ))}
            <LabelList
              dataKey="ratio"
              position="top"
              formatter={(v: unknown) => (typeof v === "number" ? `${Math.round(v * 100)}%` : "—")}
              style={{ fontSize: 11, fill: "#111111" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="caption">Each metric as a % of its goal · dashed line = 100% (goal met)</div>
    </div>
  );
}
