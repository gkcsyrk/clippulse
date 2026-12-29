import type { Campaign, Clip, Decisions, PayoutRules, Platform, Snapshot, VideoType } from "./types.ts";

const DAY = 24 * 60 * 60 * 1000;

/** Starting points, not proven limits. Tune them on clips the team has reviewed by hand. */
export const THRESHOLDS = {
  suspiciousMinViews: 10_000,
  lowEngagement: 0.005,
  spikeShare: 0.5,
  breakoutMinViews: 5_000,
  breakoutGrowth: 2,
};

export type PayoutStatus = "payable" | "held" | "rejected" | "below_minimum";

export type ClipResult = {
  clip: Clip;
  views: number;
  engagementRate: number;
  viewsLastDay: number;
  viewsDayBefore: number;
  isBreakout: boolean;
  /** Reasons in plain words. Empty means nothing looked wrong. */
  flags: string[];
  status: PayoutStatus;
  payoutCents: number;
  /** What a held clip would earn if approved, before the budget limit. */
  heldCents: number;
};

export type DailyViews = { date: string } & Record<Platform, number>;

export type CreatorResult = {
  creator: string;
  clips: number;
  views: number;
  payoutCents: number;
  heldCents: number;
};

export type TypeResult = {
  type: VideoType;
  clips: number;
  medianViews: number;
  engagementRate: number;
};

export type Analysis = {
  asOf: string | null;
  clips: ClipResult[];
  creators: CreatorResult[];
  types: TypeResult[];
  daily: DailyViews[];
  totals: {
    views: number;
    viewsLastWeek: number;
    engagementRate: number;
    payoutCents: number;
    heldCents: number;
    budgetLeftCents: number;
  };
};

const interactions = (s: Snapshot) => s.likes + s.comments + s.shares;
const rate = (part: number, whole: number) => (whole > 0 ? part / whole : 0);
const sum = <T>(items: T[], pick: (item: T) => number) =>
  items.reduce((total, item) => total + pick(item), 0);

/**
 * Views a clip had at a point in time, on a straight line between the snapshots around it.
 * Snapshots are never exactly 24 hours apart, so picking the nearest one would skew growth.
 */
function viewsAt(clip: Clip, time: number): number {
  let previous = { time: Date.parse(clip.postedAt), views: 0 };
  if (time <= previous.time) return 0;
  for (const s of clip.snapshots) {
    const next = { time: Date.parse(s.capturedAt), views: s.views };
    if (next.time >= time) {
      const progress = (time - previous.time) / (next.time - previous.time);
      return previous.views + (next.views - previous.views) * progress;
    }
    previous = next;
  }
  return previous.views;
}

/** Platforms sometimes remove views, so a total can fall. A fall counts as zero gained. */
function viewsGained(clip: Clip, from: number, to: number): number {
  return Math.max(0, Math.round(viewsAt(clip, to) - viewsAt(clip, from)));
}

export function findFlags(clip: Clip): string[] {
  const latest = clip.snapshots.at(-1);
  if (!latest || latest.views < THRESHOLDS.suspiciousMinViews) return [];

  const limit = `${THRESHOLDS.lowEngagement * 100}%`;
  if (rate(interactions(latest), latest.views) < THRESHOLDS.lowEngagement) {
    return [`Engagement is under ${limit} of views`];
  }

  // A clip can look healthy overall and still hide one block of bought views.
  for (let i = 1; i < clip.snapshots.length; i++) {
    const before = clip.snapshots[i - 1];
    const after = clip.snapshots[i];
    const gained = after.views - before.views;
    const engagement = rate(interactions(after) - interactions(before), gained);
    if (
      gained >= THRESHOLDS.suspiciousMinViews &&
      gained >= latest.views * THRESHOLDS.spikeShare &&
      engagement < THRESHOLDS.lowEngagement
    ) {
      const day = after.capturedAt.slice(0, 10);
      return [`Most views arrived in one jump by ${day}, with engagement under ${limit}`];
    }
  }
  return [];
}

export function clipEarnings(views: number, rules: PayoutRules): number {
  if (views < rules.minViews) return 0;
  const earned = Math.floor((views * rules.centsPerThousandViews) / 1000);
  return Math.min(earned, rules.maxCentsPerClip);
}

export function analyse(campaign: Campaign, decisions: Decisions = {}): Analysis {
  const { rules } = campaign;
  // "Now" is the newest snapshot, so an old export still gives meaningful numbers.
  const times = campaign.clips.flatMap((c) => c.snapshots.map((s) => Date.parse(s.capturedAt)));
  const now = times.reduce((a, b) => Math.max(a, b), 0);

  // The budget is shared in posting order: the earliest clip is paid first.
  let budgetLeftCents = rules.budgetCents;
  const byPostDate = campaign.clips.toSorted(
    (a, b) => Date.parse(a.postedAt) - Date.parse(b.postedAt),
  );

  const clips = byPostDate.map((clip): ClipResult => {
    const latest = clip.snapshots.at(-1);
    const views = latest?.views ?? 0;
    const viewsLastDay = viewsGained(clip, now - DAY, now);
    const viewsDayBefore = viewsGained(clip, now - 2 * DAY, now - DAY);
    const flags = findFlags(clip);
    const decision = flags.length > 0 ? decisions[clip.id] : undefined;

    let status: PayoutStatus = "payable";
    if (views < rules.minViews) status = "below_minimum";
    else if (decision === "reject") status = "rejected";
    else if (flags.length > 0 && decision !== "approve") status = "held";

    const earned = clipEarnings(views, rules);
    const payoutCents = status === "payable" ? Math.min(earned, budgetLeftCents) : 0;
    budgetLeftCents -= payoutCents;

    return {
      clip,
      views,
      engagementRate: latest ? rate(interactions(latest), latest.views) : 0,
      viewsLastDay,
      viewsDayBefore,
      isBreakout:
        flags.length === 0 &&
        viewsDayBefore > 0 &&
        viewsLastDay >= THRESHOLDS.breakoutMinViews &&
        viewsLastDay >= viewsDayBefore * THRESHOLDS.breakoutGrowth,
      flags,
      status,
      payoutCents,
      heldCents: status === "held" ? earned : 0,
    };
  });

  const views = sum(clips, (c) => c.views);
  return {
    asOf: now > 0 ? new Date(now).toISOString() : null,
    clips: clips.toSorted((a, b) => b.views - a.views),
    creators: groupByCreator(clips),
    types: compareTypes(clips),
    daily: dailyViews(campaign.clips),
    totals: {
      views,
      viewsLastWeek: sum(clips, (c) => viewsGained(c.clip, now - 7 * DAY, now)),
      engagementRate: rate(
        sum(clips, (c) => c.engagementRate * c.views),
        views,
      ),
      payoutCents: sum(clips, (c) => c.payoutCents),
      heldCents: sum(clips, (c) => c.heldCents),
      budgetLeftCents,
    },
  };
}

function groupByCreator(clips: ClipResult[]): CreatorResult[] {
  return [...Map.groupBy(clips, (c) => c.clip.creator)]
    .map(([creator, own]) => ({
      creator,
      clips: own.length,
      views: sum(own, (c) => c.views),
      payoutCents: sum(own, (c) => c.payoutCents),
      heldCents: sum(own, (c) => c.heldCents),
    }))
    .toSorted((a, b) => b.views - a.views);
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Which type of video works best, best first.
 * The median is the middle clip, so one viral hit cannot make a whole type look good.
 * Flagged clips are left out until someone approves them, because their views may not be real.
 */
function compareTypes(clips: ClipResult[]): TypeResult[] {
  const trusted = clips.filter((c) => c.flags.length === 0 || c.status === "payable");
  return [...Map.groupBy(trusted, (c) => c.clip.type)]
    .map(([type, own]) => ({
      type,
      clips: own.length,
      medianViews: median(own.map((c) => c.views)),
      engagementRate: rate(sum(own, (c) => c.engagementRate * c.views), sum(own, (c) => c.views)),
    }))
    .toSorted((a, b) => b.medianViews - a.medianViews);
}

/** New views per UTC day and platform, including days with no snapshot. */
function dailyViews(clips: Clip[]): DailyViews[] {
  const days = new Map<string, DailyViews>();
  for (const clip of clips) {
    let previous = 0;
    for (const s of clip.snapshots) {
      const date = new Date(s.capturedAt).toISOString().slice(0, 10);
      const day = days.get(date) ?? { date, tiktok: 0, instagram: 0 };
      day[clip.platform] += Math.max(0, s.views - previous);
      previous = s.views;
      days.set(date, day);
    }
  }
  const dates = [...days.keys()].toSorted();
  if (dates.length === 0) return [];
  const result: DailyViews[] = [];
  for (let t = Date.parse(dates[0]); t <= Date.parse(dates.at(-1)!); t += DAY) {
    const date = new Date(t).toISOString().slice(0, 10);
    result.push(days.get(date) ?? { date, tiktok: 0, instagram: 0 });
  }
  return result;
}
