import type { Pitch } from "./types";

// ---------------------------------------------------------------------------
// Definitions
// ---------------------------------------------------------------------------

/** A 0-0 or 1-1 pitch is "won" with any strike: called, swinging, foul, or any ball in play. */
const WINNING_RESULTS = new Set(["called_strike", "swinging_strike", "foul", "in_play"]);

/** Strike % counts called strikes, swinging strikes, fouls, and balls in play. */
const STRIKE_RESULTS = WINNING_RESULTS;

/** Plate appearance results that are outs on a ball in play. */
const BIP_OUTS = new Set(["out", "fielders_choice", "double_play", "triple_play", "sacrifice_bunt", "sacrifice_fly"]);

export const isWin = (p: Pitch) => WINNING_RESULTS.has(p.pitch_result);

/**
 * Efficient PA:
 *  - a strikeout on the 3rd, 4th, or 5th pitch of the PA, or
 *  - an out on a ball in play within the first 3 pitches, on soft or medium contact,
 *    or on a hard ground ball or hard popup.
 * Checked on the pitch that ends the PA.
 */
export function isEfficientPA(p: Pitch): boolean {
  if (!p.pa_result) return false;
  if (p.pa_result === "strikeout") return p.pa_pitch <= 5;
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
  swings: number;
  whiffPct: number | null;
  izSwings: number;
  izWhiffs: number;
  izWhiffPct: number | null; // in-zone swinging strikes ÷ in-zone swings
  ozPitches: number;
  ozSwings: number;
  chasePct: number | null; // out-of-zone swings ÷ out-of-zone pitches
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
  let preTwoKPitches = 0, preTwoKStrikes = 0, twoKChances = 0, twoKCS = 0, twoKWhiffs = 0, swStr = 0, swings = 0;
  let izSwings = 0, izWhiffs = 0, ozPitches = 0, ozSwings = 0;
  let pa = 0, k = 0, bb = 0, efficient = 0;
  let bip = 0, gb = 0, ld = 0, fb = 0, pu = 0, soft = 0, medium = 0, hard = 0;

  for (const p of pitches) {
    const strike = STRIKE_RESULTS.has(p.pitch_result);
    if (strike) strikes++;
    if (p.pitch_result === "swinging_strike") swStr++;
    const swing = p.pitch_result === "swinging_strike" || p.pitch_result === "foul" || p.pitch_result === "in_play";
    if (swing) swings++;
    if (p.is_in_zone === 1) {
      if (swing) izSwings++;
      if (p.pitch_result === "swinging_strike") izWhiffs++;
    } else if (p.is_in_zone === 0) {
      ozPitches++;
      if (swing) ozSwings++;
    }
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
    swings,
    whiffPct: rate(swStr, swings),
    izSwings,
    izWhiffs,
    izWhiffPct: rate(izWhiffs, izSwings),
    ozPitches,
    ozSwings,
    chasePct: rate(ozSwings, ozPitches),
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
// Benchmarks and shading
//
// Each benchmarked rate has three marks: too low (or too high, for BB %), target met, and very good.
// The cell is white at the target, shades toward pale green as it nears "very good" and toward
// pale yellow as it nears "too low", and stays at full shade past either mark.
// ---------------------------------------------------------------------------

export type RateKey =
  | "ooWin" | "oneWin" | "levWin" | "strikePct" | "preTwoKStrikePct" | "twoKCSW" | "swStrPct" | "whiffPct" | "izWhiffPct" | "chasePct"
  | "kPct" | "bbPct" | "kMinusBB" | "efficientPct"
  | "gbPct" | "ldPct" | "fbPct" | "puPct" | "softPct" | "mediumPct" | "hardPct";

/** `bad` and `good` sit on either side of `target`; for BB % good is below target. */
export type Benchmark = { bad: number; target: number; good: number };

const STRIKE_MARKS: Benchmark = { bad: 55, target: 62, good: 69 };

export const BENCHMARKS: Partial<Record<RateKey, Benchmark>> = {
  ooWin: STRIKE_MARKS,
  oneWin: STRIKE_MARKS,
  levWin: STRIKE_MARKS,
  strikePct: STRIKE_MARKS,
  preTwoKStrikePct: STRIKE_MARKS,
  twoKCSW: { bad: 15, target: 25, good: 35 },
  swStrPct: { bad: 6, target: 11, good: 16 },
  kPct: { bad: 14, target: 22, good: 30 },
  bbPct: { bad: 15, target: 10, good: 5 },
  kMinusBB: { bad: 0, target: 12, good: 25 }, // K % marks minus BB % marks
  efficientPct: { bad: 30, target: 50, good: 70 },
};

/** Smallest denominator for full-strength shading; smaller samples are shaded at half strength. */
export const MIN_PITCHES = 10;
export const MIN_PA = 5;

/** The denominator behind each benchmarked rate, to judge sample size. */
const DENOMINATOR: Partial<Record<RateKey, (c: Counts) => { n: number; min: number }>> = {
  ooWin: (c) => ({ n: c.ooChances, min: MIN_PITCHES }),
  oneWin: (c) => ({ n: c.oneChances, min: MIN_PITCHES }),
  levWin: (c) => ({ n: c.levChances, min: MIN_PITCHES }),
  strikePct: (c) => ({ n: c.pitches, min: MIN_PITCHES }),
  preTwoKStrikePct: (c) => ({ n: c.preTwoKPitches, min: MIN_PITCHES }),
  twoKCSW: (c) => ({ n: c.twoKChances, min: MIN_PITCHES }),
  swStrPct: (c) => ({ n: c.pitches, min: MIN_PITCHES }),
  kPct: (c) => ({ n: c.pa, min: MIN_PA }),
  bbPct: (c) => ({ n: c.pa, min: MIN_PA }),
  kMinusBB: (c) => ({ n: c.pa, min: MIN_PA }),
  efficientPct: (c) => ({ n: c.pa, min: MIN_PA }),
};

/** -1 (at or past too low) … 0 (target) … +1 (at or past very good). Null when not benchmarked. */
/** Whether a rate meets its target (at or below it for BB %). Null when it has no target or no value. */
export function meetsGoal(key: RateKey, value: number | null): boolean | null {
  const b = BENCHMARKS[key];
  if (!b || value === null) return null;
  return b.good < b.target ? value <= b.target : value >= b.target;
}

export function score(key: RateKey, value: number | null): number | null {
  const b = BENCHMARKS[key];
  if (!b || value === null) return null;
  const towardGood = (value - b.target) / (b.good - b.target);
  if (towardGood >= 0) return Math.min(1, towardGood);
  const towardBad = (value - b.target) / (b.bad - b.target);
  return -Math.min(1, towardBad);
}

const WHITE = [255, 255, 255];
const GREEN = [190, 224, 192]; // pale green at "very good"
const YELLOW = [250, 224, 168]; // pale yellow at "too low"

/** Background color for a rate, or undefined when it has no benchmark. Half strength for small samples. */
export function shade(key: RateKey, counts: Counts): string | undefined {
  const t = score(key, counts[key] as number | null);
  if (t === null) return undefined;
  const d = DENOMINATOR[key]?.(counts);
  const strength = Math.abs(t) * (d && d.n < d.min ? 0.5 : 1);
  const end = t >= 0 ? GREEN : YELLOW;
  const mix = WHITE.map((w, i) => Math.round(w + (end[i] - w) * strength));
  return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`;
}

/** The tiles across the top, in order. */
export const TILES: { key: RateKey; label: string; detail: (c: Counts) => string }[] = [
  { key: "ooWin", label: "0-0 Win %", detail: (c) => `${c.ooWinners} of ${c.ooChances}` },
  { key: "oneWin", label: "1-1 Win %", detail: (c) => `${c.oneWinners} of ${c.oneChances}` },
  { key: "levWin", label: "All Lev. Win %", detail: (c) => `${c.levWinners} of ${c.levChances}` },
  { key: "strikePct", label: "Strike %", detail: (c) => `${c.strikes} of ${c.pitches}` },
  { key: "preTwoKStrikePct", label: "Pre-2K Strike %", detail: (c) => `${c.preTwoKStrikes} of ${c.preTwoKPitches}` },
  { key: "twoKCSW", label: "2K CSW %", detail: (c) => `${c.twoKCS + c.twoKWhiffs} of ${c.twoKChances}` },
  { key: "swStrPct", label: "SwStr %", detail: (c) => `${c.swStr} of ${c.pitches}` },
  { key: "kPct", label: "K %", detail: (c) => `${c.k} of ${c.pa} PA` },
  { key: "bbPct", label: "BB %", detail: (c) => `${c.bb} of ${c.pa} PA` },
  { key: "efficientPct", label: "Efficient PA %", detail: (c) => `${c.efficient} of ${c.pa} PA` },
];

// ---------------------------------------------------------------------------
// Definitions, shown when hovering a tile or a column header
// ---------------------------------------------------------------------------

const STRIKE = "called strike, swinging strike, foul, or ball in play";
const target = (key: RateKey) => {
  const b = BENCHMARKS[key];
  if (!b) return "";
  const lowIsGood = b.good < b.target;
  return `\nTarget: ${lowIsGood ? "<=" : ">="}${b.target}%.`;
};

export const DEFINITIONS: Record<string, string> = {
  pitches: "Pitches thrown.",
  ooChances: "Pitches thrown in a 0-0 count.",
  ooWin: `0-0 pitches that were a ${STRIKE} ÷ 0-0 pitches.` + target("ooWin"),
  oneChances: "Pitches thrown in a 1-1 count.",
  oneWin: `1-1 pitches that were a ${STRIKE} ÷ 1-1 pitches.` + target("oneWin"),
  levChances: "0-0 pitches + 1-1 pitches.",
  levWin: "0-0 and 1-1 pitches that were a strike ÷ All Leverage pitches." + target("levWin"),
  strikePct: "Strikes ÷ pitches." + target("strikePct"),
  preTwoKPitches: "Pitches thrown with 0 or 1 strike.",
  preTwoKStrikePct: "Strikes ÷ Pre-2K pitches." + target("preTwoKStrikePct"),
  twoKChances: "Pitches thrown with two strikes.",
  twoKCSW: "(Called strikes + swinging strikes thrown with two strikes) ÷ 2K pitches." + target("twoKCSW"),
  swStrPct: "Swinging strikes ÷ pitches." + target("swStrPct"),
  whiffPct: "Swinging strikes ÷ swings (swinging strikes + fouls + balls in play).",
  izWhiffPct: "In-zone swinging strikes ÷ in-zone swings (swinging strikes + fouls + balls in play).",
  chasePct: "Swings on pitches outside the zone ÷ pitches outside the zone.",
  pa: "Plate appearances. A PA belongs to the pitcher who threw its last pitch.",
  k: "Strikeouts.",
  kPct: "K ÷ PA." + target("kPct"),
  bb: "Walks. Hit-by-pitches are not walks.",
  bbPct: "BB ÷ PA." + target("bbPct"),
  kMinusBB: "K % − BB %." + target("kMinusBB"),
  efficient:
    "PAs ending in a strikeout on the 3rd, 4th, or 5th pitch, or an out on a ball in play within the first 3 pitches on soft or medium contact, or on a hard ground ball or hard popup.",
  efficientPct:
    "Efficient PAs ÷ PA. An efficient PA ends in a strikeout on the 3rd, 4th, or 5th pitch, or an out on a ball in play within the first 3 pitches on soft or medium contact, or on a hard ground ball or hard popup." +
    target("efficientPct"),
  gbPct: "Ground balls ÷ balls in play.",
  ldPct: "Line drives ÷ balls in play.",
  fbPct: "Fly balls ÷ balls in play.",
  puPct: "Popups ÷ balls in play.",
  softPct: "Soft contact ÷ balls in play.",
  mediumPct: "Medium contact ÷ balls in play.",
  hardPct: "Hard contact ÷ balls in play.",
};

/** Hover titles spell out the short column names: "All Lev. P" → "All Leverage pitches". */
export const tipTitle = (label: string) => label.replace(/\bLev\./g, "Leverage").replace(/ P$/, " pitches");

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
