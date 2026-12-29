import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { loadSample } from "../lib/campaign.ts";
import { writeReport } from "../lib/claude.ts";
import { analyse } from "../lib/metrics.ts";
import { buildBasicReport, buildFacts, findUnsupportedNumbers } from "../lib/report.ts";

const campaign = await loadSample();
const analysis = analyse(campaign);
const facts = buildFacts(campaign, analysis);
const report = buildBasicReport(campaign, analysis);

describe("sample campaign", () => {
  it("shows two breakouts and two flagged clips", () => {
    expect(analysis.clips.filter((c) => c.isBreakout)).toHaveLength(2);
    expect(analysis.clips.filter((c) => c.status === "held")).toHaveLength(2);
  });
});

describe("findUnsupportedNumbers", () => {
  it("accepts the template report, which only uses known numbers", () => {
    expect(findUnsupportedNumbers(report, facts)).toEqual([]);
  });
  it("catches a number that is not in the data", () => {
    expect(findUnsupportedNumbers({ ...report, headline: "We reached 9.9M views." }, facts)).toEqual(["9.9M"]);
  });
});

/** A client that gets a canned answer, so tests need no key and cost nothing. */
function fakeClient(reply: object, onRequest: (body: Record<string, unknown>) => void = () => {}) {
  return new Anthropic({
    apiKey: "test",
    maxRetries: 0,
    fetch: async (_url, init) => {
      onRequest(JSON.parse(String(init?.body)));
      return Response.json({
        id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6",
        usage: { input_tokens: 1, output_tokens: 1 }, ...reply,
      });
    },
  });
}

describe("writeReport", () => {
  it("sends the facts and returns the parsed report", async () => {
    let sent: Record<string, unknown> = {};
    const client = fakeClient(
      { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(report) }] },
      (body) => { sent = body; },
    );
    expect(await writeReport(facts, client)).toEqual(report);
    expect(sent.messages).toEqual([{ role: "user", content: facts }]);
  });
  it("fails clearly when Claude refuses", async () => {
    await expect(writeReport(facts, fakeClient({ stop_reason: "refusal", content: [] }))).rejects.toThrow("refusal");
  });
});
