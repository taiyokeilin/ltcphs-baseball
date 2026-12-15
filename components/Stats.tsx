import type { ReactNode } from "react";
import { RATES, fmtRate, grade, type Counts, type RateKey } from "@/lib/metrics";

// ---------------------------------------------------------------------------
// Six headline cards
// ---------------------------------------------------------------------------

const CARD_DETAIL: Record<RateKey, (c: Counts) => string> = {
  ooWin: (c) => `${c.ooWinners} of ${c.ooChances}`,
  oneWin: (c) => `${c.oneWinners} of ${c.oneChances}`,
  levWin: (c) => `${c.levWinners} of ${c.levChances}`,
  twoKCSW: (c) => `${c.twoKCS + c.twoKWhiffs} of ${c.twoKChances}`,
  kPct: (c) => `${c.k} of ${c.pa} PA`,
  efficientPct: (c) => `${c.efficient} of ${c.pa} PA`,
};

export function Cards({ counts }: { counts: Counts }) {
  return (
    <div className="cards">
      {RATES.map((r) => (
        <div className="card" key={r.key}>
          <div className="label">{r.label}</div>
          <div className={`value ${grade(r.key, counts[r.key])}`}>{fmtRate(counts[r.key])}</div>
          <div className="detail">{CARD_DETAIL[r.key](counts)}</div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

type Column = { label: string; value: (c: Counts) => number | null; rate?: RateKey; groupStart?: boolean };

const LEVERAGE_COLUMNS: Column[] = [
  { label: "0-0 Chances", value: (c) => c.ooChances, groupStart: true },
  { label: "0-0 Winners", value: (c) => c.ooWinners },
  { label: "0-0 Win%", value: (c) => c.ooWin, rate: "ooWin" },
  { label: "1-1 Chances", value: (c) => c.oneChances, groupStart: true },
  { label: "1-1 Winners", value: (c) => c.oneWinners },
  { label: "1-1 Win%", value: (c) => c.oneWin, rate: "oneWin" },
  { label: "All Lev. Chances", value: (c) => c.levChances, groupStart: true },
  { label: "All Lev. Winners", value: (c) => c.levWinners },
  { label: "All Lev. Win%", value: (c) => c.levWin, rate: "levWin" },
  { label: "2K Chances", value: (c) => c.twoKChances, groupStart: true },
  { label: "2K CS", value: (c) => c.twoKCS },
  { label: "2K Whiffs", value: (c) => c.twoKWhiffs },
  { label: "2K CSW%", value: (c) => c.twoKCSW, rate: "twoKCSW" },
];

const PA_COLUMNS: Column[] = [
  { label: "PA", value: (c) => c.pa, groupStart: true },
  { label: "K", value: (c) => c.k },
  { label: "K%", value: (c) => c.kPct, rate: "kPct" },
  { label: "Efficient PA", value: (c) => c.efficient },
  { label: "Efficient PA%", value: (c) => c.efficientPct, rate: "efficientPct" },
];

export type TableRow = { key: string; label: ReactNode; counts: Counts };

/** `paColumns` off for pitch-type splits, where PA results don't belong to one pitch type. */
export function StatTable({
  firstColumn,
  rows,
  total,
  paColumns = true,
}: {
  firstColumn: string;
  rows: TableRow[];
  total?: TableRow;
  paColumns?: boolean;
}) {
  const columns = paColumns ? [...LEVERAGE_COLUMNS, ...PA_COLUMNS] : LEVERAGE_COLUMNS;
  const body = (r: TableRow, isTotal = false) => (
    <tr key={r.key} className={isTotal ? "total" : undefined}>
      <td>{r.label}</td>
      {columns.map((col) => {
        const v = col.value(r.counts);
        const cls = [col.groupStart ? "group-start" : "", col.rate ? grade(col.rate, v) : ""].join(" ").trim();
        return (
          <td key={col.label} className={cls || undefined}>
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
            <th>{firstColumn}</th>
            {columns.map((c) => (
              <th key={c.label} className={c.groupStart ? "group-start" : undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => body(r))}
          {total && body(total, true)}
        </tbody>
      </table>
    </div>
  );
}

export function Legend() {
  return (
    <div className="legend">
      <span className="good">Green: at or above target</span>
      <span className="ok">Amber: close</span>
      <span className="bad">Red: well below</span>
      <span>
        Targets: Win% 65 (50), 2K CSW% 35 (25), K% 25 (20), Efficient PA% 60 (50)
      </span>
    </div>
  );
}

export function Definitions() {
  return (
    <footer>
      <p>
        <strong>Win%</strong>: a 0-0 or 1-1 pitch is won with any strike: called, swinging, foul, or any ball in
        play. All Lev. combines 0-0 and 1-1.
      </p>
      <p>
        <strong>2K CSW%</strong>: called strikes plus whiffs, divided by every pitch thrown with two strikes.
      </p>
      <p>
        <strong>Efficient PA</strong>: a strikeout on the 3rd or 4th pitch, or an out on a ball in play within 3
        pitches on soft or medium contact, or on a hard ground ball or hard popup.
      </p>
    </footer>
  );
}

export function Notices({ warnings, error }: { warnings: string[]; error?: string }) {
  if (!error && warnings.length === 0) return null;
  return (
    <div className={`notice${error ? " error" : ""}`}>
      {error && <p>Couldn&apos;t read the Google Sheet: {error}</p>}
      {warnings.map((w) => (
        <p key={w}>{w}</p>
      ))}
    </div>
  );
}

export function formatDate(d: string): string {
  const m = d.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[2].padStart(2, "0")}/${m[3].padStart(2, "0")}/${m[1].slice(2)}`;
  return d;
}
