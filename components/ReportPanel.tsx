"use client";

import { useState, type FormEvent } from "react";
import type { Analysis } from "../lib/metrics.ts";
import { buildBasicReport, type Report } from "../lib/report.ts";
import type { Campaign, Decisions } from "../lib/types.ts";

type Props = { campaign: Campaign; analysis: Analysis; decisions: Decisions; aiEnabled: boolean };
type AiResult = { report: Report; unsupportedNumbers: string[]; decisions: Decisions };

const toText = (r: Report) =>
  [
    r.headline,
    ...[["What worked", r.highlights], ["To check", r.risks], ["Next steps", r.nextSteps]]
      .filter(([, items]) => items.length > 0)
      .map(([title, items]) => `${title}\n${(items as string[]).map((i) => `- ${i}`).join("\n")}`),
  ].join("\n\n");

export function ReportPanel({ campaign, analysis, decisions, aiEnabled }: Props) {
  const [ai, setAi] = useState<AiResult | null>(null);
  const [state, setState] = useState<"idle" | "writing">("idle");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // An AI report describes one set of decisions. If they change, it is out of date.
  const current = ai && ai.decisions === decisions ? ai : null;
  const report = current?.report ?? buildBasicReport(campaign, analysis);

  async function write(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const accessCode = String(new FormData(event.currentTarget).get("code"));
    setState("writing");
    setError(null);
    try {
      const response = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessCode, decisions }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setAi({ ...result, decisions });
    } catch (e) {
      setError(e instanceof Error ? e.message : "The report could not be written.");
    }
    setState("idle");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(toText(report));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("The browser blocked copying. Select the text instead.");
    }
  }

  return (
    <section>
      <div className="row">
        <h2>Weekly report</h2>
        <div className="actions">
          {aiEnabled && (
            <form onSubmit={write} className="actions">
              <input name="code" type="password" required placeholder="Access code" aria-label="Access code" autoComplete="off" />
              <button className="primary" disabled={state === "writing"}>
                {state === "writing" ? "Writing…" : "Write with Claude"}
              </button>
            </form>
          )}
          <button onClick={copy}>{copied ? "Copied" : "Copy text"}</button>
        </div>
      </div>
      {error && <p role="alert" className="alert">{error}</p>}
      {current && current.unsupportedNumbers.length > 0 && (
        <p className="alert">Check these numbers before you share it, they are not in the data: {current.unsupportedNumbers.join(", ")}</p>
      )}
      <div className="report">
        <p className="headline">{report.headline}</p>
        <List title="What worked" items={report.highlights} />
        <List title="To check" items={report.risks} />
        <List title="Next steps" items={report.nextSteps} />
        <p className="muted">{current ? "Written by Claude from the numbers on this page." : "Written from a template, without AI."}</p>
      </div>
    </section>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <>
      <h3>{title}</h3>
      <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </>
  );
}
