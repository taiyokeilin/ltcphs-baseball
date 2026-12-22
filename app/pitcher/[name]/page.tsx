import Link from "next/link";
import { notFound } from "next/navigation";
import { OFF_DAYS_TAB, findPlayer, loadOffDays, loadPitches, loadPlayers } from "@/lib/sheet";
import { BENCHMARKS, count, groupBy, pitchTypesIn, shade, slug, type RateKey } from "@/lib/metrics";
import type { Pitch } from "@/lib/types";
import { Cards, Legend, Notices, formatDate, type TableRow } from "@/components/Stats";
import SideTables, { type Side } from "@/components/SideTables";
import GoalBars, { type GoalPoint } from "@/components/GoalBars";
import Arsenal from "@/components/Arsenal";
import TrendChart, { type TrendPoint } from "@/components/TrendChart";
import ZoneHeatmap, { type ZonePitch } from "@/components/ZoneHeatmap";
import Compare, { type ComparePitch, type CompareGame } from "@/components/Compare";
import { pitchSide, type Hand } from "@/lib/hand";

export const dynamic = "force-dynamic";

const VIEWS = [
  { id: "game", label: "By game" },
  { id: "pitch", label: "By pitch type" },
  { id: "graph", label: "Graphs" },
  { id: "compare", label: "Compare" },
  { id: "offdays", label: "Off Days" },
] as const;
type View = (typeof VIEWS)[number]["id"];

export default async function PitcherPage({
  params,
  searchParams,
}: {
  params: Promise<{ name: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { name: rawName } = await params;
  const { view: rawView } = await searchParams;
  const name = decodeURIComponent(rawName);
  const view: View = VIEWS.some((v) => v.id === rawView) ? (rawView as View) : "game";

  let data, lookup, offDays;
  try {
    [data, lookup, offDays] = await Promise.all([loadPitches(), loadPlayers(), loadOffDays(name)]);
  } catch (e) {
    return <Notices warnings={[]} error={(e as Error).message} />;
  }
  const { pitches, games } = data;
  const warnings = [...data.warnings, ...lookup.warnings];
  const player = findPlayer(lookup.players, name);
  const allPitchers = [...new Set(pitches.map((p) => p.pitcher))].sort();
  const mine = pitches.filter((p) => p.pitcher === name);
  if (mine.length === 0) notFound();

  const season = count(mine);
  const byGame = groupBy(mine, (p) => p.game_id);
  const gameRows = games
    .filter((g) => byGame.has(g.id))
    .map((g) => ({ game: g, counts: count(byGame.get(g.id)!) }));

  // Season metrics as a share of their goals (1.0 = goal met), shaded like the tiles.
  const goalMetrics: { key: RateKey; label: string; lines: [string, string] }[] = [
    { key: "ooWin", label: "0-0 Win %", lines: ["0-0", "Win %"] },
    { key: "oneWin", label: "1-1 Win %", lines: ["1-1", "Win %"] },
    { key: "levWin", label: "All Lev. Win %", lines: ["All Lev.", "Win %"] },
    { key: "preTwoKStrikePct", label: "Pre-2K Strike %", lines: ["Pre-2K", "Strike %"] },
    { key: "twoKCSW", label: "2K CSW %", lines: ["2K", "CSW %"] },
    { key: "efficientPct", label: "Eff PA %", lines: ["Eff", "PA %"] },
  ];
  const goals: GoalPoint[] = goalMetrics.map(({ key, label, lines }) => {
    const value = season[key] as number | null;
    const target = BENCHMARKS[key]!.target;
    return {
      label,
      lines,
      value,
      target,
      ratio: value === null ? null : value / target,
      color: shade(key, season) ?? "#ffffff",
    };
  });

  // Pitch locations for the zone heatmap, with inside/outside turned into arm/glove side.
  // Throwing hand from the Player Lookup Table; right-handed if missing.
  const hand: Hand = player?.hand ?? "R";
  const zonePitches: ZonePitch[] = mine.map((p) => ({
    batter: p.batter_side,
    balls: p.balls,
    strikes: p.strikes,
    type: p.pitch_type,
    inZone: p.is_in_zone === 1,
    vertical: p.vertical_location,
    side: pitchSide(p.horizontal_location, p.batter_side, hand),
    result: p.pitch_result,
    contact: p.contact_quality,
  }));

  // Compare tab: this pitcher's games in date order, and each pitch tagged with its game.
  const myGames = gameRows.map(({ game }) => game);
  const myGameIndex = new Map(myGames.map((g, i) => [g.id, i]));
  const compareGames: CompareGame[] = myGames.map((g, i) => ({ index: i, label: `${formatDate(g.date).slice(0, 5)} vs ${g.opponent}` }));
  const comparePitches: ComparePitch[] = mine.map((p, i) => ({
    gameIndex: myGameIndex.get(p.game_id)!,
    zone: zonePitches[i],
    usage: { batter_side: p.batter_side, strikes: p.strikes, pitch_type: p.pitch_type },
  }));
  const typeCounts = groupBy(mine, (p) => p.pitch_type);
  const typesByUse = [...typeCounts.keys()].filter(Boolean).sort((a, b) => typeCounts.get(b)!.length - typeCounts.get(a)!.length);

  const trend: TrendPoint[] = gameRows.map(({ game, counts: c }) => ({
    label: `${formatDate(game.date).slice(0, 5)} vs ${game.opponent}`,
    values: {
      ooWin: [c.ooWin, c.ooWinners, c.ooChances],
      oneWin: [c.oneWin, c.oneWinners, c.oneChances],
      levWin: [c.levWin, c.levWinners, c.levChances],
      twoKCSW: [c.twoKCSW, c.twoKCS + c.twoKWhiffs, c.twoKChances],
      efficientPct: [c.efficientPct, c.efficient, c.pa],
    },
  }));

  // Table rows for each batter side (All / vs LHH / vs RHH). Games and pitch types the
  // pitcher didn't throw against that side are left out.
  const sides: Record<Side, Pitch[]> = {
    all: mine,
    L: mine.filter((p) => p.batter_side === "L"),
    R: mine.filter((p) => p.batter_side === "R"),
  };
  const gameIndex = new Map(games.map((g, i) => [g.id, i]));
  const gameRowsBySide = {} as Record<Side, TableRow[]>;
  const gameTotals = {} as Record<Side, TableRow>;
  const typeRowsBySide = {} as Record<Side, TableRow[]>;
  const typeTotals = {} as Record<Side, TableRow>;
  for (const side of ["all", "L", "R"] as const) {
    const ps = sides[side];
    const sideCounts = count(ps);
    const sideGames = groupBy(ps, (p) => p.game_id);
    gameRowsBySide[side] = games
      .filter((g) => sideGames.has(g.id))
      .map((g) => ({
        key: g.id,
        sortKey: gameIndex.get(g.id)!,
        label: (
          <>
            {formatDate(g.date)}
            <span className="sub">vs {g.opponent}</span>
          </>
        ),
        counts: count(sideGames.get(g.id)!),
      }));
    gameTotals[side] = { key: "__season", label: "Season", counts: sideCounts };

    const sideTypes = groupBy(ps, (p) => p.pitch_type);
    typeRowsBySide[side] = pitchTypesIn(ps).map((t) => ({
      key: t,
      label: t,
      sortName: t,
      counts: count(sideTypes.get(t)!),
    }));
    typeTotals[side] = { key: "__all", label: "All", counts: sideCounts };
  }

  return (
    <>
      <Notices warnings={warnings} />
      <Link href="/" className="back">
        ← Overview
      </Link>
      <nav className="switcher" aria-label="Pitchers">
        {allPitchers.map((p) => (
          <Link
            key={p}
            href={`/pitcher/${slug(p)}${view === "game" ? "" : `?view=${view}`}`}
            className={p === name ? "active" : undefined}
          >
            {p}
          </Link>
        ))}
      </nav>

      <div className="player-head">
      <h1>
        {name}
        {player?.number && <span className="jersey"> #{player.number}</span>}
      </h1>
      {player && (player.hand || player.class) && (
        <p className="player-info">
          {[
            player.hand ? `${player.hand}HP` : player.throwing_hand,
            player.class ? player.class.charAt(0).toUpperCase() + player.class.slice(1).toLowerCase() : "",
          ]
            .filter(Boolean)
            .join(" - ")}
        </p>
      )}
      <p className="lede">
        {gameRows.length} game{gameRows.length === 1 ? "" : "s"} · {season.pa} batters · {season.pitches} pitches
      </p>
      </div>

      <Cards counts={season} />

      <div className="overview">
        <Arsenal pitches={mine} />
        <GoalBars points={goals} />
      </div>

      <nav className="tabs" aria-label="Views">
        {VIEWS.map((v) => (
          <Link
            key={v.id}
            href={`/pitcher/${slug(name)}${v.id === "game" ? "" : `?view=${v.id}`}`}
            className={v.id === view ? "active" : undefined}
          >
            {v.label}
          </Link>
        ))}
      </nav>

      {view === "game" && (
        <SideTables
          kind="levels"
          firstColumn="Game"
          rows={gameRowsBySide}
          totals={gameTotals}
          defaultSort={{ column: "name", desc: false }}
        />
      )}

      {view === "pitch" && (
        <>
          <SideTables
            kind="pitch"
            firstColumn="Pitch"
            rows={typeRowsBySide}
            totals={typeTotals}
            defaultSort={{ column: "pitches", desc: true }}
          />
          <p className="legend">Each row counts only the pitches of that type.</p>
        </>
      )}

      {view === "graph" && (
        <div className="graphs">
          <div>
            <TrendChart points={trend} />
          </div>
          <ZoneHeatmap pitches={zonePitches} hand={hand} types={pitchTypesIn(mine)} />
        </div>
      )}

      {view === "compare" && (
        <Compare pitches={comparePitches} games={compareGames} hand={hand} types={typesByUse} />
      )}

      {view === "offdays" && (
        <>
          {offDays.error && <Notices warnings={[offDays.error]} />}
          {offDays.rows.length === 0 ? (
            <p className="empty">No off days logged for {name} yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="text-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Activity</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {offDays.rows.map((d) => (
                    <tr key={d.row}>
                      <td>{formatDate(d.date)}</td>
                      <td>{d.activity}</td>
                      <td className="notes">{d.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="legend">
            Newest first. To add or change off days, edit the &ldquo;{OFF_DAYS_TAB}&rdquo; tab in the Google Sheet, then
            reload this page.
          </p>
        </>
      )}

      {(view === "game" || view === "pitch") && <Legend />}
    </>
  );
}
