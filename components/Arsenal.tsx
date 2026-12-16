import type { Pitch } from "@/lib/types";

/** The fields the chart needs from each pitch. */
export type UsagePitch = Pick<Pitch, "batter_side" | "strikes" | "pitch_type">;
import { groupBy } from "@/lib/metrics";
import { lighten, pitchColor, textOn } from "@/lib/pitchColors";

type Usage = { overall: number | null; pre: number | null; twoK: number | null };
type Row = { type: string; total: number; L: Usage; R: Usage };

const share = (n: number, d: number) => (d > 0 ? (n / d) * 100 : null);

/** Pitch-type usage against each batter side, overall and split by count (before two strikes vs two strikes). */
function usage(pitches: UsagePitch[], order?: string[]): Row[] {
  const sides = {
    L: pitches.filter((p) => p.batter_side === "L"),
    R: pitches.filter((p) => p.batter_side === "R"),
  };
  const byType = groupBy(pitches, (p) => p.pitch_type);
  const types = order ?? [...byType.keys()].filter(Boolean).sort((a, b) => byType.get(b)!.length - byType.get(a)!.length);

  const forSide = (ps: UsagePitch[], type: string): Usage => {
    const pre = ps.filter((p) => p.strikes < 2);
    const twoK = ps.filter((p) => p.strikes === 2);
    const of = (list: UsagePitch[]) => list.filter((p) => p.pitch_type === type).length;
    return {
      overall: share(of(ps), ps.length),
      pre: share(of(pre), pre.length),
      twoK: share(of(twoK), twoK.length),
    };
  };

  return types.map((type) => ({
    type,
    total: byType.get(type)?.length ?? 0,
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

/** The longest bar's value, so two charts can share one bar scale. */
export function arsenalMax(pitches: UsagePitch[], order?: string[]): number {
  return Math.max(0, ...usage(pitches, order).flatMap((r) => [r.L.pre, r.L.twoK, r.R.pre, r.R.twoK].map((v) => v ?? 0)));
}

/**
 * `order` fixes which pitches appear and in what order (otherwise: most thrown first);
 * `scaleMax` sets the bar scale (otherwise: this chart's longest bar).
 */
export default function Arsenal({ pitches, order, scaleMax }: { pitches: UsagePitch[]; order?: string[]; scaleMax?: number }) {
  const rows = usage(pitches, order);
  const max = scaleMax ?? arsenalMax(pitches, order);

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
