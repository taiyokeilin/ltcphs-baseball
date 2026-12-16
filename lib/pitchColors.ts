/**
 * Pitch colors following Baseball Savant's scheme.
 * The scorecard's own codes are mapped onto Savant's: CT = cutter (FC), CB = curveball (CU).
 */
export const PITCH_COLORS: Record<string, string> = {
  FF: "#D22D49", // four-seam
  SI: "#FE9D00", // sinker
  FC: "#933F2C", // cutter
  CT: "#933F2C",
  SL: "#EEE716", // slider
  ST: "#DDB33A", // sweeper
  SV: "#93AFD4", // slurve
  CH: "#1DBE3A", // changeup
  FS: "#3BACAC", // splitter
  FO: "#55CCAB", // forkball
  SC: "#60DB33", // screwball
  CU: "#00D1ED", // curveball
  CB: "#00D1ED",
  KC: "#6236CD", // knuckle curve
  CS: "#0068FF", // slow curve
  KN: "#3C44CD", // knuckleball
  EP: "#888888", // eephus
};

export const pitchColor = (type: string) => PITCH_COLORS[type] ?? "#888888";

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** The same color mixed toward white, for the two-strike bars. */
export function lighten(hex: string, amount = 0.5): string {
  const [r, g, b] = rgb(hex).map((c) => Math.round(c + (255 - c) * amount));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Dark text on light colors (slider yellow, curveball cyan…), white text on dark ones. */
export function textOn(hex: string): string {
  const [r, g, b] = rgb(hex).map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.4 ? "#111111" : "#ffffff";
}
