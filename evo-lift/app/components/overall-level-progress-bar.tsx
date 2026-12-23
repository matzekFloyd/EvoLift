import { overallLevelProgressNote, type OverallLevelLift, type OverallLevelProgress } from "@/lib/overall-level-detail";
import {
  overallLevelLastSessionGainLabel,
  type OverallLevelLastSessionGain,
} from "@/lib/overall-level-session-gain";

type OverallLevelProgressBarProps = {
  progress: OverallLevelProgress;
  lastSessionGain?: OverallLevelLastSessionGain | null;
  className?: string;
};

/** A bar toward the next level. Hidden at the top level, where the bar would only restate the name. */
export function OverallLevelProgressBar({ progress, lastSessionGain, className }: OverallLevelProgressBarProps) {
  if (progress.fraction == null || progress.nextLabel == null) {
    return null;
  }
  const percent = Math.round(progress.fraction * 100);
  const gain = lastSessionGain && lastSessionGain.gainPercent > 0 ? lastSessionGain : null;
  const gainLabel = gain ? overallLevelLastSessionGainLabel(gain.gainPercent) : null;
  const label = `${percent}% toward ${progress.nextLabel}`;
  const meterLabel = gainLabel ? `${label}, ${gainLabel}` : label;
  const startPercent = gain ? Math.min(percent, Math.max(0, gain.startPercent)) : percent;
  const gainWidth = gain ? Math.max(0, percent - startPercent) : 0;
  return (
    <div className={["w-full", className].filter(Boolean).join(" ")}>
      <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-zinc-600">
        <span>{label}</span>
        {gainLabel ? <span className="font-medium text-sky-800">{gainLabel}</span> : null}
      </p>
      <div
        className="mt-1 h-2 overflow-hidden rounded-full bg-zinc-200"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={meterLabel}
      >
        <div className="flex h-full">
          {startPercent > 0 ? (
            <div className="h-full bg-sky-600" style={{ width: `${startPercent}%` }} />
          ) : null}
          {gainWidth > 0 ? (
            <div className="h-full bg-sky-600/40" style={{ width: `${gainWidth}%` }} />
          ) : startPercent === 0 && percent > 0 ? (
            <div className="h-full rounded-full bg-sky-600" style={{ width: `${percent}%` }} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

type OverallLevelProgressExplanationProps = {
  badge: string;
  progress: OverallLevelProgress;
  lifts: readonly OverallLevelLift[];
  className?: string;
};

/** Says how the percentage is calculated and which lifts are still short of the next level. */
export function OverallLevelProgressExplanation({
  badge,
  progress,
  lifts,
  className,
}: OverallLevelProgressExplanationProps) {
  const note = overallLevelProgressNote({ badge, progress, lifts });
  if (!note) {
    return null;
  }
  return (
    <p className={["mt-3 max-w-prose text-sm leading-relaxed text-zinc-700", className].filter(Boolean).join(" ")}>
      {note}
    </p>
  );
}
