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
  // count-specific (credited pitch by pitch)
  ooChances: number;
  ooWinners: number;
  ooWin: number | null;
  oneChances: number;
  oneWinners: number;
  oneWin: number | null;
  levChances: number;
  levWinners: number;
  levWin: number | null;
  strikes: number;
  strikePct: number | null;
  preTwoKPitches: number;
  preTwoKStrikes: number;
  preTwoKStrikePct: number | null;
  twoKChances: number;
  twoKCS: number;
  twoKWhiffs: number;
  twoKCSW: number | null;
  swStr: number;
  swStrPct: number | null;
  // plate appearance level (credited to the pitcher who threw the last pitch)
  pa: number;
  k: number;
  kPct: number | null;
  bb: number;
  bbPct: number | null;
  kMinusBB: number | null;
  efficient: number;
  efficientPct: number | null;
  bip: number;
  gb: number;
  ld: number;
  fb: number;
  pu: number;
  gbPct: number | null;
  ldPct: number | null;
  fbPct: number | null;
  puPct: number | null;
  soft: number;
  medium: number;
  hard: number;
  softPct: number | null;
  mediumPct: number | null;
  hardPct: number | null;
};

const rate = (n: number, d: number) => (d > 0 ? (n / d) * 100 : null);

export function count(pitches: Pitch[]): Counts {
  let ooChances = 0, ooWinners = 0, oneChances = 0, oneWinners = 0, strikes = 0;
  let preTwoKPitches = 0, preTwoKStrikes = 0, twoKChances = 0, twoKCS = 0, twoKWhiffs = 0, swStr = 0;
  let pa = 0, k = 0, bb = 0, efficient = 0;
  let bip = 0, gb = 0, ld = 0, fb = 0, pu = 0, soft = 0, medium = 0, hard = 0;

  for (const p of pitches) {
    const strike = STRIKE_RESULTS.has(p.pitch_result);
    if (strike) strikes++;
    if (p.pitch_result === "swinging_strike") swStr++;
    if (p.balls === 0 && p.strikes === 0) {
      ooChances++;
      if (isWin(p)) ooWinners++;
    } else if (p.balls === 1 && p.strikes === 1) {
      oneChances++;
      if (isWin(p)) oneWinners++;
    }
    if (p.strikes < 2) {
      preTwoKPitches++;
      if (strike) preTwoKStrikes++;
    } else {
      twoKChances++;
      if (p.pitch_result === "called_strike") twoKCS++;
      if (p.pitch_result === "swinging_strike") twoKWhiffs++;
    }
    if (p.pa_result) {
      pa++;
      if (p.pa_result === "strikeout") k++;
      if (p.pa_result === "walk") bb++;
      if (isEfficientPA(p)) efficient++;
      if (p.pitch_result === "in_play") {
        bip++;
        if (p.bbe_type === "ground_ball") gb++;
        else if (p.bbe_type === "line_drive") ld++;
        else if (p.bbe_type === "fly_ball") fb++;
        else if (p.bbe_type === "popup") pu++;
        if (p.contact_quality === "soft") soft++;
        else if (p.contact_quality === "medium") medium++;
        else if (p.contact_quality === "hard") hard++;
      }
    }
  }
  const levChances = ooChances + oneChances;
  const levWinners = ooWinners + oneWinners;
  const kPct = rate(k, pa);
  const bbPct = rate(bb, pa);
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
    strikes,
    strikePct: rate(strikes, pitches.length),
    preTwoKPitches,
    preTwoKStrikes,
    preTwoKStrikePct: rate(preTwoKStrikes, preTwoKPitches),
    twoKChances,
    twoKCS,
    twoKWhiffs,
    twoKCSW: rate(twoKCS + twoKWhiffs, twoKChances),
    swStr,
    swStrPct: rate(swStr, pitches.length),
    pa,
    k,
    kPct,
    bb,
    bbPct,
    kMinusBB: kPct === null || bbPct === null ? null : kPct - bbPct,
    efficient,
    efficientPct: rate(efficient, pa),
    bip,
    gb,
    ld,
    fb,
    pu,
    gbPct: rate(gb, bip),
    ldPct: rate(ld, bip),
    fbPct: rate(fb, bip),
    puPct: rate(pu, bip),
    soft,
    medium,
    hard,
    softPct: rate(soft, bip),
    mediumPct: rate(medium, bip),
    hardPct: rate(hard, bip),
  };
}

// ---------------------------------------------------------------------------
// Targets: green at or above `green`, amber at or above `yellow`, else red.
// Rates not listed here are shown uncolored.
// ---------------------------------------------------------------------------

export type RateKey =
  | "ooWin" | "oneWin" | "levWin" | "strikePct" | "preTwoKStrikePct" | "twoKCSW" | "swStrPct"
  | "kPct" | "bbPct" | "kMinusBB" | "efficientPct"
  | "gbPct" | "ldPct" | "fbPct" | "puPct" | "softPct" | "mediumPct" | "hardPct";

export const TARGETS: Partial<Record<RateKey, { green: number; yellow: number }>> = {
  ooWin: { green: 65, yellow: 50 },
  oneWin: { green: 65, yellow: 50 },
  levWin: { green: 65, yellow: 50 },
  twoKCSW: { green: 35, yellow: 25 },
  kPct: { green: 25, yellow: 20 },
  efficientPct: { green: 60, yellow: 50 },
};

export function grade(key: RateKey, value: number | null): "good" | "ok" | "bad" | "" {
  const t = TARGETS[key];
  if (value === null || !t) return "";
  return value >= t.green ? "good" : value >= t.yellow ? "ok" : "bad";
}

/** The tiles across the top, in order. */
export const TILES: { key: RateKey; label: string; detail: (c: Counts) => string }[] = [
  { key: "ooWin", label: "0-0 Win%", detail: (c) => `${c.ooWinners} of ${c.ooChances}` },
  { key: "oneWin", label: "1-1 Win%", detail: (c) => `${c.oneWinners} of ${c.oneChances}` },
  { key: "levWin", label: "All Lev. Win%", detail: (c) => `${c.levWinners} of ${c.levChances}` },
  { key: "strikePct", label: "Strike %", detail: (c) => `${c.strikes} of ${c.pitches}` },
  { key: "preTwoKStrikePct", label: "Pre-2K Strike %", detail: (c) => `${c.preTwoKStrikes} of ${c.preTwoKPitches}` },
  { key: "twoKCSW", label: "2K CSW%", detail: (c) => `${c.twoKCS + c.twoKWhiffs} of ${c.twoKChances}` },
  { key: "swStrPct", label: "SwStr%", detail: (c) => `${c.swStr} of ${c.pitches}` },
  { key: "kPct", label: "K%", detail: (c) => `${c.k} of ${c.pa} PA` },
  { key: "bbPct", label: "BB %", detail: (c) => `${c.bb} of ${c.pa} PA` },
  { key: "efficientPct", label: "Efficient PA%", detail: (c) => `${c.efficient} of ${c.pa} PA` },
];

// ---------------------------------------------------------------------------
// Definitions, shown when hovering a tile or a column header
// ---------------------------------------------------------------------------

const STRIKE = "called strike, swinging strike, foul or ball in play";
const target = (key: RateKey) => {
  const t = TARGETS[key];
  return t ? ` Target: ${t.green}%+ green, ${t.yellow}%+ amber.` : "";
};

export const DEFINITIONS: Record<string, string> = {
  pitches: "Pitches thrown.",
  ooChances: "Pitches thrown in a 0-0 count.",
  ooWin: `0-0 pitches that were a ${STRIKE} ÷ 0-0 P.` + target("ooWin"),
  oneChances: "Pitches thrown in a 1-1 count.",
  oneWin: `1-1 pitches that were a ${STRIKE} ÷ 1-1 P.` + target("oneWin"),
  levChances: "0-0 P + 1-1 P.",
  levWin: "0-0 and 1-1 pitches that were a strike ÷ All Lev. P." + target("levWin"),
  strikePct: `Strikes ÷ pitches. A strike is a ${STRIKE}.`,
  preTwoKPitches: "Pitches thrown with 0 or 1 strike.",
  preTwoKStrikePct: `Strikes ÷ Pre-2K P. A strike is a ${STRIKE}.`,
  twoKChances: "Pitches thrown with two strikes.",
  twoKCSW: "(Called strikes + swinging strikes thrown with two strikes) ÷ 2K P." + target("twoKCSW"),
  swStrPct: "Swinging strikes ÷ pitches.",
  pa: "Plate appearances. A PA belongs to the pitcher who threw its last pitch.",
  k: "Strikeouts.",
  kPct: "K ÷ PA." + target("kPct"),
  bb: "Walks. Hit-by-pitches are not walks.",
  bbPct: "BB ÷ PA.",
  kMinusBB: "K% − BB%.",
  efficient:
    "PAs ending in a strikeout on the 3rd or 4th pitch, or an out on a ball in play within the first 3 pitches on soft or medium contact, or on a hard ground ball or hard popup.",
  efficientPct: "Eff PA ÷ PA." + target("efficientPct"),
  gbPct: "Ground balls ÷ balls in play.",
  ldPct: "Line drives ÷ balls in play.",
  fbPct: "Fly balls ÷ balls in play.",
  puPct: "Popups ÷ balls in play.",
  softPct: "Soft contact ÷ balls in play.",
  mediumPct: "Medium contact ÷ balls in play.",
  hardPct: "Hard contact ÷ balls in play.",
};

export const fmtRate = (v: number | null, digits = 1) => (v === null ? "—" : `${v.toFixed(digits)}%`);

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
