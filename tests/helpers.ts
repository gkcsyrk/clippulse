import type { Campaign, Clip, Snapshot } from "../lib/types.ts";

export const RULES = { centsPerThousandViews: 100, minViews: 1_000, maxCentsPerClip: 10_000, budgetCents: 100_000 };

/** Each entry is [day of December, views, likes]. Posted on 1 December. */
export function makeClip(id: string, history: [number, number, number][], extra: Partial<Clip> = {}): Clip {
  const snapshots: Snapshot[] = history.map(([day, views, likes]) => ({
    capturedAt: `2026-12-${String(day).padStart(2, "0")}T00:00:00.000Z`,
    views, likes, comments: 0, shares: 0,
  }));
  return {
    id, title: `Clip ${id}`, creator: "@ana", platform: "tiktok", type: "other", url: null,
    postedAt: "2026-12-01T00:00:00Z", snapshots, ...extra,
  };
}

export const makeCampaign = (clips: Clip[], rules = {}): Campaign => ({
  id: "test", name: "Test", artist: "Artist", rules: { ...RULES, ...rules }, clips,
});
