"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import type { Hand, Side } from "@/lib/hand";

/** The few fields the heatmap needs for each pitch (side already turned into arm / glove). */
export type ZonePitch = {
  batter: string; // "R" | "L"
  balls: number;
  strikes: number;
  type: string;
  inZone: boolean;
  vertical: string; // high | middle | low
  side: Side | null; // arm | middle | glove
  result: string;
  contact: string;
};

type Row = "high" | "middle" | "low";
type Cell = { id: string; inZone: boolean; row: Row; side: Side; x: number; y: number; w: number; h: number };

// ---------------------------------------------------------------------------
// Geometry (SVG units). Catcher's view: for a right-handed pitcher arm side is on the left.
// The zone's vertical lines run the full height of the outer box and its top and bottom
// lines run out to the sides, so the out-of-zone corners are wider than high/low middle.
// ---------------------------------------------------------------------------
const O = { x: 20, y: 16, w: 280, h: 320 }; // outer box
const Z = { x: 75, y: 81, w: 170, h: 190 }; // strike zone
const zx = [Z.x, Z.x + Z.w / 3, Z.x + (2 * Z.w) / 3, Z.x + Z.w];
const zy = [Z.y, Z.y + Z.h / 3, Z.y + (2 * Z.h) / 3, Z.y + Z.h];
const ROWS: Row[] = ["high", "middle", "low"];

function cells(hand: Hand): Cell[] {
  // Left-to-right sides depend on throwing hand.
  const cols: Side[] = hand === "R" ? ["arm", "middle", "glove"] : ["glove", "middle", "arm"];
  const out: Cell[] = [];
  // nine in-zone cells
  ROWS.forEach((row, r) =>
    cols.forEach((side, c) =>
      out.push({ id: `in-${row}-${side}`, inZone: true, row, side, x: zx[c], y: zy[r], w: zx[c + 1] - zx[c], h: zy[r + 1] - zy[r] }),
    ),
  );
  // eight out-of-zone cells
  const top = { y: O.y, h: Z.y - O.y };
  const bottom = { y: Z.y + Z.h, h: O.y + O.h - (Z.y + Z.h) };
  for (const [row, band] of [["high", top], ["low", bottom]] as const) {
    out.push({ id: `out-${row}-${cols[0]}`, inZone: false, row, side: cols[0], x: O.x, y: band.y, w: zx[1] - O.x, h: band.h });
    out.push({ id: `out-${row}-middle`, inZone: false, row, side: "middle", x: zx[1], y: band.y, w: zx[2] - zx[1], h: band.h });
    out.push({ id: `out-${row}-${cols[2]}`, inZone: false, row, side: cols[2], x: zx[2], y: band.y, w: O.x + O.w - zx[2], h: band.h });
  }
  out.push({ id: `out-middle-${cols[0]}`, inZone: false, row: "middle", side: cols[0], x: O.x, y: Z.y, w: Z.x - O.x, h: Z.h });
  out.push({ id: `out-middle-${cols[2]}`, inZone: false, row: "middle", side: cols[2], x: Z.x + Z.w, y: Z.y, w: O.x + O.w - (Z.x + Z.w), h: Z.h });
  return out;
}

/** Which cell a pitch lands in. Middle-middle is always in the zone. */
function cellId(p: ZonePitch): string | null {
  if (!p.side || !ROWS.includes(p.vertical as Row)) return null;
  const inZone = p.inZone || (p.vertical === "middle" && p.side === "middle");
  return `${inZone ? "in" : "out"}-${p.vertical}-${p.side}`;
}

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------
const COUNTS = [
  { id: "all", label: "All counts", test: () => true },
  { id: "first", label: "First pitch (0-0)", test: (p: ZonePitch) => p.balls === 0 && p.strikes === 0 },
  { id: "ahead", label: "Pitcher ahead", test: (p: ZonePitch) => p.strikes > p.balls },
  { id: "even", label: "Even", test: (p: ZonePitch) => p.strikes === p.balls },
  { id: "behind", label: "Pitcher behind", test: (p: ZonePitch) => p.balls > p.strikes },
  { id: "pre2k", label: "Pre-2K (0 or 1 strike)", test: (p: ZonePitch) => p.strikes < 2 },
  { id: "2k", label: "2K (2 strikes)", test: (p: ZonePitch) => p.strikes === 2 },
] as const;
type CountId = (typeof COUNTS)[number]["id"];

const BATTERS = [
  { id: "all", label: "All" },
  { id: "L", label: "vs LHH" },
  { id: "R", label: "vs RHH" },
] as const;

// White → dark green by share of the busiest cell.
const GREEN = [27, 94, 32];
const fill = (t: number) => {
  const c = [255, 255, 255].map((w, i) => Math.round(w + (GREEN[i] - w) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
};

const STRIKES = new Set(["called_strike", "swinging_strike", "foul", "in_play"]);
const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : "—");
const label = (row: Row, side: Side, inZone: boolean) => {
  const r = row === "middle" ? "Middle" : row === "high" ? "High" : "Low";
  const s = side === "middle" ? "middle" : side === "arm" ? "arm side" : "glove side";
  const name = row === "middle" && side === "middle" ? "Middle-middle" : `${r}, ${s}`;
  return `${name} (${inZone ? "in zone" : "out of zone"})`;
};

export default function ZoneHeatmap({ pitches, hand, types }: { pitches: ZonePitch[]; hand: Hand; types: string[] }) {
  const [batter, setBatter] = useState<"all" | "L" | "R">("all");
  const [countId, setCountId] = useState<CountId>("all");
  const [type, setType] = useState("all");
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);

  const countTest = COUNTS.find((c) => c.id === countId)!.test;
  const shown = pitches.filter(
    (p) => (batter === "all" || p.batter === batter) && countTest(p) && (type === "all" || p.type === type),
  );
  const byCell = new Map<string, ZonePitch[]>();
  let unplaced = 0;
  for (const p of shown) {
    const id = cellId(p);
    if (!id) {
      unplaced++;
      continue;
    }
    byCell.set(id, [...(byCell.get(id) ?? []), p]);
  }
  const total = shown.length;
  const max = Math.max(0, ...[...byCell.values()].map((l) => l.length));
  const layout = cells(hand);
  const hovered = hover && layout.find((c) => c.id === hover.id);
  const hoveredPitches = hovered ? byCell.get(hovered.id) ?? [] : [];

  const tip = (() => {
    if (!hover || !hovered) return null;
    const ps = hoveredPitches;
    const n = ps.length;
    const count = (r: string) => ps.filter((p) => p.result === r).length;
    const swings = ps.filter((p) => ["swinging_strike", "foul", "in_play"].includes(p.result)).length;
    const bip = ps.filter((p) => p.result === "in_play");
    const left = Math.max(8, Math.min(hover.x - 130, window.innerWidth - 268));
    return createPortal(
      <div className="tip-box" role="tooltip" style={{ left, top: hover.y + 16 }}>
        <div className="tip-title">{label(hovered.row, hovered.side, hovered.inZone)}</div>
        {`${n} of ${total} pitches (${pct(n, total)})`}
        {n > 0 &&
          `\nStrike %: ${pct(ps.filter((p) => STRIKES.has(p.result)).length, n)}` +
            `\nCalled strikes: ${count("called_strike")} · Whiffs: ${count("swinging_strike")}` +
            `\nFouls: ${count("foul")} · Balls: ${count("ball")}` +
            `\nWhiff % of swings: ${pct(count("swinging_strike"), swings)}` +
            `\nIn play: ${bip.length}${bip.length ? ` (hard ${bip.filter((p) => p.contact === "hard").length}, medium ${bip.filter((p) => p.contact === "medium").length}, soft ${bip.filter((p) => p.contact === "soft").length})` : ""}`}
      </div>,
      document.body,
    );
  })();

  const leftLabel = hand === "R" ? "Arm side" : "Glove side";
  const rightLabel = hand === "R" ? "Glove side" : "Arm side";

  return (
    <div className="heatmap">
      <div className="heat-filters">
        <div className="seg" role="group" aria-label="Batter side">
          {BATTERS.map((b) => (
            <button key={b.id} type="button" className={batter === b.id ? "on" : ""} aria-pressed={batter === b.id} onClick={() => setBatter(b.id)}>
              {b.label}
            </button>
          ))}
        </div>
        <select value={countId} onChange={(e) => setCountId(e.target.value as CountId)} aria-label="Count">
          {COUNTS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Pitch type">
          <option value="all">All pitches</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <svg viewBox="0 0 320 372" className="heat-svg" role="img" aria-label="Pitch location heatmap, share of pitches in each zone">
        {layout.map((c) => {
          const n = byCell.get(c.id)?.length ?? 0;
          const t = max > 0 ? n / max : 0;
          return (
            <g
              key={c.id}
              onMouseMove={(e) => setHover({ id: c.id, x: e.clientX, y: e.clientY })}
              onMouseLeave={() => setHover(null)}
            >
              <rect x={c.x} y={c.y} width={c.w} height={c.h} fill={fill(t)} stroke="#d1d5db" strokeWidth={1} />
              <text
                x={c.x + c.w / 2}
                y={c.y + c.h / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={c.inZone ? 14 : 13}
                fontWeight={c.inZone ? 600 : 500}
                fill={t > 0.55 ? "#ffffff" : "#111111"}
                pointerEvents="none"
              >
                {total > 0 ? pct(n, total) : ""}
              </text>
            </g>
          );
        })}
        <rect x={Z.x} y={Z.y} width={Z.w} height={Z.h} fill="none" stroke="#111111" strokeWidth={2} pointerEvents="none" />
        <rect x={O.x} y={O.y} width={O.w} height={O.h} fill="none" stroke="#9ca3af" strokeWidth={1} pointerEvents="none" />
        <text x={O.x} y={O.y + O.h + 22} fontSize={12} fill="#6b7280">
          ← {leftLabel}
        </text>
        <text x={O.x + O.w} y={O.y + O.h + 22} fontSize={12} fill="#6b7280" textAnchor="end">
          {rightLabel} →
        </text>
      </svg>
      <div className="caption">
        {total === 0
          ? "No pitches match these filters."
          : `${total} pitch${total === 1 ? "" : "es"} · catcher's view · ${hand === "R" ? "RHP" : "LHP"}`}
        {unplaced > 0 && ` · ${unplaced} without a location`}
      </div>
      {tip}
    </div>
  );
}
