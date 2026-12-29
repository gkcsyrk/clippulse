import { formatCount, formatPercent, TYPE_NAMES } from "../lib/format.ts";
import type { TypeResult } from "../lib/metrics.ts";

export function TypeTable({ types }: { types: TypeResult[] }) {
  if (types.length === 0) return null;
  const max = Math.max(...types.map((t) => t.medianViews), 1);

  return (
    <section>
      <h2>What type of video works best</h2>
      <p className="muted">
        Sorted by the views of the middle clip (median). Clips on hold are left out. A few clips are a hint, not a pattern.
      </p>
      <div className="scroll">
        <table>
          <thead>
            <tr><th>Type</th><th className="bar-cell">Median views</th><th className="num">Engagement</th><th className="num">Clips</th></tr>
          </thead>
          <tbody>
            {types.map((t) => (
              <tr key={t.type}>
                <td className="strong">{TYPE_NAMES[t.type]}</td>
                <td className="bar-cell">
                  <span className="bar" style={{ width: `${(t.medianViews / max) * 75}%` }} />
                  {formatCount(t.medianViews)}
                </td>
                <td className="num">{formatPercent(t.engagementRate)}</td>
                <td className="num">{t.clips}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
