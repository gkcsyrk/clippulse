# ClipPulse

A small dashboard for music clipping campaigns, where creators post short videos with a song and are paid by views.

It answers five questions a campaign manager has every week:

1. **Which clips are taking off?** A clip is a breakout when its views in the last 24 hours are at least double the day before.
2. **Which views look wrong?** Clips with many views and almost no engagement are held until a person approves or rejects them.
3. **What do we owe each creator?** Payouts follow the rate, minimum, limit per clip and total budget of the campaign.
4. **Which type of video works best?** Dance, POV, concert and cover clips are compared by the views of their middle clip.
5. **What do we tell the client?** A weekly report, written from a template or by Claude.

**[Open the live demo](https://clippulse-two.vercel.app)**

![ClipPulse dashboard](docs/screenshot.png)

The artist, creators and numbers in the sample campaign are invented.

## Run it

You need Node 22.18 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. It shows the sample campaign without any account or key. To try your own numbers, use **Open a CSV**. The file is read in the browser and is not uploaded.

### Add a database (optional)

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor.
2. Copy `.env.example` to `.env.local`, fill in the three Supabase values, and set `CAMPAIGN_ID=marea-alta`.
3. Run `npm run import -- public/sample.csv`. Running it again updates rows, it does not duplicate them.

### Add Claude reports (optional)

Set `ANTHROPIC_API_KEY` and choose a `REPORT_ACCESS_CODE`. Visitors need the code to create a report, so a public link cannot spend your credits.

### Deploy

Import the repository in Vercel. No settings are needed for the sample version. Add the same variables there for the database and reports.

## How it works

```
CSV file ──> lib/csv.ts ──────┐
Supabase ──> lib/campaign.ts ─┴─> lib/metrics.ts ──> dashboard
                                        └──> lib/report.ts ──> lib/claude.ts
```

| Choice | Why |
|---|---|
| Save a snapshot of each clip over time, not only the latest count | Growth and sudden jumps can only be seen in the history. |
| Keep all calculations in plain functions in `lib/metrics.ts` | The browser, the server and the tests share the same rules. |
| Code does the maths, Claude writes the text | Claude receives finished numbers. The app then lists any number in the report that is not in the data. |
| Flagged clips are held, not rejected | Low engagement is a hint, not proof. Money decisions stay with a person. |
| Video types are compared by median, not average | One viral hit would make a whole type look good. | 
| Video types are ranked by views, not engagement | The goal of a song campaign is reach, and creators are paid per view. Engagement is still shown next to it. |
| Money is stored in whole cents | Decimal numbers add up with small errors. |
| The database is closed to browsers | Row level security is on with no public access. Only the server has the key. |

## Tests

```bash
npm test
```

The tests cover payouts, the budget limit, suspicious views, breakouts, CSV errors and the Claude request. They use a fake Claude reply, so they need no key.

## Limits

- Data comes in by CSV. There is no direct TikTok or Instagram connection yet.
- The limits for suspicious views are starting points in `lib/metrics.ts`. They have not been tuned on real campaigns.
- Approve and reject decisions last until the page is reloaded.
- There is no login. Do not put a private campaign on a public link.
- The video type is typed in by hand in the `type` column of the CSV. Clips without one count as "other".
- With only a few clips per type, the comparison is a hint, not a pattern.

## Next steps

- Save decisions, with who made them and when.
- Collect snapshots every day from the platform APIs.

Built with Claude Code.
