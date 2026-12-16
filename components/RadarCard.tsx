"use client";

import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer } from "recharts";

export type RadarPoint = { metric: string; value: number | null; max: number };

/** Season profile: each metric scaled to 0-100 against its max (2K CSW % tops out at 70). */
export default function RadarCard({ points }: { points: RadarPoint[] }) {
  const data = points.map((p) => ({
    metric: p.metric,
    score: p.value === null ? 0 : Math.min(100, (p.value / p.max) * 100),
  }));
  return (
    <div className="radar">
      <ResponsiveContainer width="100%" height={250}>
        <RadarChart data={data} outerRadius="70%">
          <PolarGrid stroke="#e5e7eb" />
          <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: "#374151" }} />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          <Radar dataKey="score" stroke="#111111" strokeWidth={1.5} fill="#111111" fillOpacity={0.08} isAnimationActive={false} />
        </RadarChart>
      </ResponsiveContainer>
      <div className="caption">Season profile · 2K CSW % scaled to 70</div>
    </div>
  );
}
