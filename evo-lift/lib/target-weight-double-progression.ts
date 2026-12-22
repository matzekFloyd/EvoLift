import type { LoadEquipment } from "@/lib/loadable-weight";
import { formatKgAmount, formatRepCount, roundKg } from "@/lib/milestone-progress";
import { nextRepsAfterHit, resolvePlanRepRange, type PlanRepRange } from "@/lib/plan-rep-range";
import {
  calendarAgeDays,
  clampToHardestStep,
  createSuggestion,
  easierDirection,
  hardestLoad,
  loadProgress,
  loggedLoadKg,
  loadsWithin,
  repTargetChangeRationale,
  stepBy,
  weightForNewRepTarget,
  type LoadSnap,
} from "@/lib/target-weight-load-step";
import {
  DOUBLE_PROGRESSION_REP_STEP,
  HISTORY_DAYS,
  LOG_WORKING_SET_MESSAGE,
  MIXED_LOAD_MESSAGE,
  MIXED_REPS_MESSAGE,
  REP_TARGET_MISMATCH_RATIONALE,
  THIN_HISTORY_MESSAGE,
  targetWeightMessage,
  type TargetWeightHistorySet,
  type TargetWeightSuggestion,
} from "@/lib/target-weight-suggestion-model";

type ProgressionSession = {
  sessionId: string;
  performedOn: string;
  sessionCreatedAt: string;
  /** Planned reps when every set stored the same target, else the shared logged reps. */
  targetReps: number | null;
  /** Shared stored target. Null when the session stored none or the sets disagree. */
  storedTargetReps: number | null;
  sets: Array<{ reps: number; loadedKg: number }>;
};

function agreedPositive(values: Array<number | null>): number | null {
  if (values.length === 0) {
    return null;
  }
  const first = values[0];
  if (first == null || !Number.isFinite(first) || first <= 0) {
    return null;
  }
  if (values.some((value) => value !== first)) {
    return null;
  }
  return first;
}

function progressionTargetReps(rows: TargetWeightHistorySet[]): number | null {
  const stored = agreedPositive(rows.map((row) => row.targetReps));
  if (stored != null) {
    return stored;
  }
  if (rows.some((row) => row.targetReps != null)) {
    return null;
  }
  return agreedPositive(rows.map((row) => row.reps));
}

function sharedLoad(sets: Array<{ loadedKg: number }>): number | null {
  const first = sets[0]?.loadedKg;
  if (first == null || !sets.every((set) => loadsWithin(set.loadedKg, first))) {
    return null;
  }
  return roundKg(first);
}

function sessionMinReps(session: ProgressionSession): number {
  return session.sets.reduce((min, set) => Math.min(min, set.reps), session.sets[0].reps);
}

function sessionTotalReps(session: ProgressionSession): number {
  return session.sets.reduce((sum, set) => sum + set.reps, 0);
}

/**
 * Lowest rep target hit at this Loaded (kg) in the recent streak.
 * Never more than 2 reps under the latest target. A target that is already
 * the bottom does not grow a new floor under it.
 */
function doubleProgressionBottom(sessions: ProgressionSession[], load: number, plannedReps: number): number {
  let bottom = plannedReps;
  for (const older of sessions.slice(1)) {
    const olderLoad = sharedLoad(older.sets);
    if (olderLoad == null || !loadsWithin(olderLoad, load) || older.targetReps == null) {
      break;
    }
    if (older.targetReps > plannedReps + 1e-9) {
      break;
    }
    if (older.targetReps < plannedReps - DOUBLE_PROGRESSION_REP_STEP - 1e-9) {
      break;
    }
    const olderAchieved = older.sets.reduce((min, set) => Math.min(min, set.reps), older.sets[0].reps);
    if (olderAchieved + 1e-9 < older.targetReps) {
      break;
    }
    bottom = Math.min(bottom, older.targetReps);
  }
  return bottom;
}

/**
 * Next session's target when double progression is on. Not the next set.
 *
 * A plan range is the window. Double progression adds 1 rep toward the upper
 * bound at the same weight. When every working set reaches that upper bound,
 * the next suggestion adds weight and resets to the lower bound.
 *
 * With no plan range, the window is one step of 2 reps. The bottom is the
 * lowest rep target hit at the same Loaded (kg) in the recent streak, and
 * never more than 2 reps under the latest target. The top is that bottom plus 2.
 * A hit short of that top jumps to the top.
 *
 * A saved progression increment replaces the equipment scale and the load-based step.
 * Missing uses the dumbbell rack, a 2.5 kg cable step, or symmetric plates on a barbell.
 * Other equipment keeps the load-based step.
 *
 * A working set that still reaches the bottom holds the weight and the rep
 * target. One session under the bottom also holds the weight. Two sessions in
 * a row under the bottom at the same load take one easier step and set reps
 * to the bottom, unless the latest session added reps. On Assisted Dip and
 * Assisted Pull-Up, harder means less assistance.
 */
export function suggestDoubleProgression(input: {
  sets: TargetWeightHistorySet[];
  plannedReps: number | null;
  excludeSessionId?: string | null;
  today: string;
  assistance?: boolean;
  /** Kilograms for the load change. Null and omitted keep the equipment or load-based step. */
  progressionIncrementKg?: number | null;
  /** Missing keeps the load-based step and 2.5 kg rounding. */
  equipment?: LoadEquipment | null;
  /** Plan min/max. Missing keeps the 2-rep window from recent history. */
  repRange?: PlanRepRange | null;
}): TargetWeightSuggestion {
  const loadSnap: LoadSnap = {
    incrementKg: input.progressionIncrementKg,
    equipment: input.equipment,
  };
  const suggestion = createSuggestion(loadSnap);
  const progress = loadProgress(input.assistance);
  const excludeSessionId = input.excludeSessionId ?? null;
  let sawWorkingSet = false;
  const bySession = new Map<string, TargetWeightHistorySet[]>();
  for (const row of input.sets) {
    if (excludeSessionId && row.sessionId === excludeSessionId) {
      continue;
    }
    if (row.isWarmup) {
      continue;
    }
    const loadedKg = loggedLoadKg(row.loadedKg);
    if (loadedKg == null) {
      continue;
    }
    sawWorkingSet = true;
    const ageDays = calendarAgeDays(row.performedOn, input.today);
    if (ageDays == null || ageDays < 0 || ageDays > HISTORY_DAYS) {
      continue;
    }
    const list = bySession.get(row.sessionId) ?? [];
    list.push(row);
    bySession.set(row.sessionId, list);
  }

  if (!sawWorkingSet) {
    return targetWeightMessage(LOG_WORKING_SET_MESSAGE);
  }

  const sessions: ProgressionSession[] = [];
  for (const [sessionId, rows] of bySession) {
    const first = rows[0];
    sessions.push({
      sessionId,
      performedOn: first.performedOn.slice(0, 10),
      sessionCreatedAt: first.sessionCreatedAt,
      targetReps: progressionTargetReps(rows),
      storedTargetReps: agreedPositive(rows.map((row) => row.targetReps)),
      sets: rows.map((row) => ({
        reps: row.reps,
        loadedKg: loggedLoadKg(row.loadedKg) ?? 0,
      })),
    });
  }

  sessions.sort((left, right) => {
    const byDate = right.performedOn.localeCompare(left.performedOn);
    if (byDate !== 0) {
      return byDate;
    }
    const byCreated = right.sessionCreatedAt.localeCompare(left.sessionCreatedAt);
    if (byCreated !== 0) {
      return byCreated;
    }
    return right.sessionId.localeCompare(left.sessionId);
  });

  if (sessions.length === 0) {
    return targetWeightMessage(THIN_HISTORY_MESSAGE);
  }

  const latest = sessions[0];
  const load = sharedLoad(latest.sets);
  if (load == null) {
    return targetWeightMessage(MIXED_LOAD_MESSAGE);
  }
  const plannedReps = latest.targetReps;
  if (plannedReps == null) {
    return targetWeightMessage(MIXED_REPS_MESSAGE);
  }

  const achieved = sessionMinReps(latest);
  const range = resolvePlanRepRange(input.repRange?.min ?? null, input.repRange?.max ?? null);
  const bottom = range?.min ?? doubleProgressionBottom(sessions, load, plannedReps);
  const top = range?.max ?? bottom + DOUBLE_PROGRESSION_REP_STEP;
  const fieldReps =
    input.plannedReps != null && Number.isFinite(input.plannedReps) && input.plannedReps > 0
      ? input.plannedReps
      : null;
  // A field inside the current DP window is the next-session target (or Apply), not a plan change.
  // Only convert via 1RM when the field leaves that window.
  if (
    fieldReps != null &&
    latest.storedTargetReps != null &&
    latest.storedTargetReps !== fieldReps &&
    (fieldReps + 1e-9 < bottom || fieldReps > top + 1e-9)
  ) {
    const performedReps = latest.sets.reduce((best, set) => Math.max(best, set.reps), 0);
    const comparedTo = { weightKg: load, reps: latest.storedTargetReps };
    const converted = input.assistance ? null : weightForNewRepTarget(load, performedReps, fieldReps, loadSnap);
    if (converted == null) {
      return suggestion(load, REP_TARGET_MISMATCH_RATIONALE, comparedTo, fieldReps);
    }
    return suggestion(
      converted,
      repTargetChangeRationale(performedReps, load, fieldReps, converted),
      comparedTo,
      fieldReps,
    );
  }
  const comparedTo = { weightKg: load, reps: plannedReps };
  if (achieved + 1e-9 < plannedReps) {
    const hold = () =>
      suggestion(
        load,
        `Hold ${formatRepCount(plannedReps)} at ${formatKgAmount(load)} until every working set hits it.`,
        comparedTo,
        plannedReps,
      );
    if (achieved + 1e-9 >= bottom) {
      return hold();
    }
    const previous = sessions[1];
    const previousLoad = previous ? sharedLoad(previous.sets) : null;
    if (
      previous == null ||
      previousLoad == null ||
      !loadsWithin(previousLoad, load) ||
      sessionMinReps(previous) + 1e-9 >= bottom ||
      sessionTotalReps(latest) > sessionTotalReps(previous)
    ) {
      return hold();
    }
    return suggestion(
      stepBy(load, easierDirection(progress), loadSnap),
      `Previous session was under ${formatRepCount(bottom)} at ${formatKgAmount(load)}.`,
      comparedTo,
      bottom,
    );
  }

  const hitText = `Previous session hit ${formatRepCount(achieved)} at ${formatKgAmount(load)}.`;
  if (achieved + 1e-9 >= top) {
    const hardest = hardestLoad(
      sessions.flatMap((session) => session.sets.map((set) => set.loadedKg)),
      progress,
    );
    const nextWeight = clampToHardestStep(stepBy(load, progress, loadSnap), hardest, progress, loadSnap);
    return suggestion(nextWeight, hitText, comparedTo, bottom);
  }

  return suggestion(load, hitText, comparedTo, range ? nextRepsAfterHit(plannedReps, range) : top);
}
