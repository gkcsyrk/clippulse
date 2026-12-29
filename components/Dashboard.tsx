"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import { parseClips } from "../lib/csv.ts";
import { formatCount, formatDay, formatMoney, formatPercent } from "../lib/format.ts";
import { analyse } from "../lib/metrics.ts";
import type { Campaign, Decision, Decisions } from "../lib/types.ts";
import { Attention } from "./Attention.tsx";
import { ClipTable } from "./ClipTable.tsx";
import { ReportPanel } from "./ReportPanel.tsx";
import { TypeTable } from "./TypeTable.tsx";
import { ViewsChart } from "./ViewsChart.tsx";

type Props = { initial: Campaign; isSample: boolean; aiEnabled: boolean };

export function Dashboard({ initial, isSample, aiEnabled }: Props) {
  const [campaign, setCampaign] = useState(initial);
  const [decisions, setDecisions] = useState<Decisions>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const analysis = useMemo(() => analyse(campaign, decisions), [campaign, decisions]);
  const { totals } = analysis;
  const isUpload = campaign !== initial;

  const decide = (clipId: string, decision: Decision | null) =>
    setDecisions(({ [clipId]: _, ...rest }) => (decision ? { ...rest, [clipId]: decision } : rest));

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const clips = parseClips(await file.text());
      setCampaign({ ...initial, id: "upload", name: file.name, artist: "Your file", clips });
      setDecisions({});
      setUploadError(null);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "The file could not be read.");
    }
    input.value = ""; // lets the same file be chosen again after a fix
  }

  function reset() {
    setCampaign(initial);
    setDecisions({});
    setUploadError(null);
  }

  const tiles = [
    { label: "Total views", value: formatCount(totals.views), note: `${formatCount(totals.viewsLastWeek)} in the last 7 days` },
    { label: "Engagement", value: formatPercent(totals.engagementRate), note: "Likes, comments and shares per view" },
    { label: "Ready to pay", value: formatMoney(totals.payoutCents), note: `${formatMoney(totals.heldCents)} held for review` },
    { label: "Budget left", value: formatMoney(totals.budgetLeftCents), note: `of ${formatMoney(campaign.rules.budgetCents)}` },
  ];

  return (
    <main>
      <header className="top">
        <div>
          <p className="brand">ClipPulse</p>
          <h1>{campaign.name}</h1>
          <p className="muted">
            {campaign.artist}
            {analysis.asOf && ` · data up to ${formatDay(analysis.asOf)}`}
            {isSample && !isUpload && " · sample data, not a real campaign"}
          </p>
        </div>
        <div className="actions">
          {isUpload && <button onClick={reset}>Back to campaign</button>}
          <a className="button" href="/sample.csv" download>Get CSV template</a>
          <label className="button primary">
            Open a CSV
            <input type="file" accept=".csv,text/csv" onChange={upload} className="sr-only" />
          </label>
        </div>
      </header>
      {uploadError && <p role="alert" className="alert">{uploadError}</p>}
      {isUpload && (
        <p className="muted">Your file stays in this browser. It uses the payout rules of {initial.name}.</p>
      )}

      <dl className="tiles">
        {tiles.map((t) => (
          <div key={t.label}>
            <dt>{t.label}</dt>
            <dd className="value">{t.value}</dd>
            <dd className="muted">{t.note}</dd>
          </div>
        ))}
      </dl>

      <Attention clips={analysis.clips} decisions={decisions} onDecide={decide} />
      <ViewsChart daily={analysis.daily} />
      <TypeTable types={analysis.types} />
      <ClipTable clips={analysis.clips} />

      <section>
        <h2>Creator payouts</h2>
        <p className="muted">
          {formatMoney(campaign.rules.centsPerThousandViews)} per 1,000 views, from{" "}
          {formatCount(campaign.rules.minViews)} views, up to {formatMoney(campaign.rules.maxCentsPerClip)} per clip.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Creator</th><th className="num">Clips</th><th className="num">Views</th><th className="num">Held</th><th className="num">To pay</th></tr>
            </thead>
            <tbody>
              {analysis.creators.map((c) => (
                <tr key={c.creator}>
                  <td>{c.creator}</td>
                  <td className="num">{c.clips}</td>
                  <td className="num">{formatCount(c.views)}</td>
                  <td className="num">{c.heldCents > 0 ? formatMoney(c.heldCents) : "–"}</td>
                  <td className="num strong">{formatMoney(c.payoutCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ReportPanel
        key={campaign.id + campaign.name}
        campaign={campaign}
        analysis={analysis}
        decisions={decisions}
        aiEnabled={aiEnabled && !isUpload}
      />
    </main>
  );
}
