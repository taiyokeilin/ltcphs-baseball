import Link from "next/link";
import { loadPitches } from "@/lib/sheet";
import { count, groupBy, slug } from "@/lib/metrics";
import { Cards, Definitions, Legend, Notices, StatTable, formatDate } from "@/components/Stats";

// Read the sheet on every visit so new pitches show up on refresh.
export const dynamic = "force-dynamic";

export default async function SeasonPage() {
  let data;
  try {
    data = await loadPitches();
  } catch (e) {
    return <Notices warnings={[]} error={(e as Error).message} />;
  }
  const { pitches, games, warnings } = data;

  const byPitcher = groupBy(pitches, (p) => p.pitcher);
  const rows = [...byPitcher.entries()]
    .map(([name, ps]) => ({
      key: name,
      label: <Link href={`/pitcher/${slug(name)}`}>{name}</Link>,
      counts: count(ps),
    }))
    .sort((a, b) => b.counts.ooChances - a.counts.ooChances);
  const season = count(pitches);
  const first = games[0];
  const last = games[games.length - 1];

  return (
    <>
      <Notices warnings={warnings} />
      <h1>Season</h1>
      <p className="lede">
        {games.length} game{games.length === 1 ? "" : "s"}
        {first && last && ` · ${formatDate(first.date)} to ${formatDate(last.date)}`} · {rows.length} pitcher
        {rows.length === 1 ? "" : "s"} · {season.pitches} pitches
      </p>

      <Cards counts={season} />

      <h2>Pitchers</h2>
      {rows.length === 0 ? (
        <p className="empty">No pitches in the sheet yet.</p>
      ) : (
        <StatTable
          firstColumn="Pitcher"
          rows={rows}
          total={rows.length > 1 ? { key: "__team", label: "Team", counts: season } : undefined}
        />
      )}
      <Legend />
      <Definitions />
    </>
  );
}
