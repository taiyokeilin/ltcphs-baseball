/** One row of the scorecard sheet: one pitch. */
export type Pitch = {
  row: number; // sheet row number (header is row 1)
  date: string;
  game_id: string;
  location: string;
  opponent: string;
  pitcher: string;
  inning: number;
  batter_side: string;
  balls: number;
  strikes: number;
  outs: number;
  baserunners: string;
  pitch_type: string;
  is_in_zone: number;
  vertical_location: string;
  horizontal_location: string;
  is_executed: number;
  pitch_result: string;
  bbe_type: string;
  contact_quality: string;
  pa_result: string;
  /** Pitch number within the plate appearance, worked out from the counts (1 at every 0-0). */
  pa_pitch: number;
};

export type Game = { id: string; date: string; opponent: string; location: string };

export type LoadResult = {
  pitches: Pitch[];
  games: Game[];
  source: "sheet" | "sample";
  warnings: string[];
};

/** One row of the Player Lookup Table tab. */
export type Player = {
  name: string; // full_name: what the pitch data's pitcher column uses
  first_name: string;
  last_name: string;
  class: string;
  throwing_hand: string; // as written in the sheet, e.g. "R"
  hand: "R" | "L" | null; // read from throwing_hand
  number: string;
  season_year: string;
};

/** One row of the Off Days tab. */
export type OffDay = { row: number; pitcher: string; date: string; activity: string; notes: string };
