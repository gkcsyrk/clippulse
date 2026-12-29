import { formatCount, formatMoney } from "../lib/format.ts";
import type { ClipResult } from "../lib/metrics.ts";
import type { Decision, Decisions } from "../lib/types.ts";

type Props = {
  clips: ClipResult[];
  decisions: Decisions;
  onDecide: (clipId: string, decision: Decision | null) => void;
};

export function Attention({ clips, decisions, onDecide }: Props) {
  const breakouts = clips.filter((c) => c.isBreakout);
  const flagged = clips.filter((c) => c.flags.length > 0);
  if (breakouts.length + flagged.length === 0) return null;

  return (
    <section>
      <h2>Needs attention</h2>
      <ul className="attention">
        {breakouts.map(({ clip, viewsLastDay, viewsDayBefore }) => (
          <li key={clip.id}>
            <span className="badge good">↑ Breakout</span>
            <div>
              <p className="strong">{clip.title}</p>
              <p className="muted">
                {clip.creator} · {formatCount(viewsLastDay)} views in 24 hours, up from {formatCount(viewsDayBefore)}
              </p>
            </div>
          </li>
        ))}
        {flagged.map(({ clip, flags, heldCents }) => {
          const decision = decisions[clip.id];
          return (
            <li key={clip.id}>
              <span className="badge warn">! Check views</span>
              <div>
                <p className="strong">{clip.title}</p>
                <p className="muted">{clip.creator} · {flags.join(". ")}</p>
              </div>
              <div className="actions">
                {decision ? (
                  <>
                    <span>{decision === "approve" ? "Approved" : "Rejected"}</span>
                    <button onClick={() => onDecide(clip.id, null)} aria-label={`Undo decision on ${clip.title}`}>Undo</button>
                  </>
                ) : (
                  <>
                    {heldCents > 0 && <span className="muted">{formatMoney(heldCents)} held</span>}
                    <button onClick={() => onDecide(clip.id, "reject")} aria-label={`Reject ${clip.title}`}>Reject</button>
                    <button onClick={() => onDecide(clip.id, "approve")} aria-label={`Approve ${clip.title}`}>Approve</button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
