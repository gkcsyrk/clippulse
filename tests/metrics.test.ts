import { describe, expect, it } from "vitest";
import { analyse, clipEarnings, findFlags, median } from "../lib/metrics.ts";
import { makeCampaign, makeClip, RULES } from "./helpers.ts";

describe("clipEarnings", () => {
  it("pays per thousand views", () => expect(clipEarnings(12_500, RULES)).toBe(1_250));
  it("pays nothing under the minimum", () => expect(clipEarnings(999, RULES)).toBe(0));
  it("pays from exactly the minimum", () => expect(clipEarnings(1_000, RULES)).toBe(100));
  it("stops at the limit per clip", () => expect(clipEarnings(5_000_000, RULES)).toBe(10_000));
});

describe("findFlags", () => {
  it("accepts normal engagement", () => {
    expect(findFlags(makeClip("a", [[2, 20_000, 1_000], [3, 40_000, 2_000]]))).toEqual([]);
  });
  it("flags many views with almost no engagement", () => {
    expect(findFlags(makeClip("a", [[2, 50_000, 50]]))).toHaveLength(1);
  });
  it("flags a jump without engagement, even when the total looks healthy", () => {
    const flags = findFlags(makeClip("a", [[2, 10_000, 1_000], [3, 70_000, 1_050]]));
    expect(flags[0]).toContain("2026-12-03");
  });
  it("does not flag a real viral jump", () => {
    expect(findFlags(makeClip("a", [[2, 10_000, 1_000], [3, 70_000, 6_000]]))).toEqual([]);
  });
  it("ignores small clips, where rates are noisy", () => {
    expect(findFlags(makeClip("a", [[2, 9_000, 1]]))).toEqual([]);
  });
});

describe("median", () => {
  it("takes the middle value, or the average of the two in the middle", () => {
    expect(median([9, 1, 5])).toBe(5);
    expect(median([1, 3, 5, 100])).toBe(4);
    expect(median([])).toBe(0);
  });
});

describe("analyse", () => {
  it("marks a clip that doubles its daily views as a breakout", () => {
    const { clips } = analyse(makeCampaign([
      makeClip("up", [[2, 2_000, 200], [3, 4_000, 400], [4, 14_000, 1_400]]),
      makeClip("flat", [[2, 8_000, 800], [3, 16_000, 1_600], [4, 24_000, 2_400]]),
    ]));
    expect(clips.filter((c) => c.isBreakout).map((c) => c.clip.id)).toEqual(["up"]);
  });

  it("measures 24 hours correctly when snapshots are not exactly a day apart", () => {
    const clip = makeClip("a", [[2, 10_000, 1_000], [3, 20_000, 2_000]]);
    clip.snapshots.push({ ...clip.snapshots[1], capturedAt: "2026-12-04T12:00:00.000Z", views: 35_000 });
    expect(analyse(makeCampaign([clip])).clips[0].viewsLastDay).toBe(10_000);
  });

  it("holds a flagged clip until someone decides", () => {
    const campaign = makeCampaign([makeClip("bad", [[2, 50_000, 50]])]);
    expect(analyse(campaign).totals).toMatchObject({ payoutCents: 0, heldCents: 5_000 });
    expect(analyse(campaign, { bad: "approve" }).totals).toMatchObject({ payoutCents: 5_000, heldCents: 0 });
    expect(analyse(campaign, { bad: "reject" }).totals).toMatchObject({ payoutCents: 0, heldCents: 0 });
  });

  it("never pays more than the budget, and pays the earliest clip first", () => {
    const late = makeClip("late", [[4, 60_000, 6_000]], { postedAt: "2026-12-03T00:00:00Z" });
    const early = makeClip("early", [[4, 60_000, 6_000]]);
    const result = analyse(makeCampaign([late, early], { budgetCents: 8_000 }));
    const paid = Object.fromEntries(result.clips.map((c) => [c.clip.id, c.payoutCents]));
    expect(paid).toEqual({ early: 6_000, late: 2_000 });
    expect(result.totals.budgetLeftCents).toBe(0);
  });

  it("counts removed views as zero, not as negative growth", () => {
    const { daily, clips } = analyse(makeCampaign([makeClip("a", [[2, 20_000, 2_000], [3, 15_000, 2_000]])]));
    expect(daily.map((d) => d.tiktok)).toEqual([20_000, 0]);
    expect(clips[0].viewsLastDay).toBe(0);
  });

  it("ranks video types by the middle clip, so one hit does not decide", () => {
    const { types } = analyse(makeCampaign([
      makeClip("p1", [[2, 900_000, 90_000]], { type: "pov" }),
      makeClip("p2", [[2, 2_000, 200]], { type: "pov" }),
      makeClip("p3", [[2, 3_000, 300]], { type: "pov" }),
      makeClip("d1", [[2, 20_000, 2_000]], { type: "dance" }),
    ]));
    expect(types.map((t) => [t.type, t.clips, t.medianViews])).toEqual([["dance", 1, 20_000], ["pov", 3, 3_000]]);
  });

  it("leaves flagged clips out of the comparison until they are approved", () => {
    const campaign = makeCampaign([makeClip("bad", [[2, 50_000, 50]], { type: "cover" })]);
    expect(analyse(campaign).types).toEqual([]);
    expect(analyse(campaign, { bad: "approve" }).types).toHaveLength(1);
  });

  it("works with no clips", () => {
    expect(analyse(makeCampaign([]))).toMatchObject({ asOf: null, clips: [], daily: [] });
  });
});
