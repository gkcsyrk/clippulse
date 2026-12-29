import { z } from "zod";
import { PLATFORMS, VIDEO_TYPES, type Clip } from "./types.ts";

export const CSV_COLUMNS = [
  "clip_id", "title", "creator", "platform", "url", "posted_at",
  "captured_at", "views", "likes", "comments", "shares",
] as const;

const count = z.string().regex(/^\d+$/, "must be a whole number").transform(Number);
const time = z.iso.datetime({ offset: true, error: "must look like 2026-12-01T09:00:00Z" });

const Row = z.object({
  clip_id: z.string().min(1, "is empty"),
  title: z.string().min(1, "is empty"),
  creator: z.string().min(1, "is empty"),
  platform: z.enum(PLATFORMS, `must be one of: ${PLATFORMS.join(", ")}`),
  // Optional, so files made before this column existed still open.
  type: z.enum(["", ...VIDEO_TYPES], `must be one of: ${VIDEO_TYPES.join(", ")}`).default(""),
  url: z.union([z.literal(""), z.url({ protocol: /^https$/, error: "must be an https link" })]),
  posted_at: time,
  captured_at: time,
  views: count,
  likes: count,
  comments: count,
  shares: count,
});

/** Splits CSV text into cells. Handles quoted cells, "" escapes and Windows line ends. */
export function splitCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
    row = [];
    cell = "";
  };

  const input = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(cell); cell = ""; }
    else if (char === "\n") endRow();
    else cell += char;
  }
  if (quoted) throw new Error("A quoted cell is never closed.");
  endRow();
  return rows;
}

/** One CSV row is one snapshot. Rows with the same clip_id become one clip. */
export function parseClips(text: string): Clip[] {
  const [header, ...lines] = splitCsv(text);
  if (!header || lines.length === 0) throw new Error("The file has no data rows.");
  const names = header.map((h) => h.trim().toLowerCase());
  const missing = CSV_COLUMNS.filter((c) => !names.includes(c));
  if (missing.length > 0) throw new Error(`Missing columns: ${missing.join(", ")}.`);

  const clips = new Map<string, Clip>();
  lines.forEach((cells, index) => {
    const where = `Data row ${index + 1}`;
    const parsed = Row.safeParse(
      Object.fromEntries(names.map((name, i) => [name, (cells[i] ?? "").trim()])),
    );
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new Error(`${where}: ${String(issue.path[0])} ${issue.message}.`);
    }
    const r = parsed.data;
    const clip = clips.get(r.clip_id) ?? {
      id: r.clip_id,
      title: r.title,
      creator: r.creator,
      platform: r.platform,
      type: r.type || "other",
      url: r.url || null,
      postedAt: r.posted_at,
      snapshots: [],
    };
    const capturedAt = new Date(r.captured_at).toISOString();
    if (Date.parse(capturedAt) < Date.parse(clip.postedAt)) {
      throw new Error(`${where}: captured_at is before posted_at.`);
    }
    if (clip.snapshots.some((s) => s.capturedAt === capturedAt)) {
      throw new Error(`${where}: clip ${r.clip_id} already has a snapshot at ${r.captured_at}.`);
    }
    clip.snapshots.push({
      capturedAt,
      views: r.views,
      likes: r.likes,
      comments: r.comments,
      shares: r.shares,
    });
    clips.set(clip.id, clip);
  });

  for (const clip of clips.values()) {
    clip.snapshots.sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  }
  return [...clips.values()];
}
