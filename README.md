# LTCPHS Pitcher Metrics

A Next.js app, deployed on Vercel, that reads the pitch-by-pitch scorecard Google Sheet and shows
leverage-count pitching metrics: a season page with every pitcher, and a page for each pitcher
by game, by pitch type, and as a game-by-game graph.

The sheet stays private. The app reads it on the server with a Google service account, and the
credentials live only in Vercel's environment variables, never in this repository.

Until the sheet is connected, the app shows three made-up sample games.

## Metrics

All of them are worked out from the pitch rows on every page load.

| Metric | Definition |
| --- | --- |
| 0-0 Win % | 0-0 pitches that are a called strike, swinging strike, foul, or any ball in play ÷ 0-0 pitches |
| 1-1 Win % | The same, for 1-1 pitches |
| All Lev. Win % | 0-0 and 1-1 combined |
| 2K CSW % | Called strikes + swinging strikes thrown with two strikes ÷ every pitch thrown with two strikes |
| Whiff % | Swinging strikes ÷ swings (swinging strikes + fouls + balls in play). Player page tables only, unshaded |
| IZ Whiff % | In-zone swinging strikes ÷ in-zone swings. Player page tables only, unshaded |
| Chase % | Swings on out-of-zone pitches ÷ out-of-zone pitches. Player page tables only, unshaded |
| K % | Strikeouts ÷ plate appearances |
| Efficient PA % | Efficient PAs ÷ plate appearances. An efficient PA is a strikeout on the 3rd, 4th, or 5th pitch, or an out on a ball in play (out, fielder's choice, double/triple play, sacrifice) within the first 3 pitches on soft or medium contact, or on a hard ground ball or hard popup |

Shading: each benchmarked rate is white at its target, shades toward pale green up to its
"very good" mark and toward pale yellow down to its "too low" mark (too high for BB %), and stays
at full shade past either. Rates with fewer than 10 pitches (or 5 PA) behind them are shaded at
half strength. Benchmarks live in `BENCHMARKS` in `lib/metrics.ts`:

| Metric | Too low | Target | Very good |
| --- | --- | --- | --- |
| 0-0, 1-1, All Lev. Win %, Strike %, Pre-2K Strike % | 55% | 62% | 69% |
| 2K CSW % | 15% | 25% | 35% |
| SwStr % | 6% | 11% | 16% |
| K % | 14% | 22% | 30% |
| BB % (lower is better) | 15% | 10% | 5% |
| K-BB % | 0% | 12% | 25% |
| Efficient PA % | 30% | 50% | 70% |

Contact and batted-ball rates are not shaded.

Notes:

- The pitch number within a plate appearance is counted from the sheet itself: it restarts at every
  0-0 count and every new game. So rows must stay in the order the pitches were thrown.
- A plate appearance belongs to the pitcher who threw its last pitch.
- In the pitch-type view, each row counts the 0-0, 1-1, and two-strike pitches of that type. PA columns
  are left out there because a PA doesn't belong to one pitch type.

## Sheet format

One row per pitch, with a header row. Columns are matched by name, so their order doesn't matter.
The app uses: `date`, `game_id`, `opponent`, `location`, `pitcher`, `balls`, `strikes`,
`pitch_type`, `pitch_result`, `bbe_type`, `contact_quality`, `pa_result`. Rows with a blank
`game_id`, `pitcher`, or `pitch_result` are skipped, and the page says how many.

## Player Lookup Table

A second tab, `Player Lookup Table`, holds one row per pitcher with the columns
`last_name`, `first_name`, `full_name`, `class`, `throwing_hand`, `number`, and `season_year`.
The player page shows it as

```
Player Name #number
RHP - Senior
```

`full_name` is matched to the pitch data's `pitcher` column (ignoring capitals and extra spaces).
`last_name` is what the PDF report shows and sorts by (then `first_name`).
`throwing_hand` is `right` or `left` (shown as RHP or LHP) and sets which side is arm side in the
zone heatmap. `class` is `freshman`, `sophomore`, `junior`, or `senior`, shown capitalized.
If a name has rows for several seasons, the latest `season_year` is used. Pitchers missing from the
table are treated as right-handed, and the report falls back to everything after the first space in
their name. An older single `name` column still works in place of `full_name`. To use a tab with
another name, set `GOOGLE_PLAYERS_TAB`.

## Report

The **Report** button at the bottom right of the leaderboard first asks which dates to cover:
**Full Season**, or any Sunday–Saturday week that has games (newest first). A weekly report is saved as `ltcphs_pitching_leaderboard_wYYYYMMDD.pdf` (the week's Sunday). It then downloads
`ltcphs_pitching_leaderboard_YYYYMMDD.pdf` (today's date): one landscape table of the Pitch
Level columns (Pre-2K Strike % is headed "Pre-2K S %"), Whiff %, SwStr %, K %, BB %, K-BB %, and Eff PA %,
with the generated date under the table. Pitchers are listed by
last name (everything after the first space in the name), alphabetically, with the team row last. Each rate with a target is colored dark green
(goal met) or gold (goal not met). The PDF is built in the browser.

## Compare tab

On each pitcher page, **Compare** splits that pitcher's pitches into Group A and Group B. Each group
is set by a range of games (From / To), batter side (All, vs LHH, vs RHH), and count (All, Pre-2K,
2K). It starts as the first half of the games vs the second half. **Location** shows the zone
heatmap for each group and **Usage** shows the arsenal chart, side by side, on one shared color or
bar scale so the two are directly comparable.

## Off Days tab

The `Off Days` tab in the sheet has the columns `pitcher`, `date`, `activity`, and `notes`.
Each pitcher page's **Off Days** tab lists that pitcher's rows, newest first. Entries are made in
the sheet and show on the site the next time the page loads. Pitcher names are matched the same
way as the Player Lookup Table. To use a tab with another name, set `GOOGLE_OFFDAYS_TAB`.

## Connect the Google Sheet

1. **Service account.** You can reuse the one from ECHS-Streamlit; its Google Cloud project already
   has the Sheets API enabled. Otherwise, in https://console.cloud.google.com:
   enable the **Google Sheets API**, then **APIs & Services → Credentials → Create credentials →
   Service account**, then **Keys → Add key → JSON** to download its key file.
2. **Share the sheet** with the service account's email (`…@….iam.gserviceaccount.com`) as a
   **Viewer**. Untick "Notify people".
3. **Set the environment variables** from `.env.example`:
   - `GOOGLE_SHEET_ID`: from the sheet's URL
   - `GOOGLE_SHEET_TAB`: only if the data isn't on the first tab
   - `GOOGLE_SERVICE_ACCOUNT_JSON`: the whole JSON key file as the value
     (or `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_PRIVATE_KEY` from it)

## Deploy on Vercel

1. On https://vercel.com, sign in with GitHub → **Add New → Project** → import `ltcphs-baseball`.
   Vercel detects Next.js; keep its defaults.
2. Open **Environment Variables** and add the variables above before clicking **Deploy**.
   If you add or change them later, redeploy for them to take effect.
3. Every push to `main` deploys again automatically.

## Password

Set `SITE_PASSWORD` in Vercel (Settings → Environment Variables) and redeploy to require a shared
password for every page. After the right password a browser stays signed in for 30 days, and the
header shows **Log out**. Changing the password and redeploying signs everyone out. Leave it unset
to keep the site open.

## Run locally

Needs Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local   # then fill it in, or leave it empty to see the sample games
npm run dev
```

Open http://localhost:3000.

## Layout

```
app/page.tsx                 season page
app/pitcher/[name]/page.tsx  pitcher page (?view=game | pitch | graph)
components/Stats.tsx         cards, tables, legend, definitions
components/GoalBars.tsx      season metrics as % of goal bar chart
components/TrendChart.tsx    game-by-game graph
lib/sheet.ts                 reads and parses the sheet (server only)
lib/metrics.ts               metric definitions and targets
data/sample.json             sample games shown until the sheet is connected
```
