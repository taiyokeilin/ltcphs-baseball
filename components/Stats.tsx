import { DEFINITIONS, TILES, fmtRate, grade, type Counts } from "@/lib/metrics";
import Tip from "./Tip";

// ---------------------------------------------------------------------------
// Headline tiles: whole percentages; hover for the definition
// ---------------------------------------------------------------------------

export function Cards({ counts }: { counts: Counts }) {
  return (
    <div className="cards">
      {TILES.map((t) => (
        <Tip key={t.key} title={t.label} text={DEFINITIONS[t.key]} className="card">
          <div className="label">{t.label}</div>
          <div className={`value ${grade(t.key, counts[t.key])}`}>{fmtRate(counts[t.key], 0)}</div>
          <div className="detail">{t.detail(counts)}</div>
        </Tip>
      ))}
    </div>
  );
}

export { StatTable, LevelTables, type TableRow } from "./StatTable";

export function Legend() {
  return (
    <div className="legend">
      <span className="good">Green: at or above target</span>
      <span className="ok">Amber: close</span>
      <span className="bad">Red: well below</span>
      <span>Hover over a tile or column header to see how it&apos;s calculated.</span>
    </div>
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
