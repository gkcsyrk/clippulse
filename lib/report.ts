import type { Analysis } from "./metrics.ts";
import type { Campaign } from "./types.ts";
import { formatCount, formatDay, formatMoney, formatPercent, TYPE_NAMES } from "./format.ts";

export type Report = {
  headline: string;
  highlights: string[];
  risks: string[];
  nextSteps: string[];
};

/**
 * Everything a report may say, already calculated and formatted.
 * Claude only sees this text, so it never has to do arithmetic.
 */
export function buildFacts(campaign: Campaign, analysis: Analysis): string {
  const { totals } = analysis;
  const clipLines = analysis.clips.map((c) =>
    [
      `- "${c.clip.title}" by ${c.clip.creator} on ${c.clip.platform}, type ${TYPE_NAMES[c.clip.type]}`,
      `${formatCount(c.views)} views`,
      `${formatPercent(c.engagementRate)} engagement`,
      `${formatCount(c.viewsLastDay)} views in the last 24h`,
      `${formatCount(c.viewsDayBefore)} in the 24h before`,
      c.isBreakout ? "BREAKOUT" : "",
      c.flags.length > 0 ? `FLAGGED: ${c.flags.join("; ")}` : "",
      `payout ${formatMoney(c.payoutCents)} (${c.status.replace("_", " ")})`,
    ]
      .filter(Boolean)
      .join(", "),
  );
  return [
    `Campaign: ${campaign.name} for ${campaign.artist}`,
    `Data up to: ${analysis.asOf ? formatDay(analysis.asOf) : "no data"}`,
    `Total views: ${formatCount(totals.views)}`,
    `New views in the last 7 days: ${formatCount(totals.viewsLastWeek)}`,
    `Engagement rate: ${formatPercent(totals.engagementRate)}`,
    `Ready to pay: ${formatMoney(totals.payoutCents)}`,
    `Held for review: ${formatMoney(totals.heldCents)}`,
    `Budget left: ${formatMoney(totals.budgetLeftCents)}`,
    "Video types, flagged clips left out:",
    ...analysis.types.map(
      (t) =>
        `- ${TYPE_NAMES[t.type]}: ${t.clips} clips, median ${formatCount(t.medianViews)} views, ${formatPercent(t.engagementRate)} engagement`,
    ),
    "Clips:",
    ...clipLines,
  ].join("\n");
}

/** The report without AI. Used when no API key is set, and for uploaded files. */
export function buildBasicReport(campaign: Campaign, analysis: Analysis): Report {
  const { totals, clips } = analysis;
  const breakouts = clips.filter((c) => c.isBreakout);
  const held = clips.filter((c) => c.status === "held");
  const best = clips.find((c) => c.flags.length === 0);
  // One clip says nothing about a type, and "other" is not an idea to repeat.
  const bestType = analysis.types.find((t) => t.type !== "other" && t.clips > 1);

  return {
    headline: `${campaign.name} gained ${formatCount(totals.viewsLastWeek)} views in the last 7 days.`,
    highlights: [
      ...(best
        ? [`Top clip: "${best.clip.title}" by ${best.clip.creator}, ${formatCount(best.views)} views.`]
        : []),
      ...(bestType
        ? [`Best video type so far: ${TYPE_NAMES[bestType.type]}, median ${formatCount(bestType.medianViews)} views across ${bestType.clips} clips.`]
        : []),
      ...breakouts.map(
        (c) =>
          `"${c.clip.title}" is breaking out: ${formatCount(c.viewsLastDay)} views in the last 24h, up from ${formatCount(c.viewsDayBefore)}.`,
      ),
    ],
    risks: held.map((c) => `"${c.clip.title}" by ${c.clip.creator} is on hold. ${c.flags.join(". ")}.`),
    nextSteps: [
      ...breakouts.map((c) => `Ask ${c.clip.creator} for a follow-up clip while it is growing.`),
      ...(held.length > 0
        ? [`Review ${held.length} held clip${held.length > 1 ? "s" : ""} worth ${formatMoney(totals.heldCents)}.`]
        : []),
      ...(totals.payoutCents > 0 ? [`Pay creators ${formatMoney(totals.payoutCents)}.`] : []),
    ],
  };
}

const numbersIn = (text: string) =>
  [...text.matchAll(/\d[\d.,]*[KMB]?/gi)].map((m) => m[0].replace(/[.,]+$/, "").toUpperCase());

/**
 * Numbers in the report that do not appear in the facts. A person should check these.
 * Single digits are skipped, because counting ("3 clips") is fine.
 */
export function findUnsupportedNumbers(report: Report, facts: string): string[] {
  const known = new Set(numbersIn(facts));
  const text = [report.headline, ...report.highlights, ...report.risks, ...report.nextSteps].join("\n");
  return [...new Set(numbersIn(text))].filter((n) => n.length > 1 && !known.has(n));
}
