"use client";

import { useState, type ReactNode } from "react";
import { fmtRate, grade, type Counts, type RateKey } from "@/lib/metrics";

type Column = {
  id: string;
  label: string;
  value: (c: Counts) => number | null;
  rate?: RateKey;
  groupStart?: boolean;
};

const LEVERAGE_COLUMNS: Column[] = [
  { id: "ooChances", label: "0-0 Chances", value: (c) => c.ooChances, groupStart: true },
  { id: "ooWinners", label: "0-0 Winners", value: (c) => c.ooWinners },
  { id: "ooWin", label: "0-0 Win%", value: (c) => c.ooWin, rate: "ooWin" },
  { id: "oneChances", label: "1-1 Chances", value: (c) => c.oneChances, groupStart: true },
  { id: "oneWinners", label: "1-1 Winners", value: (c) => c.oneWinners },
  { id: "oneWin", label: "1-1 Win%", value: (c) => c.oneWin, rate: "oneWin" },
  { id: "levChances", label: "All Lev. Chances", value: (c) => c.levChances, groupStart: true },
  { id: "levWinners", label: "All Lev. Winners", value: (c) => c.levWinners },
  { id: "levWin", label: "All Lev. Win%", value: (c) => c.levWin, rate: "levWin" },
  { id: "twoKChances", label: "2K Chances", value: (c) => c.twoKChances, groupStart: true },
  { id: "twoKCS", label: "2K CS", value: (c) => c.twoKCS },
  { id: "twoKWhiffs", label: "2K Whiffs", value: (c) => c.twoKWhiffs },
  { id: "twoKCSW", label: "2K CSW%", value: (c) => c.twoKCSW, rate: "twoKCSW" },
];

const PA_COLUMNS: Column[] = [
  { id: "pa", label: "PA", value: (c) => c.pa, groupStart: true },
  { id: "k", label: "K", value: (c) => c.k },
  { id: "kPct", label: "K%", value: (c) => c.kPct, rate: "kPct" },
  { id: "efficient", label: "Efficient PA", value: (c) => c.efficient },
  { id: "efficientPct", label: "Efficient PA%", value: (c) => c.efficientPct, rate: "efficientPct" },
];

export type TableRow = {
  key: string;
  label: ReactNode;
  /** Text used when sorting by the first column. */
  sortName?: string;
  counts: Counts;
};

type Sort = { column: string; desc: boolean };

/**
 * Stat table. With `sortable`, clicking a header sorts by that column (numbers high to low first,
 * names A to Z first); clicking again flips it. The total row always stays at the bottom.
 * `paColumns` off for pitch-type splits, where PA results don't belong to one pitch type.
 */
export function StatTable({
  firstColumn,
  rows,
  total,
  paColumns = true,
  sortable = false,
  defaultSort,
}: {
  firstColumn: string;
  rows: TableRow[];
  total?: TableRow;
  paColumns?: boolean;
  sortable?: boolean;
  defaultSort?: Sort;
}) {
  const columns = paColumns ? [...LEVERAGE_COLUMNS, ...PA_COLUMNS] : LEVERAGE_COLUMNS;
  const [sort, setSort] = useState<Sort | undefined>(sortable ? defaultSort : undefined);

  const sorted = !sort
    ? rows
    : [...rows].sort((a, b) => {
        if (sort.column === "name") {
          const cmp = (a.sortName ?? a.key).localeCompare(b.sortName ?? b.key, undefined, { numeric: true });
          return sort.desc ? -cmp : cmp;
        }
        const col = columns.find((c) => c.id === sort.column)!;
        const va = col.value(a.counts);
        const vb = col.value(b.counts);
        // Pitchers with no chances (blank rate) always go to the bottom.
        if (va === null && vb === null) return 0;
        if (va === null) return 1;
        if (vb === null) return -1;
        return sort.desc ? vb - va : va - vb;
      });

  const clickSort = (column: string) =>
    setSort((prev) =>
      prev?.column === column ? { column, desc: !prev.desc } : { column, desc: column !== "name" },
    );

  const header = (id: string, label: string, className?: string) => {
    const active = sort?.column === id;
    if (!sortable) {
      return (
        <th key={id} className={className}>
          {label}
        </th>
      );
    }
    return (
      <th
        key={id}
        className={[className, "sortable", active ? "sorted" : ""].filter(Boolean).join(" ")}
        aria-sort={active ? (sort!.desc ? "descending" : "ascending") : "none"}
      >
        <button type="button" onClick={() => clickSort(id)}>
          {label}
          <span className="arrow" aria-hidden="true">
            {active ? (sort!.desc ? "↓" : "↑") : "↕"}
          </span>
        </button>
      </th>
    );
  };

  const body = (r: TableRow, isTotal = false) => (
    <tr key={r.key} className={isTotal ? "total" : undefined}>
      <td>{r.label}</td>
      {columns.map((col) => {
        const v = col.value(r.counts);
        const cls = [
          col.groupStart ? "group-start" : "",
          col.rate ? grade(col.rate, v) : "",
          sort?.column === col.id ? "sorted" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <td key={col.id} className={cls || undefined}>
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
            {columns.map((c) => header(c.id, c.label, c.groupStart ? "group-start" : undefined))}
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
