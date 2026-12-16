import "server-only";
import { JWT } from "google-auth-library";
import type { Game, LoadResult, OffDay, Pitch, Player } from "./types";
import sample from "@/data/sample.json";
import samplePlayers from "@/data/sample-players.json";
import sampleOffDays from "@/data/sample-offdays.json";

const NUMERIC = new Set(["inning", "balls", "strikes", "outs", "is_in_zone", "is_executed"]);
const REQUIRED = ["date", "game_id", "opponent", "pitcher", "balls", "strikes", "pitch_type", "pitch_result", "pa_result"];

function credentials(): { email: string; key: string } | null {
  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (json) {
    let parsed: { client_email?: string; private_key?: string };
    try {
      parsed = JSON.parse(json);
    } catch {
      throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON. Paste the whole key file as the value.");
    }
    if (!parsed.client_email || !parsed.private_key) {
      throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is missing client_email or private_key.");
    }
    return { email: parsed.client_email, key: parsed.private_key };
  }
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY;
  if (email && key) return { email, key: key.replace(/\\n/g, "\n") };
  return null;
}

/** Read columns A–Z of one tab (or the first tab when `tab` is blank). */
async function readSheet(tab = process.env.GOOGLE_SHEET_TAB): Promise<string[][]> {
  const creds = credentials();
  const id = process.env.GOOGLE_SHEET_ID!;
  const client = new JWT({
    email: creds!.email,
    key: creds!.key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });
  const range = tab ? `'${tab.replace(/'/g, "''")}'!A:Z` : "A:Z"; // no tab name = first tab
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values/${encodeURIComponent(range)}`;
  try {
    const res = await client.request<{ values?: string[][] }>({ url });
    return res.data.values ?? [];
  } catch (err) {
    const status = (err as { response?: { status?: number } }).response?.status;
    if (status === 403) {
      throw new Error(
        "Google refused access (403). Share the sheet with the service account's email as a Viewer, and make sure the Google Sheets API is enabled in its Google Cloud project.",
      );
    }
    if (status === 404) throw new Error("Sheet not found (404). Check GOOGLE_SHEET_ID and GOOGLE_SHEET_TAB.");
    if (status === 400 && tab) throw new Error(`There's no tab named "${tab}" in the sheet.`);
    throw err;
  }
}

/** Rows → pitches, matching columns by header name so column order doesn't matter. */
function parse(values: string[][], warnings: string[]): Pitch[] {
  if (values.length === 0) {
    warnings.push("The sheet is empty.");
    return [];
  }
  const header = values[0].map((h) => String(h).trim().toLowerCase());
  const missing = REQUIRED.filter((c) => !header.includes(c));
  if (missing.length) warnings.push(`The sheet is missing these columns: ${missing.join(", ")}.`);

  const out: Pitch[] = [];
  let skipped = 0;
  for (let i = 1; i < values.length; i++) {
    const raw = values[i] ?? [];
    const rec: Record<string, unknown> = { row: i + 1 };
    header.forEach((col, j) => {
      const cell = raw[j] == null ? "" : String(raw[j]).trim();
      rec[col] = NUMERIC.has(col) ? (cell === "" || isNaN(Number(cell)) ? 0 : Number(cell)) : cell;
    });
    if (!rec.game_id || !rec.pitcher || !rec.pitch_result) {
      if (raw.some((c) => String(c ?? "").trim() !== "")) skipped++;
      continue;
    }
    out.push(rec as Pitch);
  }
  if (skipped) warnings.push(`${skipped} row(s) skipped because game_id, pitcher, or pitch_result was blank.`);
  return out;
}

/** Keep sheet order within a game; order games by date. Then number pitches within each PA. */
function order(pitches: Pitch[]): { pitches: Pitch[]; games: Game[] } {
  const games = new Map<string, Game>();
  for (const p of pitches) {
    if (!games.has(p.game_id)) games.set(p.game_id, { id: p.game_id, date: p.date, opponent: p.opponent, location: p.location });
  }
  const gameList = [...games.values()].sort(
    (a, b) => dateValue(a.date) - dateValue(b.date) || a.id.localeCompare(b.id, undefined, { numeric: true }),
  );
  const rank = new Map(gameList.map((g, i) => [g.id, i]));
  const sorted = [...pitches].sort((a, b) => rank.get(a.game_id)! - rank.get(b.game_id)! || a.row - b.row);

  let prev: Pitch | undefined;
  for (const p of sorted) {
    const newPA = !prev || prev.game_id !== p.game_id || (p.balls === 0 && p.strikes === 0);
    p.pa_pitch = newPA ? 1 : prev!.pa_pitch + 1;
    prev = p;
  }
  return { pitches: sorted, games: gameList };
}

function dateValue(d: string): number {
  const t = Date.parse(d);
  return isNaN(t) ? 0 : t;
}

export async function loadPitches(): Promise<LoadResult> {
  const warnings: string[] = [];
  const configured = Boolean(process.env.GOOGLE_SHEET_ID && credentials());
  const useSample = process.env.USE_SAMPLE_DATA === "true" || !configured;
  if (useSample && process.env.USE_SAMPLE_DATA !== "true") {
    warnings.push("Showing sample data. Set GOOGLE_SHEET_ID and the service account credentials to read your sheet.");
  }
  const values = useSample ? (sample.values as string[][]) : await readSheet();
  const { pitches, games } = order(parse(values, warnings));
  return { pitches, games, source: useSample ? "sample" : "sheet", warnings };
}

// ---------------------------------------------------------------------------
// Player Lookup Table: last_name, first_name, full_name, class, throwing_hand, number, season_year
// ---------------------------------------------------------------------------

export const PLAYERS_TAB = process.env.GOOGLE_PLAYERS_TAB || "Player Lookup Table";

const key = (name: string) => name.trim().toLowerCase();

/** "R", "RHP", "Right" → "R"; "L", "LHP", "Left" → "L"; anything else → null. */
function handOf(value: string): "R" | "L" | null {
  const v = value.trim().toUpperCase();
  if (v.startsWith("R")) return "R";
  if (v.startsWith("L")) return "L";
  return null;
}

/**
 * Players by name (case and extra spaces ignored). When a name appears for more than one
 * season, the row with the latest season_year wins. If the tab can't be read, the pages
 * still load without it and say why.
 */
export async function loadPlayers(): Promise<{ players: Map<string, Player>; warnings: string[] }> {
  const warnings: string[] = [];
  const players = new Map<string, Player>();
  const configured = Boolean(process.env.GOOGLE_SHEET_ID && credentials());
  let values: string[][];
  try {
    values =
      process.env.USE_SAMPLE_DATA === "true" || !configured
        ? (samplePlayers.values as string[][])
        : await readSheet(PLAYERS_TAB);
  } catch (e) {
    warnings.push(`Couldn't read the "${PLAYERS_TAB}" tab, so pitchers are treated as right-handed: ${(e as Error).message}`);
    return { players, warnings };
  }
  if (values.length === 0) return { players, warnings };

  const header = values[0].map((h) => String(h).trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  // full_name joins to the pitch data's pitcher column; an older "name" column still works.
  const nameCol = col("full_name") >= 0 ? "full_name" : "name";
  const missing = [col(nameCol) < 0 ? "full_name" : "", col("throwing_hand") < 0 ? "throwing_hand" : ""].filter(Boolean);
  if (missing.length) warnings.push(`The "${PLAYERS_TAB}" tab is missing: ${missing.join(", ")}.`);
  const cell = (row: string[], name: string) => (col(name) >= 0 ? String(row[col(name)] ?? "").trim() : "");

  for (const row of values.slice(1)) {
    const name = cell(row, nameCol);
    if (!name) continue;
    const player: Player = {
      name,
      first_name: cell(row, "first_name"),
      last_name: cell(row, "last_name"),
      class: cell(row, "class"),
      throwing_hand: cell(row, "throwing_hand"),
      hand: handOf(cell(row, "throwing_hand")),
      number: cell(row, "number"),
      season_year: cell(row, "season_year"),
    };
    const existing = players.get(key(name));
    if (!existing || Number(player.season_year) >= Number(existing.season_year)) players.set(key(name), player);
  }
  return { players, warnings };
}

export const findPlayer = (players: Map<string, Player>, name: string) => players.get(key(name));

// ---------------------------------------------------------------------------
// Off Days tab: pitcher, date, activity, notes (entered in the sheet, shown read-only)
// ---------------------------------------------------------------------------

export const OFF_DAYS_TAB = process.env.GOOGLE_OFFDAYS_TAB || "Off Days";

/** One pitcher's off days, newest first. Errors come back as a message instead of breaking the page. */
export async function loadOffDays(pitcher: string): Promise<{ rows: OffDay[]; error?: string }> {
  const configured = Boolean(process.env.GOOGLE_SHEET_ID && credentials());
  let values: string[][];
  try {
    values =
      process.env.USE_SAMPLE_DATA === "true" || !configured
        ? (sampleOffDays.values as string[][])
        : await readSheet(OFF_DAYS_TAB);
  } catch (e) {
    return { rows: [], error: `Couldn't read the "${OFF_DAYS_TAB}" tab: ${(e as Error).message}` };
  }
  if (values.length === 0) return { rows: [] };
  const header = values[0].map((h) => String(h).trim().toLowerCase());
  const missing = ["pitcher", "date", "activity", "notes"].filter((c) => !header.includes(c));
  const cell = (row: string[], name: string) => {
    const i = header.indexOf(name);
    return i >= 0 ? String(row[i] ?? "").trim() : "";
  };
  const rows = values
    .slice(1)
    .map((r, i) => ({
      row: i + 2,
      pitcher: cell(r, "pitcher"),
      date: cell(r, "date"),
      activity: cell(r, "activity"),
      notes: cell(r, "notes"),
    }))
    .filter((r) => key(r.pitcher) === key(pitcher) && (r.date || r.activity || r.notes));
  const time = (d: string) => {
    const t = Date.parse(d);
    return isNaN(t) ? -Infinity : t;
  };
  rows.sort((a, b) => time(b.date) - time(a.date) || b.row - a.row);
  return {
    rows,
    error: missing.length ? `The "${OFF_DAYS_TAB}" tab is missing: ${missing.join(", ")}.` : undefined,
  };
}
