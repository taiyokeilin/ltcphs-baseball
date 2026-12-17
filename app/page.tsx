import Link from "next/link";
import { findPlayer, loadPitches, loadPlayers } from "@/lib/sheet";
import { count, groupBy, slug } from "@/lib/metrics";
import { Cards, LevelTables, Legend, Notices, formatDate } from "@/components/Stats";
import ReportButton, { type ReportOption } from "@/components/ReportButton";
import { dayOf, weekLabel, weekStart, yyyymmddOf } from "@/lib/weeks";
import type { Pitch } from "@/lib/types";

// Read the sheet on every visit so new pitches show up on refresh.
export const dynamic = "force-dynamic";

export default async function SeasonPage() {
  let data, lookup;
  try {
    [data, lookup] = await Promise.all([loadPitches(), loadPlayers()]);
  } catch (e) {
    return <Notices warnings={[]} error={(e as Error).message} />;
  }
  const { pitches, games, source } = data;
  const warnings = [...data.warnings, ...lookup.warnings];

  const byPitcher = groupBy(pitches, (p) => p.pitcher);
  const rows = [...byPitcher.entries()]
    .map(([name, ps]) => ({
      key: name,
      label: <Link href={`/pitcher/${slug(name)}`}>{name}</Link>,
      sortName: name,
      counts: count(ps),
    }))
    .sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
  const season = count(pitches);
  const first = games[0];

  // Report choices: the full season, then each Sunday–Saturday week with games (newest first).
  const reportFor = (ps: Pitch[]) => {
    const byName = groupBy(ps, (p) => p.pitcher);
    const reportRows = [...byName.entries()].map(([name, list]) => {
      const player = findPlayer(lookup.players, name);
      return { name, last: player?.last_name, first: player?.first_name, counts: count(list) };
    });
    return { rows: reportRows, team: reportRows.length > 1 ? { name: "Team", counts: count(ps) } : undefined };
  };
  const gameCount = (n: number) => `${n} game${n === 1 ? "" : "s"}`;
  const weeks = new Map<number, string[]>(); // Sunday → game ids
  for (const g of games) {
    const day = dayOf(g.date);
    if (day === null) continue;
    const sunday = weekStart(day);
    weeks.set(sunday, [...(weeks.get(sunday) ?? []), g.id]);
  }
  const reportOptions: ReportOption[] = [
    {
      id: "season",
      label: "Full Season",
      subtitle: `${games.length ? `${formatDate(games[0].date)} to ${formatDate(games[games.length - 1].date)} · ` : ""}${gameCount(games.length)}`,
      ...reportFor(pitches),
    },
    ...[...weeks.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([sunday, ids]) => ({
        id: `week-${sunday}`,
        label: weekLabel(sunday),
        subtitle: `${weekLabel(sunday)} · ${gameCount(ids.length)}`,
        fileTag: `w${yyyymmddOf(sunday)}`,
        ...reportFor(pitches.filter((p) => ids.includes(p.game_id))),
      })),
  ];
  const last = games[games.length - 1];

  return (
    <>
      <Notices warnings={warnings} />
      <h1>Full Season Totals</h1>
      <p className="lede">
        {first && last && `${formatDate(first.date)} to ${formatDate(last.date)} · `}
        {games.length} game{games.length === 1 ? "" : "s"} · {rows.length} pitcher
        {rows.length === 1 ? "" : "s"} · {season.pitches} pitches
      </p>

      <Cards counts={season} />

      {rows.length === 0 ? (
        <>
          <h2>Leaderboard</h2>
          <p className="empty">No pitches in the sheet yet.</p>
        </>
      ) : (
        <LevelTables
          title="Leaderboard"
          firstColumn="Pitcher"
          rows={rows}
          total={rows.length > 1 ? { key: "__team", label: "Team", counts: season } : undefined}
          sortable
          defaultSort={{ pitch: { column: "levWin", desc: true }, pa: { column: "kMinusBB", desc: true } }}
        />
      )}
      {rows.length > 0 && (
        <div className="report-row">
          <ReportButton options={reportOptions} sample={source === "sample"} />
        </div>
      )}
      <p className="legend">Click a column header to sort. Click a pitcher&apos;s name to view his player page.</p>
      <Legend />
    </>
  );
}
