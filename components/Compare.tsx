"use client";

import { useState } from "react";
import type { Hand } from "@/lib/hand";
import Arsenal, { arsenalMax, type UsagePitch } from "./Arsenal";
import ZoneHeatmap, { zoneMaxShare, type ZonePitch } from "./ZoneHeatmap";

/** One pitch with what Compare needs: the game it was in plus the chart fields. */
export type ComparePitch = { gameIndex: number; zone: ZonePitch; usage: UsagePitch };
export type CompareGame = { index: number; label: string };

type Batters = "all" | "L" | "R";
type Count = "all" | "pre2k" | "2k";
type Group = { from: number; to: number; batters: Batters; count: Count };

const BATTERS: { id: Batters; label: string }[] = [
  { id: "all", label: "All" },
  { id: "L", label: "vs LHH" },
  { id: "R", label: "vs RHH" },
];
const COUNTS: { id: Count; label: string }[] = [
  { id: "all", label: "All counts" },
  { id: "pre2k", label: "Pre-2K" },
  { id: "2k", label: "2K" },
];

function applies(p: ComparePitch, g: Group): boolean {
  const lo = Math.min(g.from, g.to);
  const hi = Math.max(g.from, g.to);
  if (p.gameIndex < lo || p.gameIndex > hi) return false;
  if (g.batters !== "all" && p.zone.batter !== g.batters) return false;
  if (g.count === "pre2k" && p.zone.strikes >= 2) return false;
  if (g.count === "2k" && p.zone.strikes !== 2) return false;
  return true;
}

function describe(g: Group, games: CompareGame[], n: number): string {
  const lo = Math.min(g.from, g.to);
  const hi = Math.max(g.from, g.to);
  const dates = lo === hi ? games[lo].label : `${games[lo].label} – ${games[hi].label}`;
  const parts = [dates];
  if (g.batters !== "all") parts.push(g.batters === "L" ? "vs LHH" : "vs RHH");
  if (g.count !== "all") parts.push(g.count === "2k" ? "2K" : "Pre-2K");
  parts.push(`${n} pitch${n === 1 ? "" : "es"}`);
  return parts.join(" · ");
}

function GroupControls({
  name,
  group,
  games,
  onChange,
}: {
  name: string;
  group: Group;
  games: CompareGame[];
  onChange: (g: Group) => void;
}) {
  return (
    <fieldset className="cmp-group">
      <legend>{name}</legend>
      <label>
        <span>From</span>
        <select value={group.from} onChange={(e) => onChange({ ...group, from: Number(e.target.value) })}>
          {games.map((g) => (
            <option key={g.index} value={g.index}>
              {g.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>To</span>
        <select value={group.to} onChange={(e) => onChange({ ...group, to: Number(e.target.value) })}>
          {games.map((g) => (
            <option key={g.index} value={g.index}>
              {g.label}
            </option>
          ))}
        </select>
      </label>
      <div className="cmp-row">
        <span>Batters</span>
        <div className="seg" role="group" aria-label={`${name} batter side`}>
          {BATTERS.map((b) => (
            <button
              key={b.id}
              type="button"
              className={group.batters === b.id ? "on" : ""}
              aria-pressed={group.batters === b.id}
              onClick={() => onChange({ ...group, batters: b.id })}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>
      <div className="cmp-row">
        <span>Count</span>
        <div className="seg" role="group" aria-label={`${name} count`}>
          {COUNTS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={group.count === c.id ? "on" : ""}
              aria-pressed={group.count === c.id}
              onClick={() => onChange({ ...group, count: c.id })}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  );
}

/**
 * Split this pitcher's pitches into two groups (by game range, batter side, and count) and
 * show the location heatmap or the usage chart for each, side by side on one shared scale.
 */
export default function Compare({
  pitches,
  games,
  hand,
  types,
}: {
  pitches: ComparePitch[];
  games: CompareGame[];
  hand: Hand;
  types: string[];
}) {
  const last = games.length - 1;
  const mid = Math.floor(last / 2);
  // Default: first half of the games vs the second half.
  const [a, setA] = useState<Group>({ from: 0, to: mid, batters: "all", count: "all" });
  const [b, setB] = useState<Group>({ from: Math.min(mid + 1, last), to: last, batters: "all", count: "all" });
  const [plot, setPlot] = useState<"location" | "usage">("location");

  if (games.length === 0) return <p className="empty">No games yet.</p>;

  const groupA = pitches.filter((p) => applies(p, a));
  const groupB = pitches.filter((p) => applies(p, b));
  const sides = [
    { name: "Group A", group: a, set: setA, ps: groupA },
    { name: "Group B", group: b, set: setB, ps: groupB },
  ];

  const zoneScale = Math.max(zoneMaxShare(groupA.map((p) => p.zone)), zoneMaxShare(groupB.map((p) => p.zone)));
  const usageScale = Math.max(
    arsenalMax(groupA.map((p) => p.usage), types),
    arsenalMax(groupB.map((p) => p.usage), types),
  );

  return (
    <div className="compare">
      <div className="cmp-controls">
        {sides.map((s) => (
          <GroupControls key={s.name} name={s.name} group={s.group} games={games} onChange={s.set} />
        ))}
      </div>

      <div className="cmp-plot-toggle">
        <div className="seg" role="group" aria-label="Plot">
          <button type="button" className={plot === "location" ? "on" : ""} aria-pressed={plot === "location"} onClick={() => setPlot("location")}>
            Location
          </button>
          <button type="button" className={plot === "usage" ? "on" : ""} aria-pressed={plot === "usage"} onClick={() => setPlot("usage")}>
            Usage
          </button>
        </div>
        <span className="cmp-note">Both sides share one {plot === "location" ? "color" : "bar"} scale.</span>
      </div>

      <div className="cmp-plots">
        {sides.map((s) => (
          <section key={s.name} className="cmp-panel">
            <h3>{s.name}</h3>
            <div className="cmp-desc">{describe(s.group, games, s.ps.length)}</div>
            {s.ps.length === 0 ? (
              <p className="empty">No pitches match this group.</p>
            ) : plot === "location" ? (
              <ZoneHeatmap
                pitches={s.ps.map((p) => p.zone)}
                hand={hand}
                types={types}
                filters={false}
                maxShare={zoneScale}
              />
            ) : (
              <Arsenal pitches={s.ps.map((p) => p.usage)} order={types} scaleMax={usageScale} />
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
