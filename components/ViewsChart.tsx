"use client";

import { useState } from "react";
import { formatCount, formatDay } from "../lib/format.ts";
import type { DailyViews } from "../lib/metrics.ts";

const WIDTH = 960;
const HEIGHT = 240;
const LEFT = 48;
const BOTTOM = 24;
const TOP = 12;

/** Rounds the axis up to 1, 2, 2.5 or 5 times a power of ten, so the labels are readable. */
function niceMax(value: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  return [1, 2, 2.5, 5, 10].map((m) => m * power).find((m) => m >= value)!;
}

/** A bar with rounded top corners and a flat base. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function ViewsChart({ daily }: { daily: DailyViews[] }) {
  const [active, setActive] = useState<number | null>(null);
  if (daily.length === 0) return null;

  const max = niceMax(Math.max(...daily.map((d) => d.tiktok + d.instagram)));
  const plotHeight = HEIGHT - BOTTOM - TOP;
  const slot = (WIDTH - LEFT) / daily.length;
  const barWidth = Math.min(slot * 0.6, 32);
  const height = (views: number) => (views / max) * plotHeight;
  const base = TOP + plotHeight;
  const labelEvery = Math.ceil(daily.length / 8);
  const day = active === null ? null : daily[active];

  return (
    <section>
      <div className="row">
        <h2>New views per day</h2>
        <p className="legend">
          <span><i className="tiktok" />TikTok</span>
          <span><i className="instagram" />Instagram</span>
        </p>
      </div>
      <div className="chart" onMouseLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Stacked bars of new views per day on TikTok and Instagram. The same numbers are in the table below.">
          {[0, 0.5, 1].map((part) => (
            <g key={part}>
              <line x1={LEFT} x2={WIDTH} y1={base - part * plotHeight} y2={base - part * plotHeight} className="grid" />
              <text x={LEFT - 8} y={base - part * plotHeight + 4} textAnchor="end">{formatCount(part * max)}</text>
            </g>
          ))}
          {daily.map((d, i) => {
            const x = LEFT + i * slot + (slot - barWidth) / 2;
            const lower = height(d.tiktok);
            const gap = d.tiktok > 0 && d.instagram > 0 ? 2 : 0;
            const upper = Math.max(0, height(d.instagram) - gap);
            return (
              <g key={d.date} opacity={active === null || active === i ? 1 : 0.45}>
                {lower > 0 && (upper > 0
                  ? <rect x={x} y={base - lower} width={barWidth} height={lower} className="tiktok" />
                  : <path d={barPath(x, base - lower, barWidth, lower)} className="tiktok" />)}
                {upper > 0 && <path d={barPath(x, base - lower - gap - upper, barWidth, upper)} className="instagram" />}
                {i % labelEvery === 0 && <text x={x + barWidth / 2} y={HEIGHT - 4} textAnchor="middle">{formatDay(d.date)}</text>}
                <rect x={LEFT + i * slot} y={0} width={slot} height={HEIGHT} fill="transparent" onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} />
              </g>
            );
          })}
        </svg>
        {day && active !== null && (
          <div className="tooltip" style={active < daily.length / 2
            ? { left: `${((LEFT + (active + 1) * slot) / WIDTH) * 100}%` }
            : { right: `${((WIDTH - LEFT - active * slot) / WIDTH) * 100}%` }}>
            <p className="strong">{formatDay(day.date)}</p>
            <p><i className="tiktok" />TikTok <b>{formatCount(day.tiktok)}</b></p>
            <p><i className="instagram" />Instagram <b>{formatCount(day.instagram)}</b></p>
          </div>
        )}
      </div>
      <details>
        <summary>Show as table</summary>
        <div className="scroll">
          <table>
            <thead><tr><th>Day</th><th className="num">TikTok</th><th className="num">Instagram</th></tr></thead>
            <tbody>
              {daily.map((d) => (
                <tr key={d.date}>
                  <td>{formatDay(d.date)}</td>
                  <td className="num">{d.tiktok.toLocaleString("en")}</td>
                  <td className="num">{d.instagram.toLocaleString("en")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
