import "server-only";
import { JWT } from "google-auth-library";
import type { Game, LoadResult, Pitch } from "./types";
import sample from "@/data/sample.json";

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

async function readSheet(): Promise<string[][]> {
  const creds = credentials();
  const id = process.env.GOOGLE_SHEET_ID!;
  const client = new JWT({
    email: creds!.email,
    key: creds!.key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });
  const tab = process.env.GOOGLE_SHEET_TAB;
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
