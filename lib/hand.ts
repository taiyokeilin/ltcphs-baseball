/**
 * Pitcher handedness and arm-side / glove-side locations.
 *
 * The sheet records horizontal location relative to the batter (inside / middle / outside).
 * For a right-handed pitcher, inside to a right-handed hitter is arm side and inside to a
 * left-handed hitter is glove side; a left-handed pitcher is the mirror image.
 *
 * Each pitcher's hand comes from the throwing_hand column of the Player Lookup Table.
 * Pitchers missing from the table (or with a blank hand) are treated as right-handed.
 */
export type Hand = "R" | "L";
export type Side = "arm" | "middle" | "glove";

/** Arm side, middle or glove side for one pitch, or null if the location is blank or unknown. */
export function pitchSide(horizontal: string, batterSide: string, hand: Hand): Side | null {
  if (horizontal === "middle") return "middle";
  if (horizontal !== "inside" && horizontal !== "outside") return null;
  if (batterSide !== "R" && batterSide !== "L") return null;
  const sameSide = batterSide === hand; // RHP vs RHH or LHP vs LHH
  const inside = horizontal === "inside";
  return inside === sameSide ? "arm" : "glove";
}
