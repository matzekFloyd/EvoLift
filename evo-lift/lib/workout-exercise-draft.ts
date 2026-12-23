import { isAssistanceExercise } from "@/lib/assistance-exercise";
import {
  isCardioExerciseSlug,
  parseOptionalTargetDurationMinutes,
  targetDurationMinutesFromSeconds,
} from "@/lib/cardio-exercise";
import type { Database } from "@/lib/supabase/database.types";

export type ExerciseDraftRow = {
  rowId: string;
  exerciseId: string;
  baseWeightKg: string;
  targetSets: string;
  targetReps: string;
  targetRepsMax: string;
  targetWeightKg: string;
  /** Cardio only. Whole minutes. Blank means no target. */
  targetDurationMinutes: string;
  notes: string;
};

export type ExerciseDefaultsRow = Database["public"]["Tables"]["user_exercise_defaults"]["Row"];

/**
 * Fill a draft row after the lifter picks an exercise.
 * Cardio clears strength fields. Assistance clears base weight.
 */
export function applyExerciseDraftSelection(
  row: ExerciseDraftRow,
  exerciseId: string,
  slug: string | undefined,
  defaults: ExerciseDefaultsRow | undefined,
): ExerciseDraftRow {
  const cardio = isCardioExerciseSlug(slug);
  const assistance = isAssistanceExercise(slug);
  if (cardio) {
    return {
      ...row,
      exerciseId,
      baseWeightKg: "",
      targetSets: "",
      targetReps: "",
      targetRepsMax: "",
      targetWeightKg: "",
      targetDurationMinutes: row.targetDurationMinutes,
      notes: "",
    };
  }
  if (!defaults) {
    return {
      ...row,
      exerciseId,
      baseWeightKg: assistance ? "" : row.baseWeightKg,
      targetDurationMinutes: "",
    };
  }
  return {
    ...row,
    exerciseId,
    targetDurationMinutes: "",
    baseWeightKg: assistance
      ? ""
      : row.baseWeightKg || defaults.default_base_weight_kg == null
        ? row.baseWeightKg
        : String(defaults.default_base_weight_kg),
    targetSets:
      row.targetSets || defaults.default_target_sets == null
        ? row.targetSets
        : String(defaults.default_target_sets),
    targetReps:
      row.targetReps || defaults.default_target_reps == null
        ? row.targetReps
        : String(defaults.default_target_reps),
    targetWeightKg:
      row.targetWeightKg || defaults.default_target_weight_kg == null
        ? row.targetWeightKg
        : String(defaults.default_target_weight_kg),
  };
}

/** Session insert fields. Cardio never stores weight, sets, or reps targets. */
export function sessionExerciseInsertFromDraft(
  row: ExerciseDraftRow,
  slug: string | undefined,
  position: number,
  sessionId: string,
): {
  session_id: string;
  exercise_id: string;
  position: number;
  base_weight_kg: number | null;
  target_sets: number | null;
  target_reps: number | null;
  target_weight_kg: number | null;
  notes: string | null;
  target_duration_seconds: number | null;
} {
  if (isCardioExerciseSlug(slug)) {
    const duration = parseOptionalTargetDurationMinutes(row.targetDurationMinutes);
    return {
      session_id: sessionId,
      exercise_id: row.exerciseId,
      position,
      base_weight_kg: null,
      target_sets: null,
      target_reps: null,
      target_weight_kg: null,
      notes: null,
      target_duration_seconds: duration.ok ? duration.seconds : null,
    };
  }
  const parsedSets = row.targetSets ? Number(row.targetSets) : null;
  const parsedReps = row.targetReps ? Number(row.targetReps) : null;
  const parsedWeight = row.targetWeightKg ? Number(row.targetWeightKg) : null;
  const parsedBaseWeight = row.baseWeightKg ? Number(row.baseWeightKg) : null;
  return {
    session_id: sessionId,
    exercise_id: row.exerciseId,
    position,
    base_weight_kg: Number.isFinite(parsedBaseWeight) ? parsedBaseWeight : null,
    target_sets: Number.isFinite(parsedSets) ? parsedSets : null,
    target_reps: Number.isFinite(parsedReps) ? parsedReps : null,
    target_weight_kg: Number.isFinite(parsedWeight) ? parsedWeight : null,
    notes: row.notes.trim() ? row.notes.trim() : null,
    target_duration_seconds: null,
  };
}

/** Copy planned lines into a session, keeping cardio in the same position. */
export function sessionExercisesFromPlannedLines(
  lines: Array<{
    exercise_id: string;
    position: number;
    base_weight_kg: number | null;
    target_sets: number | null;
    target_reps: number | null;
    target_weight_kg: number | null;
    notes: string | null;
    target_duration_seconds?: number | null;
  }>,
): Array<{
  exercise_id: string;
  position: number;
  base_weight_kg: number | null;
  target_sets: number | null;
  target_reps: number | null;
  target_weight_kg: number | null;
  notes: string | null;
  target_duration_seconds: number | null;
}> {
  return [...lines]
    .sort((a, b) => a.position - b.position)
    .map((row) => ({
      exercise_id: row.exercise_id,
      position: row.position,
      base_weight_kg: row.base_weight_kg,
      target_sets: row.target_sets,
      target_reps: row.target_reps,
      target_weight_kg: row.target_weight_kg,
      notes: row.notes,
      target_duration_seconds: row.target_duration_seconds ?? null,
    }));
}

let nextExerciseRowId = 1;

/** Place `row` immediately after `afterIndex`. An index at the end appends. */
export function insertExerciseRowAfter<T>(rows: readonly T[], afterIndex: number, row: T): T[] {
  const insertAt = Math.min(rows.length, Math.max(0, afterIndex + 1));
  return [...rows.slice(0, insertAt), row, ...rows.slice(insertAt)];
}

/** Keep per-row indexes aligned when a row is inserted at `insertAt`. */
export function shiftIndexesAfterInsert(indexes: Iterable<number>, insertAt: number): Set<number> {
  const next = new Set<number>();
  for (const current of indexes) {
    next.add(current >= insertAt ? current + 1 : current);
  }
  return next;
}

export function createEmptyExerciseRow(): ExerciseDraftRow {
  return {
    rowId: `exercise-row-${nextExerciseRowId++}`,
    exerciseId: "",
    baseWeightKg: "",
    targetSets: "",
    targetReps: "",
    targetRepsMax: "",
    targetWeightKg: "",
    targetDurationMinutes: "",
    notes: "",
  };
}

type TemplateExerciseLike = {
  exercise_id: string;
  position: number;
  base_weight_kg: number | null;
  target_sets: number | null;
  target_reps: number | null;
  target_reps_max?: number | null;
  target_weight_kg: number | null;
  notes: string | null;
  target_duration_seconds?: number | null;
};

/** Build draft rows from saved template lines (ordered by `position`). */
export function exerciseDraftRowsFromTemplateLines(
  lines: TemplateExerciseLike[],
): ExerciseDraftRow[] {
  const sorted = [...lines].sort((a, b) => a.position - b.position);
  return sorted.map((line) => ({
    ...createEmptyExerciseRow(),
    exerciseId: line.exercise_id,
    baseWeightKg:
      line.base_weight_kg != null && Number.isFinite(Number(line.base_weight_kg))
        ? String(line.base_weight_kg)
        : "",
    targetSets:
      line.target_sets != null && line.target_sets > 0 ? String(line.target_sets) : "",
    targetReps:
      line.target_reps != null && line.target_reps > 0 ? String(line.target_reps) : "",
    targetRepsMax:
      line.target_reps_max != null && line.target_reps_max > 0
        ? String(line.target_reps_max)
        : line.target_reps != null && line.target_reps > 0
          ? String(line.target_reps)
          : "",
    targetWeightKg:
      line.target_weight_kg != null && Number.isFinite(Number(line.target_weight_kg))
        ? String(line.target_weight_kg)
        : "",
    notes: line.notes?.trim() ? line.notes : "",
    targetDurationMinutes: targetDurationMinutesFromSeconds(line.target_duration_seconds),
  }));
}
