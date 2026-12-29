"use client";

import { useState } from "react";
import { formatCount, formatMoney, formatPercent, TYPE_NAMES } from "../lib/format.ts";
import type { ClipResult, PayoutStatus } from "../lib/metrics.ts";
import type { Platform } from "../lib/types.ts";

const PLATFORM_NAMES: Record<Platform, string> = { tiktok: "TikTok", instagram: "Instagram" };
const STATUS_NAMES: Record<PayoutStatus, string> = {
  payable: "Ready to pay",
  held: "On hold",
  rejected: "Rejected",
  below_minimum: "Below minimum",
};

export function ClipTable({ clips }: { clips: ClipResult[] }) {
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [status, setStatus] = useState<PayoutStatus | "all">("all");
  const shown = clips.filter(
    (c) => (platform === "all" || c.clip.platform === platform) && (status === "all" || c.status === status),
  );

  return (
    <section>
      <div className="row">
        <h2>Clips</h2>
        <div className="actions">
          <select aria-label="Platform" value={platform} onChange={(e) => setPlatform(e.target.value as Platform | "all")}>
            <option value="all">All platforms</option>
            {Object.entries(PLATFORM_NAMES).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
          <select aria-label="Payout status" value={status} onChange={(e) => setStatus(e.target.value as PayoutStatus | "all")}>
            <option value="all">Any status</option>
            {Object.entries(STATUS_NAMES).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
        </div>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Clip</th><th>Platform</th><th>Type</th><th className="num">Views</th><th className="num">Last 24h</th>
              <th className="num">Engagement</th><th>Status</th><th className="num">Payout</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.clip.id}>
                <td>
                  {c.clip.url
                    ? <a href={c.clip.url} target="_blank" rel="noreferrer">{c.clip.title}</a>
                    : c.clip.title}
                  <span className="muted block">{c.clip.creator}</span>
                </td>
                <td>{PLATFORM_NAMES[c.clip.platform]}</td>
                <td>{TYPE_NAMES[c.clip.type]}</td>
                <td className="num">{formatCount(c.views)}</td>
                <td className="num">+{formatCount(c.viewsLastDay)}</td>
                <td className="num">{formatPercent(c.engagementRate)}</td>
                <td>{STATUS_NAMES[c.status]}</td>
                <td className="num strong">{formatMoney(c.payoutCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="muted">No clips match these filters.</p>}
      </div>
    </section>
  );
}
