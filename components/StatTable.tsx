"use client";

import { useState, type ReactNode } from "react";
import { DEFINITIONS, fmtRate, shade, tipTitle, type Counts, type RateKey } from "@/lib/metrics";
import Tip from "./Tip";

type Column = {
  id: string;
  label: string;
  value: (c: Counts) => number | null;
  /** Shown as a percentage, colored when it has a target. */
  rate?: boolean;
  /** Show as a plain percentage even if the rate has a benchmark. */
  noShade?: boolean;
  groupStart?: boolean;
};

const num = (id: keyof Counts, label: string, groupStart = false): Column => ({
  id,
  label,
  value: (c) => c[id] as number,
  groupStart,
});
const pct = (id: keyof Counts & RateKey, label: string, groupStart = false): Column => ({
  id,
  label,
  value: (c) => c[id] as number | null,
  rate: true,
  groupStart,
});

export const PITCH_COLUMNS: Column[] = [
  num("pitches", "Pitches", true),
  num("ooChances", "0-0 P", true),
  pct("ooWin", "0-0 Win %"),
  num("oneChances", "1-1 P", true),
  pct("oneWin", "1-1 Win %"),
  num("levChances", "All Lev. P", true),
  pct("levWin", "All Lev. Win %"),
  num("preTwoKPitches", "Pre-2K P", true),
  pct("preTwoKStrikePct", "Pre-2K Strike %"),
  num("twoKChances", "2K P", true),
  pct("twoKCSW", "2K CSW %"),
];

/** Extra pitch-level columns shown on the player page only (unshaded for now). */
export const PLAYER_PITCH_EXTRAS: Column[] = [
  { ...pct("whiffPct", "Whiff %", true), noShade: true },
  { ...pct("swStrPct", "SwStr %"), noShade: true },
  { ...pct("izWhiffPct", "IZ Whiff %"), noShade: true },
  { ...pct("chasePct", "Chase %"), noShade: true },
];

export const PA_COLUMNS: Column[] = [
  num("pa", "PA", true),
  num("k", "K", true),
  pct("kPct", "K %"),
  num("bb", "BB"),
  pct("bbPct", "BB %"),
  pct("kMinusBB", "K-BB %"),
  num("efficient", "Eff PA", true),
  pct("efficientPct", "Eff PA %"),
  pct("gbPct", "GB %", true),
  pct("ldPct", "LD %"),
  pct("fbPct", "FB %"),
  pct("puPct", "PU %"),
  pct("softPct", "Soft %", true),
  pct("mediumPct", "Med %"),
  pct("hardPct", "Hard %"),
];

export type TableRow = {
  key: string;
  label: ReactNode;
  /** Text used when sorting by the first column. */
  sortName?: string;
  /** Number used instead of the text when sorting by the first column (e.g. game order by date). */
  sortKey?: number;
  counts: Counts;
};

export type Sort = { column: string; desc: boolean };
export type Level = "pitch" | "pa";

/**
 * One stat table. With `sortable`, clicking a header sorts by that column (numbers high to low
 * first, names A to Z first); clicking again flips it. The total row always stays at the bottom.
 * Hovering a header shows how the column is worked out.
 */
export function StatTable({
  firstColumn,
  rows,
  total,
  level,
  sortable = false,
  defaultSort,
  pitchExtras = false,
}: {
  firstColumn: string;
  rows: TableRow[];
  total?: TableRow;
  level: Level;
  /** Add Whiff % and SwStr % to the pitch-level columns. */
  pitchExtras?: boolean;
  sortable?: boolean;
  defaultSort?: Sort;
}) {
  const columns = level === "pitch" ? (pitchExtras ? [...PITCH_COLUMNS, ...PLAYER_PITCH_EXTRAS] : PITCH_COLUMNS) : PA_COLUMNS;
  const [sort, setSort] = useState<Sort | undefined>(sortable ? defaultSort : undefined);

  const sorted = !sort
    ? rows
    : [...rows].sort((a, b) => {
        if (sort.column === "name") {
          const cmp =
            a.sortKey !== undefined && b.sortKey !== undefined
              ? a.sortKey - b.sortKey
              : (a.sortName ?? a.key).localeCompare(b.sortName ?? b.key, undefined, { numeric: true });
          return sort.desc ? -cmp : cmp;
        }
        const col = columns.find((c) => c.id === sort.column)!;
        const va = col.value(a.counts);
        const vb = col.value(b.counts);
        // Blank rates (no chances) always go to the bottom.
        if (va === null && vb === null) return 0;
        if (va === null) return 1;
        if (vb === null) return -1;
        return sort.desc ? vb - va : va - vb;
      });

  const clickSort = (column: string) =>
    setSort((prev) =>
      prev?.column === column ? { column, desc: !prev.desc } : { column, desc: column !== "name" },
    );

  const header = (id: string, label: string, groupStart?: boolean) => {
    const active = sort?.column === id;
    const def = DEFINITIONS[id];
    const classes = [groupStart ? "group-start" : "", sortable ? "sortable" : "", active ? "sorted" : ""]
      .filter(Boolean)
      .join(" ");
    if (!sortable) {
      return (
        <th key={id} className={classes || undefined}>
          <Tip title={tipTitle(label)} text={def}>
            <span tabIndex={def ? 0 : undefined} className={def ? "has-tip" : undefined}>
              {label}
            </span>
          </Tip>
        </th>
      );
    }
    return (
      <th key={id} className={classes} aria-sort={active ? (sort!.desc ? "descending" : "ascending") : "none"}>
        <Tip title={tipTitle(label)} text={def} className="tip-fill">
          <button type="button" onClick={() => clickSort(id)}>
            <span className={def ? "has-tip" : undefined}>{label}</span>
            <span className="arrow" aria-hidden="true">
              {active ? (sort!.desc ? "↓" : "↑") : "↕"}
            </span>
          </button>
        </Tip>
      </th>
    );
  };

  const body = (r: TableRow, isTotal = false) => (
    <tr key={r.key} className={isTotal ? "total" : undefined}>
      <td>{r.label}</td>
      {columns.map((col) => {
        const v = col.value(r.counts);
        const cls = [col.groupStart ? "group-start" : "", sort?.column === col.id ? "sorted" : ""]
          .filter(Boolean)
          .join(" ");
        const bg = col.rate && !col.noShade ? shade(col.id as RateKey, r.counts) : undefined;
        return (
          <td key={col.id} className={cls || undefined} style={bg ? { background: bg } : undefined}>
            {col.rate ? fmtRate(v) : v}
          </td>
        );
      })}
    </tr>
  );

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {header("name", firstColumn)}
            {columns.map((c) => header(c.id, c.label, c.groupStart))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => body(r))}
          {total && body(total, true)}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The same rows as two tables, switched with a Pitch Level / Plate Appearance Level toggle.
 * Each table keeps its own sort while you switch back and forth.
 */
export function LevelTables({
  title,
  left,
  firstColumn,
  rows,
  total,
  sortable = false,
  defaultSort,
  pitchExtras = false,
}: {
  title?: string;
  /** Shown on the left above the table, in place of a title. */
  left?: ReactNode;
  firstColumn: string;
  rows: TableRow[];
  total?: TableRow;
  sortable?: boolean;
  defaultSort?: Partial<Record<Level, Sort>>;
  pitchExtras?: boolean;
}) {
  const [level, setLevel] = useState<Level>("pitch");
  return (
    <>
      <div className="table-head">
        {left ?? (title ? <h2>{title}</h2> : <span />)}
        <div className="seg" role="group" aria-label="Table level">
          <button type="button" className={level === "pitch" ? "on" : ""} aria-pressed={level === "pitch"} onClick={() => setLevel("pitch")}>
            Pitch Level
          </button>
          <button type="button" className={level === "pa" ? "on" : ""} aria-pressed={level === "pa"} onClick={() => setLevel("pa")}>
            Plate Appearance Level
          </button>
        </div>
      </div>
      {(["pitch", "pa"] as const).map((l) => (
        <div key={l} hidden={l !== level}>
          <StatTable
            firstColumn={firstColumn}
            rows={rows}
            total={total}
            level={l}
            pitchExtras={pitchExtras}
            sortable={sortable}
            defaultSort={defaultSort?.[l]}
          />
        </div>
      ))}
    </>
  );
}
