import { formatRepCount } from "@/lib/milestone-progress";

export type PlanRepRange = {
  min: number;
  max: number;
};

export type PlanDayExerciseReps = {
  exercise_id: string;
  position: number;
  target_reps: number | null;
  target_reps_max?: number | null;
};

/** Equal bounds when an older row or snapshot stored only one number. */
export function migratedRepRange(targetReps: number | null | undefined): PlanRepRange | null {
  return resolvePlanRepRange(targetReps, targetReps);
}

/**
 * Lower and upper plan reps. A missing upper bound is the lower bound.
 * Null when there is no usable lower bound.
 */
export function resolvePlanRepRange(
  min: number | null | undefined,
  max: number | null | undefined,
): PlanRepRange | null {
  if (min == null || !Number.isFinite(min) || min <= 0) {
    return null;
  }
  const lower = Math.round(min);
  if (lower !== min) {
    return null;
  }
  let upper = lower;
  if (max != null && Number.isFinite(max) && max > 0) {
    const roundedMax = Math.round(max);
    if (roundedMax !== max || roundedMax < lower) {
      return null;
    }
    upper = roundedMax;
  }
  return { min: lower, max: upper };
}

/** `10–12` when the bounds differ. `10 reps` when they are the same. */
export function formatPlanRepRange(range: PlanRepRange): string {
  if (range.min === range.max) {
    return formatRepCount(range.min);
  }
  return `${range.min}–${range.max}`;
}

/**
 * Session chip for the current target and the plan range it sits in.
 * Equal bounds stay `11 reps`. An open range is `11 reps · plan 10–12`.
 */
export function formatSessionRepTargetChip(input: {
  targetReps: number | null | undefined;
  planMin?: number | null;
  planMax?: number | null;
}): string | null {
  const target =
    input.targetReps != null && Number.isFinite(input.targetReps) && input.targetReps > 0
      ? input.targetReps
      : null;
  if (target == null) {
    return null;
  }
  const range = resolvePlanRepRange(input.planMin ?? null, input.planMax ?? null);
  if (!range || range.min === range.max) {
    return formatRepCount(target);
  }
  return `${formatRepCount(target)} · plan ${range.min}–${range.max}`;
}

export function planRepRangeForExercise(
  exercises: readonly PlanDayExerciseReps[],
  sessionExercise: { exercise_id: string; position: number },
): PlanRepRange | null {
  const exact = exercises.find(
    (row) => row.exercise_id === sessionExercise.exercise_id && row.position === sessionExercise.position,
  );
  const row = exact ?? exercises.find((item) => item.exercise_id === sessionExercise.exercise_id);
  if (!row) {
    return null;
  }
  return resolvePlanRepRange(row.target_reps, row.target_reps_max ?? row.target_reps);
}

/** Next session target after every working set hits the current target, inside a plan range. */
export function nextRepsAfterHit(currentTarget: number, range: PlanRepRange): number {
  if (currentTarget >= range.max) {
    return range.min;
  }
  return Math.min(currentTarget + 1, range.max);
}
