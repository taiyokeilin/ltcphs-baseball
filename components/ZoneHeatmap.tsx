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
type Cell = { id: string; inZone: boolean; row: Row; side: Side; points: string; cx: number; cy: number };

// ---------------------------------------------------------------------------
// Geometry (SVG units). Pitcher's view: for a right-handed pitcher arm side is on the right.
// The zone's inner lines run out to the edges of the outer box, so each out-of-zone corner
// is an L: the space above (or below) the zone's outer third plus the space beside its top
// (or bottom) third.
// ---------------------------------------------------------------------------
const O = { x: 20, y: 16, w: 280, h: 320 }; // outer box
const Z = { x: 75, y: 81, w: 170, h: 190 }; // strike zone
const zx = [Z.x, Z.x + Z.w / 3, Z.x + (2 * Z.w) / 3, Z.x + Z.w];
const zy = [Z.y, Z.y + Z.h / 3, Z.y + (2 * Z.h) / 3, Z.y + Z.h];
const OR = O.x + O.w; // outer right
const OB = O.y + O.h; // outer bottom
const ROWS: Row[] = ["high", "middle", "low"];

const rect = (x1: number, y1: number, x2: number, y2: number) => `${x1},${y1} ${x2},${y1} ${x2},${y2} ${x1},${y2}`;
const poly = (...pts: [number, number][]) => pts.map(([x, y]) => `${x},${y}`).join(" ");

function cells(hand: Hand): Cell[] {
  // Left-to-right sides depend on throwing hand (pitcher's view).
  const cols: Side[] = hand === "R" ? ["glove", "middle", "arm"] : ["arm", "middle", "glove"];
  const out: Cell[] = [];
  // nine in-zone cells
  ROWS.forEach((row, r) =>
    cols.forEach((side, c) =>
      out.push({
        id: `in-${row}-${side}`,
        inZone: true,
        row,
        side,
        points: rect(zx[c], zy[r], zx[c + 1], zy[r + 1]),
        cx: (zx[c] + zx[c + 1]) / 2,
        cy: (zy[r] + zy[r + 1]) / 2,
      }),
    ),
  );
  const [L, , R] = cols;
  // top and bottom middle
  out.push({ id: "out-high-middle", inZone: false, row: "high", side: "middle", points: rect(zx[1], O.y, zx[2], Z.y), cx: (zx[1] + zx[2]) / 2, cy: (O.y + Z.y) / 2 });
  out.push({ id: "out-low-middle", inZone: false, row: "low", side: "middle", points: rect(zx[1], Z.y + Z.h, zx[2], OB), cx: (zx[1] + zx[2]) / 2, cy: (Z.y + Z.h + OB) / 2 });
  // left and right middle
  out.push({ id: `out-middle-${L}`, inZone: false, row: "middle", side: L, points: rect(O.x, zy[1], Z.x, zy[2]), cx: (O.x + Z.x) / 2, cy: (zy[1] + zy[2]) / 2 });
  out.push({ id: `out-middle-${R}`, inZone: false, row: "middle", side: R, points: rect(Z.x + Z.w, zy[1], OR, zy[2]), cx: (Z.x + Z.w + OR) / 2, cy: (zy[1] + zy[2]) / 2 });
  // four L-shaped corners; the label sits in the square corner piece
  out.push({ id: `out-high-${L}`, inZone: false, row: "high", side: L, points: poly([O.x, O.y], [zx[1], O.y], [zx[1], Z.y], [Z.x, Z.y], [Z.x, zy[1]], [O.x, zy[1]]), cx: (O.x + Z.x) / 2, cy: (O.y + Z.y) / 2 });
  out.push({ id: `out-high-${R}`, inZone: false, row: "high", side: R, points: poly([zx[2], O.y], [OR, O.y], [OR, zy[1]], [Z.x + Z.w, zy[1]], [Z.x + Z.w, Z.y], [zx[2], Z.y]), cx: (Z.x + Z.w + OR) / 2, cy: (O.y + Z.y) / 2 });
  out.push({ id: `out-low-${L}`, inZone: false, row: "low", side: L, points: poly([O.x, zy[2]], [Z.x, zy[2]], [Z.x, Z.y + Z.h], [zx[1], Z.y + Z.h], [zx[1], OB], [O.x, OB]), cx: (O.x + Z.x) / 2, cy: (Z.y + Z.h + OB) / 2 });
  out.push({ id: `out-low-${R}`, inZone: false, row: "low", side: R, points: poly([Z.x + Z.w, zy[2]], [OR, zy[2]], [OR, OB], [zx[2], OB], [zx[2], Z.y + Z.h], [Z.x + Z.w, Z.y + Z.h]), cx: (Z.x + Z.w + OR) / 2, cy: (Z.y + Z.h + OB) / 2 });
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

/** The busiest cell's share of pitches (0–1), so two heatmaps can share one color scale. */
export function zoneMaxShare(pitches: ZonePitch[]): number {
  const counts = new Map<string, number>();
  for (const p of pitches) {
    const id = cellId(p);
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return pitches.length ? Math.max(0, ...counts.values()) / pitches.length : 0;
}

/**
 * `filters` off hides the batter / count / pitch-type controls (the Compare tab filters for it);
 * `maxShare` sets the color scale (otherwise: this map's busiest cell).
 */
export default function ZoneHeatmap({
  pitches,
  hand,
  types,
  filters = true,
  maxShare,
}: {
  pitches: ZonePitch[];
  hand: Hand;
  types: string[];
  filters?: boolean;
  maxShare?: number;
}) {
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
  const busiest = Math.max(0, ...[...byCell.values()].map((l) => l.length));
  const scale = maxShare ?? (total > 0 ? busiest / total : 0); // darkest = this share of pitches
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

  const leftLabel = hand === "R" ? "Glove side" : "Arm side";
  const rightLabel = hand === "R" ? "Arm side" : "Glove side";

  return (
    <div className="heatmap">
      {filters && (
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
      )}

      <svg viewBox="0 0 320 372" className="heat-svg" role="img" aria-label="Pitch location heatmap, share of pitches in each zone">
        {layout.map((c) => {
          const n = byCell.get(c.id)?.length ?? 0;
          const t = scale > 0 && total > 0 ? Math.min(1, n / total / scale) : 0;
          return (
            <g
              key={c.id}
              data-cell={c.id}
              onMouseMove={(e) => setHover({ id: c.id, x: e.clientX, y: e.clientY })}
              onMouseLeave={() => setHover(null)}
            >
              <polygon points={c.points} fill={fill(t)} stroke="#d1d5db" strokeWidth={1} />
              <text
                x={c.cx}
                y={c.cy}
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
          : `${total} pitch${total === 1 ? "" : "es"} · pitcher's view · ${hand === "R" ? "RHP" : "LHP"}`}
        {unplaced > 0 && ` · ${unplaced} without a location`}
      </div>
      {tip}
    </div>
  );
}
