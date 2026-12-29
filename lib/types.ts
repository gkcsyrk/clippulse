export const PLATFORMS = ["tiktok", "instagram"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const VIDEO_TYPES = ["dance", "pov", "concert", "cover", "other"] as const;
export type VideoType = (typeof VIDEO_TYPES)[number];

/** The counters of one clip at one moment. Counters are totals, not daily gains. */
export type Snapshot = {
  capturedAt: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
};

export type Clip = {
  id: string;
  title: string;
  creator: string;
  platform: Platform;
  type: VideoType;
  url: string | null;
  postedAt: string;
  /** Oldest first. */
  snapshots: Snapshot[];
};

/** Money is stored in whole cents, so sums never pick up rounding errors. */
export type PayoutRules = {
  centsPerThousandViews: number;
  minViews: number;
  maxCentsPerClip: number;
  budgetCents: number;
};

export type Campaign = {
  id: string;
  name: string;
  artist: string;
  rules: PayoutRules;
  clips: Clip[];
};

/** What a person decided about a clip that was flagged, keyed by clip id. */
export type Decision = "approve" | "reject";
export type Decisions = Record<string, Decision>;
