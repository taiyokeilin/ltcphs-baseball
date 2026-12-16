import type { Pitch } from "@/lib/types";
import { groupBy } from "@/lib/metrics";
import { lighten, pitchColor, textOn } from "@/lib/pitchColors";

type Usage = { overall: number | null; pre: number | null; twoK: number | null };
type Row = { type: string; total: number; L: Usage; R: Usage };

const share = (n: number, d: number) => (d > 0 ? (n / d) * 100 : null);

/** Pitch-type usage against each batter side, overall and split by count (before two strikes vs two strikes). */
function usage(pitches: Pitch[]): Row[] {
  const sides = {
    L: pitches.filter((p) => p.batter_side === "L"),
    R: pitches.filter((p) => p.batter_side === "R"),
  };
  const byType = groupBy(pitches, (p) => p.pitch_type);
  const types = [...byType.keys()].filter(Boolean).sort((a, b) => byType.get(b)!.length - byType.get(a)!.length);

  const forSide = (ps: Pitch[], type: string): Usage => {
    const pre = ps.filter((p) => p.strikes < 2);
    const twoK = ps.filter((p) => p.strikes === 2);
    const of = (list: Pitch[]) => list.filter((p) => p.pitch_type === type).length;
    return {
      overall: share(of(ps), ps.length),
      pre: share(of(pre), pre.length),
      twoK: share(of(twoK), twoK.length),
    };
  };

  return types.map((type) => ({
    type,
    total: byType.get(type)!.length,
    L: forSide(sides.L, type),
    R: forSide(sides.R, type),
  }));
}

const fmt = (v: number | null) => (v === null ? "—" : `${Math.round(v)}%`);

function Bar({ value, max, color, side }: { value: number | null; max: number; color: string; side: "L" | "R" }) {
  const width = value === null || max === 0 ? 0 : value / max;
  return (
    <div className={`ars-line ${side === "L" ? "left" : "right"}`}>
      <span className="ars-num">{fmt(value)}</span>
      <span className="ars-bar" style={{ width: `calc((100% - 44px) * ${width})`, background: color }} />
    </div>
  );
}

export default function Arsenal({ pitches }: { pitches: Pitch[] }) {
  const rows = usage(pitches);
  const max = Math.max(0, ...rows.flatMap((r) => [r.L.pre, r.L.twoK, r.R.pre, r.R.twoK].map((v) => v ?? 0)));

  if (rows.length === 0) return <div className="arsenal empty">No pitches yet.</div>;

  return (
    <div className="arsenal" role="table" aria-label="Pitch usage by batter side and count">
      <div className="ars-head left" role="columnheader">Usage vs LHH</div>
      <div className="ars-head mid" role="columnheader">Overall Usage</div>
      <div className="ars-head right" role="columnheader">Usage vs RHH</div>
      {rows.map((r) => {
        const color = pitchColor(r.type);
        const light = lighten(color);
        return (
          <div className="ars-row" role="row" key={r.type}>
            <div
              className="ars-side left"
              title={`vs LHH: ${fmt(r.L.pre)} before two strikes, ${fmt(r.L.twoK)} with two strikes`}
            >
              <Bar value={r.L.pre} max={max} color={color} side="L" />
              <Bar value={r.L.twoK} max={max} color={light} side="L" />
            </div>
            <div className="ars-overall">{fmt(r.L.overall)}</div>
            <div className="ars-badge" style={{ background: color, color: textOn(color) }} title={`${r.total} thrown`}>
              {r.type}
            </div>
            <div className="ars-overall">{fmt(r.R.overall)}</div>
            <div
              className="ars-side right"
              title={`vs RHH: ${fmt(r.R.pre)} before two strikes, ${fmt(r.R.twoK)} with two strikes`}
            >
              <Bar value={r.R.pre} max={max} color={color} side="R" />
              <Bar value={r.R.twoK} max={max} color={light} side="R" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
