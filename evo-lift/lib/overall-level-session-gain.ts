import { buildExerciseProgressReport, type LifterProfile } from "@/lib/exercise-progress-insights";
import { visibleInsightExerciseSets } from "@/lib/hidden-exercise-lists";
import type { ExerciseWorkingSetSample } from "@/lib/insights-data";
import type { OverallLevelProgress } from "@/lib/overall-level-detail";
import { EXRX_LEVELS, exrxLevelScore, isPublicStandardLift, type ExrxLevel } from "@/lib/strength-standards";

export type OverallLevelCompletedSession = {
  id: string;
  performedOn: string;
  completedAt: string;
};

/** Progress on Home before the last counted session, stored so the bar can split without a second full calculation. */
export type OverallLevelLastSessionBefore = {
  badge: string | null;
  fraction: number | null;
};

export type OverallLevelLastSessionGain = {
  /** Whole percent at the start of the gain segment. 0 after a level-up. */
  startPercent: number;
  gainPercent: number;
};

function countsTowardOverallLevel(sample: ExerciseWorkingSetSample): boolean {
  return (
    isPublicStandardLift(sample.slug) &&
    Number.isFinite(sample.totalKg) &&
    sample.totalKg > 0 &&
    sample.reps >= 1 &&
    sample.reps <= 12
  );
}

function compareSessions(
  left: { performedOn: string; completedAt: string; id: string },
  right: { performedOn: string; completedAt: string; id: string },
): number {
  const byDate = left.performedOn.localeCompare(right.performedOn);
  if (byDate !== 0) {
    return byDate;
  }
  const byCompleted = left.completedAt.localeCompare(right.completedAt);
  if (byCompleted !== 0) {
    return byCompleted;
  }
  return left.id.localeCompare(right.id);
}

/**
 * Most recent completed session that contains at least one main lift counted toward the overall level.
 * Sessions without those lifts do not replace it.
 */
export function lastCountedOverallLevelSessionId(input: {
  samples: readonly ExerciseWorkingSetSample[];
  hiddenExerciseIds: ReadonlySet<string>;
  today: string;
  completedSessions?: readonly OverallLevelCompletedSession[];
}): string | null {
  const visible = visibleInsightExerciseSets(input.samples, input.hiddenExerciseIds);
  const completedById =
    input.completedSessions == null
      ? null
      : new Map(input.completedSessions.map((session) => [session.id, session]));
  const candidates = new Map<string, { performedOn: string; completedAt: string; id: string }>();
  for (const sample of visible) {
    if (sample.performedOn > input.today || !countsTowardOverallLevel(sample)) {
      continue;
    }
    if (completedById && !completedById.has(sample.sessionId)) {
      continue;
    }
    const completed = completedById?.get(sample.sessionId);
    const current = candidates.get(sample.sessionId);
    const next = {
      id: sample.sessionId,
      performedOn: completed?.performedOn ?? sample.performedOn,
      completedAt: completed?.completedAt ?? "",
    };
    if (!current || compareSessions(next, current) > 0) {
      candidates.set(sample.sessionId, next);
    }
  }
  let latest: { performedOn: string; completedAt: string; id: string } | null = null;
  for (const candidate of candidates.values()) {
    if (!latest || compareSessions(candidate, latest) > 0) {
      latest = candidate;
    }
  }
  return latest?.id ?? null;
}

function overallPercent(fraction: number): number {
  return Math.round(fraction * 100);
}

function isFirmProgress(progress: OverallLevelProgress): progress is { fraction: number; nextLabel: string } {
  return progress.fraction != null && progress.nextLabel != null;
}

function firmBadgeScore(badge: string | null): number | null {
  if (badge == null || !(EXRX_LEVELS as readonly string[]).includes(badge)) {
    return null;
  }
  return exrxLevelScore(badge as ExrxLevel);
}

/** Split the current bar when the last counted session raised the overall percentage. */
export function overallLevelLastSessionGain(input: {
  badge: string;
  progress: OverallLevelProgress;
  before: OverallLevelLastSessionBefore | null;
}): OverallLevelLastSessionGain | null {
  if (!isFirmProgress(input.progress) || input.before == null) {
    return null;
  }
  const afterPercent = overallPercent(input.progress.fraction);
  const afterScore = firmBadgeScore(input.badge);
  const beforeScore = firmBadgeScore(input.before.badge);
  if (afterScore == null) {
    return null;
  }
  if (beforeScore == null || afterScore > beforeScore) {
    if (afterPercent <= 0) {
      return null;
    }
    return { startPercent: 0, gainPercent: afterPercent };
  }
  if (afterScore < beforeScore || input.before.fraction == null) {
    return null;
  }
  const startPercent = overallPercent(input.before.fraction);
  const gainPercent = afterPercent - startPercent;
  if (gainPercent <= 0) {
    return null;
  }
  return { startPercent, gainPercent };
}

export function overallLevelLastSessionGainLabel(gainPercent: number): string {
  return `+${gainPercent}% last session`;
}

/** Overall level with and without one session, matching the session level-up comparison. */
export function overallLevelAroundSession(input: {
  samples: readonly ExerciseWorkingSetSample[];
  hiddenExerciseIds: ReadonlySet<string>;
  profile: LifterProfile;
  sessionId: string;
  today: string;
}): {
  before: { badge: string; progress: OverallLevelProgress } | null;
  after: { badge: string; progress: OverallLevelProgress } | null;
} {
  const visible = visibleInsightExerciseSets(input.samples, input.hiddenExerciseIds);
  const range = { from: "", to: input.today };
  const after = buildExerciseProgressReport(visible, range, input.profile).overallLevel;
  const before = buildExerciseProgressReport(
    visible.filter((sample) => sample.sessionId !== input.sessionId),
    range,
    input.profile,
  ).overallLevel;
  return {
    before: before ? { badge: before.badge, progress: before.progress } : null,
    after: after ? { badge: after.badge, progress: after.progress } : null,
  };
}

export function overallLevelLastSessionBefore(input: {
  samples: readonly ExerciseWorkingSetSample[];
  hiddenExerciseIds: ReadonlySet<string>;
  profile: LifterProfile;
  today: string;
  completedSessions?: readonly OverallLevelCompletedSession[];
}): OverallLevelLastSessionBefore | null {
  const sessionId = lastCountedOverallLevelSessionId(input);
  if (sessionId == null) {
    return null;
  }
  const { before } = overallLevelAroundSession({ ...input, sessionId });
  return {
    badge: before?.badge ?? null,
    fraction: before?.progress.fraction ?? null,
  };
}
