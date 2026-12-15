import type { Pitch } from "./types";

// ---------------------------------------------------------------------------
// Definitions
// ---------------------------------------------------------------------------

/** A 0-0 or 1-1 pitch is "won" with any strike: called, swinging, foul, or any ball in play. */
const WINNING_RESULTS = new Set(["called_strike", "swinging_strike", "foul", "in_play"]);

/** Strike % counts called strikes, swinging strikes, fouls and balls in play. */
const STRIKE_RESULTS = WINNING_RESULTS;

/** Plate appearance results that are outs on a ball in play. */
const BIP_OUTS = new Set(["out", "fielders_choice", "double_play", "triple_play", "sacrifice_bunt", "sacrifice_fly"]);

export const isWin = (p: Pitch) => WINNING_RESULTS.has(p.pitch_result);

/**
 * Efficient PA:
 *  - a strikeout on the 3rd or 4th pitch of the PA, or
 *  - an out on a ball in play within the first 3 pitches, on soft or medium contact,
 *    or on a hard ground ball or hard popup.
 * Checked on the pitch that ends the PA.
 */
export function isEfficientPA(p: Pitch): boolean {
  if (!p.pa_result) return false;
  if (p.pa_result === "strikeout") return p.pa_pitch <= 4;
  if (p.pitch_result !== "in_play" || !BIP_OUTS.has(p.pa_result) || p.pa_pitch > 3) return false;
  if (p.contact_quality === "soft" || p.contact_quality === "medium") return true;
  return p.contact_quality === "hard" && (p.bbe_type === "ground_ball" || p.bbe_type === "popup");
}

// ---------------------------------------------------------------------------
// Counting
// ---------------------------------------------------------------------------

export type Counts = {
  pitches: number;
  ooChances: number;
  ooWinners: number;
  ooWin: number | null;
  oneChances: number;
  oneWinners: number;
  oneWin: number | null;
  levChances: number;
  levWinners: number;
  levWin: number | null;
  twoKChances: number;
  twoKCS: number;
  twoKWhiffs: number;
  twoKCSW: number | null;
  pa: number;
  k: number;
  kPct: number | null;
  efficient: number;
  efficientPct: number | null;
  strikes: number;
  strikePct: number | null;
  bb: number;
  bbPct: number | null;
};

const rate = (n: number, d: number) => (d > 0 ? (n / d) * 100 : null);

export function count(pitches: Pitch[]): Counts {
  let ooChances = 0, ooWinners = 0, oneChances = 0, oneWinners = 0;
  let twoKChances = 0, twoKCS = 0, twoKWhiffs = 0, pa = 0, k = 0, efficient = 0, strikes = 0, bb = 0;
  for (const p of pitches) {
    if (STRIKE_RESULTS.has(p.pitch_result)) strikes++;
    if (p.balls === 0 && p.strikes === 0) {
      ooChances++;
      if (isWin(p)) ooWinners++;
    } else if (p.balls === 1 && p.strikes === 1) {
      oneChances++;
      if (isWin(p)) oneWinners++;
    }
    if (p.strikes === 2) {
      twoKChances++;
      if (p.pitch_result === "called_strike") twoKCS++;
      if (p.pitch_result === "swinging_strike") twoKWhiffs++;
    }
    if (p.pa_result) {
      pa++;
      if (p.pa_result === "strikeout") k++;
      if (p.pa_result === "walk") bb++;
      if (isEfficientPA(p)) efficient++;
    }
  }
  const levChances = ooChances + oneChances;
  const levWinners = ooWinners + oneWinners;
  return {
    pitches: pitches.length,
    ooChances,
    ooWinners,
    ooWin: rate(ooWinners, ooChances),
    oneChances,
    oneWinners,
    oneWin: rate(oneWinners, oneChances),
    levChances,
    levWinners,
    levWin: rate(levWinners, levChances),
    twoKChances,
    twoKCS,
    twoKWhiffs,
    twoKCSW: rate(twoKCS + twoKWhiffs, twoKChances),
    pa,
    k,
    kPct: rate(k, pa),
    efficient,
    efficientPct: rate(efficient, pa),
    strikes,
    strikePct: rate(strikes, pitches.length),
    bb,
    bbPct: rate(bb, pa),
  };
}

// ---------------------------------------------------------------------------
// Thresholds (green at or above the first number, yellow at or above the second, else red)
// ---------------------------------------------------------------------------

export type RateKey = "ooWin" | "oneWin" | "levWin" | "strikePct" | "twoKCSW" | "kPct" | "bbPct" | "efficientPct";

/** Headline rates in card order. Green at or above `green`, amber at or above `yellow`, else red.
 *  Rates without targets are shown uncolored. */
export const RATES: { key: RateKey; label: string; green?: number; yellow?: number }[] = [
  { key: "ooWin", label: "0-0 Win%", green: 65, yellow: 50 },
  { key: "oneWin", label: "1-1 Win%", green: 65, yellow: 50 },
  { key: "levWin", label: "All Lev. Win%", green: 65, yellow: 50 },
  { key: "strikePct", label: "Strike %" },
  { key: "twoKCSW", label: "2K CSW%", green: 35, yellow: 25 },
  { key: "kPct", label: "K%", green: 25, yellow: 20 },
  { key: "bbPct", label: "BB %" },
  { key: "efficientPct", label: "Efficient PA%", green: 60, yellow: 50 },
];

export function grade(key: RateKey, value: number | null): "good" | "ok" | "bad" | "" {
  const t = RATES.find((r) => r.key === key);
  if (value === null || !t || t.green === undefined || t.yellow === undefined) return "";
  return value >= t.green ? "good" : value >= t.yellow ? "ok" : "bad";
}

export const fmtRate = (v: number | null) => (v === null ? "—" : `${v.toFixed(1)}%`);

// ---------------------------------------------------------------------------
// Grouping
// ---------------------------------------------------------------------------

export function groupBy<T>(items: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of items) {
    const k = key(x);
    const list = m.get(k);
    if (list) list.push(x);
    else m.set(k, [x]);
  }
  return m;
}

export const PITCH_TYPE_ORDER = ["FF", "SI", "CT", "SL", "CB", "CH"];
export const PITCH_NAMES: Record<string, string> = {
  FF: "Four-seam",
  SI: "Sinker",
  CT: "Cutter",
  SL: "Slider",
  CB: "Curveball",
  CH: "Changeup",
};

export function pitchTypesIn(pitches: Pitch[]): string[] {
  const present = new Set(pitches.map((p) => p.pitch_type).filter(Boolean));
  return [
    ...PITCH_TYPE_ORDER.filter((t) => present.has(t)),
    ...[...present].filter((t) => !PITCH_TYPE_ORDER.includes(t)).sort(),
  ];
}

export const slug = (name: string) => encodeURIComponent(name);
