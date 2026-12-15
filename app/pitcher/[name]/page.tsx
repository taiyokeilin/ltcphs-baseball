import Link from "next/link";
import { notFound } from "next/navigation";
import { loadPitches } from "@/lib/sheet";
import { PITCH_NAMES, count, groupBy, pitchTypesIn, slug } from "@/lib/metrics";
import { Cards, Definitions, Legend, Notices, StatTable, formatDate } from "@/components/Stats";
import RadarCard, { type RadarPoint } from "@/components/RadarCard";
import TrendChart, { type TrendPoint } from "@/components/TrendChart";

export const dynamic = "force-dynamic";

const VIEWS = [
  { id: "game", label: "By game" },
  { id: "pitch", label: "By pitch type" },
  { id: "graph", label: "Graph" },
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

  let data;
  try {
    data = await loadPitches();
  } catch (e) {
    return <Notices warnings={[]} error={(e as Error).message} />;
  }
  const { pitches, games, warnings } = data;
  const allPitchers = [...new Set(pitches.map((p) => p.pitcher))].sort();
  const mine = pitches.filter((p) => p.pitcher === name);
  if (mine.length === 0) notFound();

  const season = count(mine);
  const byGame = groupBy(mine, (p) => p.game_id);
  const gameRows = games
    .filter((g) => byGame.has(g.id))
    .map((g) => ({ game: g, counts: count(byGame.get(g.id)!) }));

  const radar: RadarPoint[] = [
    { metric: "0-0 Win%", value: season.ooWin, max: 100 },
    { metric: "1-1 Win%", value: season.oneWin, max: 100 },
    { metric: "All Lev. Win%", value: season.levWin, max: 100 },
    { metric: "Efficient PA%", value: season.efficientPct, max: 100 },
    { metric: "2K CSW%", value: season.twoKCSW, max: 70 },
  ];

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

  const byType = groupBy(mine, (p) => p.pitch_type);
  const typeRows = pitchTypesIn(mine).map((t) => ({
    key: t,
    label: (
      <>
        {t}
        {PITCH_NAMES[t] && <span className="sub">{PITCH_NAMES[t]}</span>}
      </>
    ),
    counts: count(byType.get(t)!),
  }));

  return (
    <>
      <Notices warnings={warnings} />
      <Link href="/" className="back">
        ← Season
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

      <h1>{name}</h1>
      <p className="lede">
        {gameRows.length} game{gameRows.length === 1 ? "" : "s"} · {season.pa} batters · {season.pitches} pitches
      </p>

      <div className="overview">
        <Cards counts={season} />
        <RadarCard points={radar} />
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
        <StatTable
          firstColumn="Game"
          rows={gameRows.map(({ game, counts }) => ({
            key: game.id,
            label: (
              <>
                {formatDate(game.date)}
                <span className="sub">vs {game.opponent}</span>
              </>
            ),
            counts,
          }))}
          total={{ key: "__season", label: "Season", counts: season }}
        />
      )}

      {view === "pitch" && (
        <>
          <StatTable
            firstColumn="Pitch"
            rows={typeRows}
            total={{ key: "__season", label: "All pitches", counts: season }}
            paColumns={false}
          />
          <p className="legend">
            Each row counts the 0-0, 1-1 and two-strike pitches thrown with that pitch type.
          </p>
        </>
      )}

      {view === "graph" && <TrendChart points={trend} />}

      {view !== "graph" && <Legend />}
      <Definitions />
    </>
  );
}
