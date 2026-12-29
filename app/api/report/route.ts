import { createHash, timingSafeEqual } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { loadCampaign } from "../../../lib/campaign.ts";
import { writeReport } from "../../../lib/claude.ts";
import { analyse } from "../../../lib/metrics.ts";
import { buildFacts, findUnsupportedNumbers } from "../../../lib/report.ts";

export const maxDuration = 120;

const Body = z.object({
  accessCode: z.string(),
  decisions: z.record(z.string(), z.enum(["approve", "reject"])),
});

const fail = (status: number, error: string) => Response.json({ error }, { status });
const hash = (text: string) => createHash("sha256").update(text).digest();

export async function POST(request: Request) {
  const expected = process.env.REPORT_ACCESS_CODE;
  if (!process.env.ANTHROPIC_API_KEY || !expected) return fail(503, "AI reports are not set up.");

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, "The request is not valid.");
  // Each report costs money, so only people with the code can create one.
  if (!timingSafeEqual(hash(body.data.accessCode), hash(expected))) {
    return fail(401, "That access code is not right.");
  }

  try {
    const campaign = await loadCampaign();
    const facts = buildFacts(campaign, analyse(campaign, body.data.decisions));
    const report = await writeReport(facts);
    return Response.json({ report, unsupportedNumbers: findUnsupportedNumbers(report, facts) });
  } catch (error) {
    console.error("Report failed:", error);
    if (error instanceof Anthropic.RateLimitError) return fail(429, "Claude is busy. Try again in a minute.");
    return fail(502, "The report could not be written. Try again.");
  }
}
