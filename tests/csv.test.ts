import { describe, expect, it } from "vitest";
import { CSV_COLUMNS, parseClips, splitCsv } from "../lib/csv.ts";

const HEADER = CSV_COLUMNS.join(",");
const row = (captured: string, views: string | number, title = "Title", url = "") =>
  `c1,${title},@ana,tiktok,${url},2026-12-01T00:00:00Z,${captured},${views},10,1,2`;

describe("splitCsv", () => {
  it("handles commas, quotes and line breaks inside quoted cells", () => {
    expect(splitCsv('a,"b, ""c""\nd"\r\ne,f')).toEqual([["a", 'b, "c"\nd'], ["e", "f"]]);
  });
});

describe("parseClips", () => {
  it("groups rows into clips and sorts the snapshots", () => {
    const clips = parseClips([HEADER, row("2026-12-03T00:00:00Z", 200), row("2026-12-02T00:00:00Z", 100)].join("\n"));
    expect(clips).toHaveLength(1);
    expect(clips[0].snapshots.map((s) => s.views)).toEqual([100, 200]);
  });

  it("reads the video type, and uses other when the column is missing", () => {
    const line = row("2026-12-02T00:00:00Z", 1);
    expect(parseClips(`${HEADER}\n${line}`)[0].type).toBe("other");
    expect(parseClips(`${HEADER},type\n${line},dance`)[0].type).toBe("dance");
    expect(() => parseClips(`${HEADER},type\n${line},vlog`)).toThrow("type must be one of: dance");
  });

  it.each([
    ["Missing columns: views", HEADER.replace("views,", "") + "\n" + row("2026-12-02T00:00:00Z", 1)],
    ["Data row 1: views must be a whole number", `${HEADER}\n${row("2026-12-02T00:00:00Z", "12k")}`],
    ["Data row 1: captured_at must look like", `${HEADER}\n${row("yesterday", 1)}`],
    ["Data row 1: url must be an https link", `${HEADER}\n${row("2026-12-02T00:00:00Z", 1, "T", "javascript:alert(1)")}`],
    ["already has a snapshot", `${HEADER}\n${row("2026-12-02T00:00:00Z", 1)}\n${row("2026-12-02T00:00:00Z", 2)}`],
    ["captured_at is before posted_at", `${HEADER}\n${row("2026-11-02T00:00:00Z", 1)}`],
    ["no data rows", HEADER],
  ])("explains what is wrong: %s", (message, text) => {
    expect(() => parseClips(text)).toThrow(message);
  });
});
