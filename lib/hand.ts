/**
 * Pitcher handedness and arm-side / glove-side locations.
 *
 * The sheet records horizontal location relative to the batter (inside / middle / outside).
 * For a right-handed pitcher, inside to a right-handed hitter is arm side and inside to a
 * left-handed hitter is glove side; a left-handed pitcher is the mirror image.
 *
 * For now every pitcher is treated as right-handed. When the sheet gets a handedness lookup
 * table, fill PITCHER_HAND from it (pitcher name → "R" or "L").
 */
export type Hand = "R" | "L";
export type Side = "arm" | "middle" | "glove";

export const PITCHER_HAND: Record<string, Hand> = {};

export const pitcherHand = (pitcher: string): Hand => PITCHER_HAND[pitcher] ?? "R";

/** Arm side, middle or glove side for one pitch, or null if the location is blank or unknown. */
export function pitchSide(horizontal: string, batterSide: string, hand: Hand): Side | null {
  if (horizontal === "middle") return "middle";
  if (horizontal !== "inside" && horizontal !== "outside") return null;
  if (batterSide !== "R" && batterSide !== "L") return null;
  const sameSide = batterSide === hand; // RHP vs RHH or LHP vs LHH
  const inside = horizontal === "inside";
  return inside === sameSide ? "arm" : "glove";
}
