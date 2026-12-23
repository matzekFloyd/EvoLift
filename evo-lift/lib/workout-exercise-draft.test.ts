import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  applyExerciseDraftSelection,
  createEmptyExerciseRow,
  exerciseDraftRowsFromTemplateLines,
  insertExerciseRowAfter,
  sessionExerciseInsertFromDraft,
  sessionExercisesFromPlannedLines,
  shiftIndexesAfterInsert,
} from "./workout-exercise-draft";

function line(
  position: number,
  overrides: Partial<{
    exercise_id: string;
    base_weight_kg: number | null;
    target_sets: number | null;
    target_reps: number | null;
    target_reps_max?: number | null;
    target_weight_kg: number | null;
    notes: string | null;
  }> = {},
) {
  return {
    exercise_id: "ex-1",
    position,
    base_weight_kg: 20,
    target_sets: 3,
    target_reps: 8,
    target_weight_kg: 60,
    notes: "pause",
    ...overrides,
  };
}

describe("workout exercise drafts", () => {
  it("starts a row with empty fields and a unique id", () => {
    const first = createEmptyExerciseRow();
    const second = createEmptyExerciseRow();
    assert.notEqual(first.rowId, second.rowId);
    assert.deepEqual(
      { ...first, rowId: "row" },
      {
        rowId: "row",
        exerciseId: "",
        baseWeightKg: "",
        targetSets: "",
        targetReps: "",
        targetRepsMax: "",
        targetWeightKg: "",
        targetDurationMinutes: "",
        notes: "",
      },
    );
  });

  it("inserts the next exercise after the one that is open", () => {
    const rows = ["squat", "bench", "row"];
    assert.deepEqual(insertExerciseRowAfter(rows, 0, "next"), ["squat", "next", "bench", "row"]);
    assert.deepEqual(insertExerciseRowAfter(rows, 1, "next"), ["squat", "bench", "next", "row"]);
    assert.deepEqual(insertExerciseRowAfter(rows, 2, "next"), ["squat", "bench", "row", "next"]);
  });

  it("keeps later note indexes on the same rows after an insert", () => {
    assert.deepEqual([...shiftIndexesAfterInsert([0, 2], 1)].sort(), [0, 3]);
    assert.deepEqual([...shiftIndexesAfterInsert([1], 2)].sort(), [1]);
  });

  it("orders template lines and drops targets that are not usable", () => {
    const rows = exerciseDraftRowsFromTemplateLines([
      line(2, { exercise_id: "later", notes: "   ", target_sets: 0, target_reps: 0 }),
      line(1, { exercise_id: "earlier", base_weight_kg: null, target_weight_kg: Number.NaN }),
    ]);
    assert.equal(rows[0]?.exerciseId, "earlier");
    assert.equal(rows[0]?.baseWeightKg, "");
    assert.equal(rows[0]?.targetWeightKg, "");
    assert.equal(rows[0]?.targetSets, "3");
    assert.equal(rows[1]?.exerciseId, "later");
    assert.equal(rows[1]?.targetSets, "");
    assert.equal(rows[1]?.targetReps, "");
    assert.equal(rows[1]?.targetRepsMax, "");
    assert.equal(rows[1]?.notes, "");
  });

  it("fills a missing upper bound from the stored target", () => {
    const rows = exerciseDraftRowsFromTemplateLines([
      line(1, { target_reps: 10, target_reps_max: 12 }),
      line(2, { exercise_id: "fixed", target_reps: 8 }),
    ]);
    assert.equal(rows[0]?.targetReps, "10");
    assert.equal(rows[0]?.targetRepsMax, "12");
    assert.equal(rows[1]?.targetReps, "8");
    assert.equal(rows[1]?.targetRepsMax, "8");
  });

  it("clears strength fields when the draft picks cardio", () => {
    const row = {
      ...createEmptyExerciseRow(),
      baseWeightKg: "20",
      targetSets: "3",
      targetReps: "8",
      targetRepsMax: "10",
      targetWeightKg: "60",
      notes: "keep for strength",
      targetDurationMinutes: "12",
    };
    assert.deepEqual(applyExerciseDraftSelection(row, "bike-id", "stationary-bike", undefined), {
      ...row,
      exerciseId: "bike-id",
      baseWeightKg: "",
      targetSets: "",
      targetReps: "",
      targetRepsMax: "",
      targetWeightKg: "",
      targetDurationMinutes: "12",
      notes: "",
    });
  });

  it("stores no strength targets when a new session row is cardio", () => {
    const row = {
      ...createEmptyExerciseRow(),
      exerciseId: "stepper-id",
      baseWeightKg: "20",
      targetSets: "3",
      targetReps: "8",
      targetWeightKg: "60",
      notes: "ignore",
      targetDurationMinutes: "12",
    };
    assert.deepEqual(sessionExerciseInsertFromDraft(row, "stepper", 2, "session-1"), {
      session_id: "session-1",
      exercise_id: "stepper-id",
      position: 2,
      base_weight_kg: null,
      target_sets: null,
      target_reps: null,
      target_weight_kg: null,
      notes: null,
      target_duration_seconds: 720,
    });
  });

  it("keeps cardio in the same position when a template starts a session", () => {
    const sessionRows = sessionExercisesFromPlannedLines([
      {
        exercise_id: "squat",
        position: 1,
        base_weight_kg: 20,
        target_sets: 3,
        target_reps: 5,
        target_weight_kg: 100,
        notes: null,
        target_duration_seconds: null,
      },
      {
        exercise_id: "treadmill",
        position: 2,
        base_weight_kg: null,
        target_sets: null,
        target_reps: null,
        target_weight_kg: null,
        notes: null,
        target_duration_seconds: 720,
      },
      {
        exercise_id: "bench",
        position: 3,
        base_weight_kg: 20,
        target_sets: 3,
        target_reps: 8,
        target_weight_kg: 60,
        notes: null,
      },
    ]);
    assert.deepEqual(
      sessionRows.map((row) => [row.position, row.exercise_id, row.target_duration_seconds]),
      [
        [1, "squat", null],
        [2, "treadmill", 720],
        [3, "bench", null],
      ],
    );
  });
});
