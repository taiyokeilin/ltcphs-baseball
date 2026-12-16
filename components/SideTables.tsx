"use client";

import { useState } from "react";
import { LevelTables, StatTable, type Sort, type TableRow } from "./StatTable";

export type Side = "all" | "L" | "R";
const SIDES: { id: Side; label: string }[] = [
  { id: "all", label: "All" },
  { id: "L", label: "vs LHH" },
  { id: "R", label: "vs RHH" },
];

/**
 * A pitcher-page table with an All / vs LHH / vs RHH toggle above its left side.
 * The server works out the rows for each batter side; this only switches between them,
 * so each table keeps its sort while you change sides.
 *  - kind "levels": the by-game table, with the Pitch Level / Plate Appearance Level toggle on the right
 *  - kind "pitch": the pitch-type table (pitch level only)
 */
export default function SideTables({
  kind,
  firstColumn,
  rows,
  totals,
  defaultSort,
}: {
  kind: "levels" | "pitch";
  firstColumn: string;
  rows: Record<Side, TableRow[]>;
  totals: Record<Side, TableRow>;
  defaultSort: Sort;
}) {
  const [side, setSide] = useState<Side>("all");

  const toggle = (
    <div className="seg" role="group" aria-label="Batter side">
      {SIDES.map((s) => (
        <button
          key={s.id}
          type="button"
          className={side === s.id ? "on" : ""}
          aria-pressed={side === s.id}
          onClick={() => setSide(s.id)}
        >
          {s.label}
        </button>
      ))}
    </div>
  );

  const empty = rows[side].length === 0;

  if (kind === "levels") {
    return (
      <>
        <LevelTables
          left={toggle}
          firstColumn={firstColumn}
          rows={rows[side]}
          total={empty ? undefined : totals[side]}
          sortable
          defaultSort={{ pitch: defaultSort, pa: defaultSort }}
          pitchExtras
        />
        {empty && <p className="empty">No pitches against {side === "L" ? "left" : "right"}-handed hitters yet.</p>}
      </>
    );
  }

  return (
    <>
      <div className="table-head">{toggle}</div>
      {empty ? (
        <p className="empty">No pitches against {side === "L" ? "left" : "right"}-handed hitters yet.</p>
      ) : (
        <StatTable
          firstColumn={firstColumn}
          rows={rows[side]}
          total={totals[side]}
          level="pitch"
          pitchExtras
          sortable
          defaultSort={defaultSort}
        />
      )}
    </>
  );
}
