import {
  progressReadLabel,
  type ExerciseProgressRow,
  type ProgressRead,
} from "@/lib/exercise-progress-insights";
import { progressReadBadgeTone } from "@/app/components/insight-rows";
import type { StatusBadgeTone } from "@/app/components/status-badge";
import { CHART_PRIMARY, CHART_VOLUME } from "@/lib/steel-blue";

/** Tab and badge order: wins first, then steady, then room, then down, then no pace. */
const READ_ORDER: readonly ProgressRead[] = ["ahead", "on-track", "room", "down", "early"];

export type ExerciseProgressPaceBucket = {
  read: ProgressRead;
  label: string;
  tone: StatusBadgeTone;
  count: number;
  /** Share of all progress rows, rounded to a whole percent. */
  percent: number;
};

/** One sentence for the pace group on screen. */
export function exerciseProgressPaceLine(
  bucket: Pick<ExerciseProgressPaceBucket, "read" | "count">,
): string {
  const count = bucket.count;
  switch (bucket.read) {
    case "ahead":
      return count === 1
        ? "1 exercise is ahead of a steady rate."
        : `${count} exercises are ahead of a steady rate.`;
    case "on-track":
      return count === 1
        ? "1 exercise is on a steady rate."
        : `${count} exercises are on a steady rate.`;
    case "room":
      return count === 1
        ? "1 exercise has room to gain."
        : `${count} exercises have room to gain.`;
    case "down":
      return count === 1
        ? "1 exercise is down from the start of this range."
        : `${count} exercises are down from the start of this range.`;
    case "early":
      return count === 1
        ? "1 exercise has no pace yet."
        : `${count} exercises have no pace yet.`;
  }
}

/** Keeps the open group when it still has lifts. Otherwise the first group in list order. */
export function exerciseProgressActiveRead(
  buckets: readonly Pick<ExerciseProgressPaceBucket, "read">[],
  selected: ProgressRead | null,
): ProgressRead | null {
  if (buckets.length === 0) {
    return null;
  }
  if (selected != null && buckets.some((bucket) => bucket.read === selected)) {
    return selected;
  }
  return buckets[0]?.read ?? null;
}

export function exerciseProgressPaceBuckets(
  rows: readonly Pick<ExerciseProgressRow, "read">[],
): ExerciseProgressPaceBucket[] {
  const total = rows.length;
  if (total === 0) {
    return [];
  }

  const counts = new Map<ProgressRead, number>();
  for (const row of rows) {
    counts.set(row.read, (counts.get(row.read) ?? 0) + 1);
  }

  return READ_ORDER.flatMap((read) => {
    const count = counts.get(read) ?? 0;
    if (count === 0) {
      return [];
    }
    return [
      {
        read,
        label: progressReadLabel(read),
        tone: progressReadBadgeTone(read),
        count,
        percent: Math.round((count / total) * 100),
      },
    ];
  });
}

export function exerciseProgressPaceTotalLabel(total: number): string {
  return `${total} ${total === 1 ? "lift" : "lifts"}`;
}

/** One line per pace slice so the mix is readable without the donut colors. */
export function exerciseProgressPaceTextRows(
  buckets: readonly ExerciseProgressPaceBucket[],
): { read: ExerciseProgressPaceBucket["read"]; label: string; countLabel: string }[] {
  return buckets.map((bucket) => ({
    read: bucket.read,
    label: bucket.label,
    countLabel: `${bucket.count} (${bucket.percent}%)`,
  }));
}

export function exerciseProgressPaceChartLabel(buckets: readonly ExerciseProgressPaceBucket[]): string {
  if (buckets.length === 0) {
    return "No exercise progress buckets yet.";
  }
  return `Pace mix: ${buckets
    .map((bucket) => `${bucket.count} ${bucket.label} (${bucket.percent}%)`)
    .join(", ")}.`;
}

export function exerciseProgressPaceFill(read: ProgressRead): string {
  switch (read) {
    case "ahead":
      return CHART_VOLUME;
    case "on-track":
      return CHART_PRIMARY;
    case "room":
      return "var(--color-amber-600)";
    case "down":
      return "var(--color-amber-700)";
    case "early":
      return "var(--color-zinc-500)";
  }
}
