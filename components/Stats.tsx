import { RATES, fmtRate, grade, type Counts, type RateKey } from "@/lib/metrics";

// ---------------------------------------------------------------------------
// Six headline cards
// ---------------------------------------------------------------------------

const CARD_DETAIL: Record<RateKey, (c: Counts) => string> = {
  ooWin: (c) => `${c.ooWinners} of ${c.ooChances}`,
  oneWin: (c) => `${c.oneWinners} of ${c.oneChances}`,
  levWin: (c) => `${c.levWinners} of ${c.levChances}`,
  strikePct: (c) => `${c.strikes} of ${c.pitches} pitches`,
  twoKCSW: (c) => `${c.twoKCS + c.twoKWhiffs} of ${c.twoKChances}`,
  kPct: (c) => `${c.k} of ${c.pa} PA`,
  bbPct: (c) => `${c.bb} of ${c.pa} PA`,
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

export { StatTable, type TableRow } from "./StatTable";

export function Legend() {
  return (
    <div className="legend">
      <span className="good">Green: at or above target</span>
      <span className="ok">Amber: close</span>
      <span className="bad">Red: well below</span>
      <span>
        Targets: Win% 65 (50), 2K CSW% 35 (25), K% 25 (20), Efficient PA% 60 (50). Strike % and BB % have no
        targets yet.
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
        <strong>Strike %</strong>: called strikes, swinging strikes, fouls and balls in play, divided by all pitches.{" "}
        <strong>BB %</strong>: walks divided by plate appearances (hit-by-pitches aren&apos;t walks).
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
