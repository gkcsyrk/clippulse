// Usage: npm run import -- public/sample.csv
// Safe to run twice: rows that already exist are updated, not duplicated.
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { parseClips } from "../lib/csv.ts";

const file = process.argv[2];
const { SUPABASE_URL, SUPABASE_SECRET_KEY, CAMPAIGN_ID } = process.env;
if (!file || !SUPABASE_URL || !SUPABASE_SECRET_KEY || !CAMPAIGN_ID) {
  console.error("Usage: npm run import -- <file.csv> (with the Supabase variables in .env.local)");
  process.exit(1);
}

const clips = parseClips(await readFile(file, "utf8"));
const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

async function save(table: string, rows: object[]) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + 500));
    if (error) throw new Error(`Could not save ${table}: ${error.message}`);
  }
}

await save("clips", clips.map((c) => ({
  campaign_id: CAMPAIGN_ID, id: c.id, title: c.title, creator: c.creator,
  platform: c.platform, type: c.type, url: c.url, posted_at: c.postedAt,
})));
const snapshots = clips.flatMap((c) => c.snapshots.map((s) => ({
  campaign_id: CAMPAIGN_ID, clip_id: c.id, captured_at: s.capturedAt,
  views: s.views, likes: s.likes, comments: s.comments, shares: s.shares,
})));
await save("clip_snapshots", snapshots);
console.log(`Saved ${clips.length} clips and ${snapshots.length} snapshots.`);
