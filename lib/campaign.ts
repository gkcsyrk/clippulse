import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { parseClips } from "./csv.ts";
import type { Campaign, Clip } from "./types.ts";

const PAGE_SIZE = 1000;

export function usesSupabase(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY && process.env.CAMPAIGN_ID);
}

export async function loadCampaign(): Promise<Campaign> {
  return usesSupabase() ? loadFromSupabase() : loadSample();
}

export async function loadSample(): Promise<Campaign> {
  const csv = await readFile(path.join(process.cwd(), "public", "sample.csv"), "utf8");
  return {
    id: "sample",
    name: "Marea Alta",
    artist: "Luna Norte",
    rules: { centsPerThousandViews: 100, minViews: 5_000, maxCentsPerClip: 25_000, budgetCents: 150_000 },
    clips: parseClips(csv),
  };
}

/** Runs only on the server: the secret key can read every table. */
async function loadFromSupabase(): Promise<Campaign> {
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const id = process.env.CAMPAIGN_ID!;

  const campaign = await db.from("campaigns").select("*").eq("id", id).single();
  if (campaign.error) throw new Error(`Could not load campaign ${id}: ${campaign.error.message}`);

  const clips = new Map<string, Clip>();
  for (let from = 0; ; from += PAGE_SIZE) {
    const page = await db.from("clips").select("*").eq("campaign_id", id)
      .order("id").range(from, from + PAGE_SIZE - 1);
    if (page.error) throw new Error(`Could not load clips: ${page.error.message}`);
    for (const c of page.data) {
      clips.set(c.id, {
        id: c.id, title: c.title, creator: c.creator, platform: c.platform, type: c.type,
        url: c.url, postedAt: c.posted_at, snapshots: [],
      });
    }
    if (page.data.length < PAGE_SIZE) break;
  }

  // Supabase returns at most 1000 rows per request, and snapshots grow every day.
  for (let from = 0; ; from += PAGE_SIZE) {
    const page = await db.from("clip_snapshots").select("*").eq("campaign_id", id)
      .order("captured_at").order("clip_id").range(from, from + PAGE_SIZE - 1);
    if (page.error) throw new Error(`Could not load snapshots: ${page.error.message}`);
    for (const s of page.data) {
      clips.get(s.clip_id)?.snapshots.push({
        capturedAt: new Date(s.captured_at).toISOString(),
        views: s.views, likes: s.likes, comments: s.comments, shares: s.shares,
      });
    }
    if (page.data.length < PAGE_SIZE) break;
  }

  const c = campaign.data;
  return {
    id: c.id,
    name: c.name,
    artist: c.artist,
    rules: {
      centsPerThousandViews: c.cents_per_thousand_views,
      minViews: c.min_views,
      maxCentsPerClip: c.max_cents_per_clip,
      budgetCents: c.budget_cents,
    },
    clips: [...clips.values()],
  };
}
