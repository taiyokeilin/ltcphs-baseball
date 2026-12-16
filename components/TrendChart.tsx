"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Key = "ooWin" | "oneWin" | "levWin" | "twoKCSW" | "efficientPct";

/** Per game: [rate, numerator, denominator] for each metric. */
export type TrendPoint = { label: string; values: Record<Key, [number | null, number, number]> };

const METRICS: { key: Key; label: string; color: string }[] = [
  { key: "ooWin", label: "0-0 Win %", color: "#111111" },
  { key: "oneWin", label: "1-1 Win %", color: "#2563eb" },
  { key: "levWin", label: "All Lev. Win %", color: "#9ca3af" },
  { key: "twoKCSW", label: "2K CSW %", color: "#dc2626" },
  { key: "efficientPct", label: "Efficient PA %", color: "#16a34a" },
];

export default function TrendChart({ points }: { points: TrendPoint[] }) {
  const [shown, setShown] = useState<Set<Key>>(new Set(METRICS.map((m) => m.key)));
  const toggle = (k: Key) =>
    setShown((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const data = points.map((p) => {
    const row: Record<string, string | number | null> = { label: p.label };
    for (const m of METRICS) row[m.key] = p.values[m.key][0];
    return row;
  });

  if (points.length === 0) return <p className="empty">No games yet.</p>;

  return (
    <>
      <div className="toggles">
        {METRICS.map((m) => (
          <label key={m.key}>
            <input type="checkbox" checked={shown.has(m.key)} onChange={() => toggle(m.key)} />
            <span style={{ color: m.color }}>■</span> {m.label}
          </label>
        ))}
      </div>
      <div className="chart">
        <ResponsiveContainer width="100%" height={360}>
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
            <CartesianGrid stroke="#f3f4f6" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "#6b7280" }}
              tickLine={false}
              axisLine={{ stroke: "#e5e7eb" }}
              padding={{ left: 60, right: 60 }}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(v) => `${v}%`}
              tick={{ fontSize: 11, fill: "#6b7280" }}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              content={({ active, label }) => {
                if (!active) return null;
                const p = points.find((x) => x.label === label);
                if (!p) return null;
                return (
                  <div className="tip">
                    <div className="t">{label}</div>
                    {METRICS.filter((m) => shown.has(m.key)).map((m) => {
                      const [v, n, d] = p.values[m.key];
                      return (
                        <div key={m.key}>
                          <span style={{ color: m.color }}>■</span> {m.label}:{" "}
                          {v === null ? "—" : `${v.toFixed(1)}% (${n}/${d})`}
                        </div>
                      );
                    })}
                  </div>
                );
              }}
            />
            {METRICS.filter((m) => shown.has(m.key)).map((m) => (
              <Line
                key={m.key}
                dataKey={m.key}
                stroke={m.color}
                strokeWidth={2}
                dot={{ r: 3, fill: m.color }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
