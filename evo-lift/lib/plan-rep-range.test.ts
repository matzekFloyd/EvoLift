import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "vitest";
import { fileURLToPath } from "node:url";
import {
  formatPlanRepRange,
  formatSessionRepTargetChip,
  migratedRepRange,
  nextRepsAfterHit,
  planRepRangeForExercise,
  resolvePlanRepRange,
} from "./plan-rep-range";

describe("resolvePlanRepRange", () => {
  it("treats a missing upper bound as the lower bound", () => {
    assert.deepEqual(resolvePlanRepRange(10, null), { min: 10, max: 10 });
    assert.deepEqual(migratedRepRange(10), { min: 10, max: 10 });
    assert.equal(migratedRepRange(null), null);
  });

  it("keeps an open range and rejects an inverted one", () => {
    assert.deepEqual(resolvePlanRepRange(10, 12), { min: 10, max: 12 });
    assert.equal(resolvePlanRepRange(12, 10), null);
    assert.equal(resolvePlanRepRange(0, 10), null);
    assert.equal(resolvePlanRepRange(null, 12), null);
  });
});

describe("formatPlanRepRange", () => {
  it("uses an en dash only when the bounds differ", () => {
    assert.equal(formatPlanRepRange({ min: 10, max: 10 }), "10 reps");
    assert.equal(formatPlanRepRange({ min: 10, max: 12 }), "10–12");
  });
});

describe("formatSessionRepTargetChip", () => {
  it("shows where the current target sits in an open plan range", () => {
    assert.equal(
      formatSessionRepTargetChip({ targetReps: 11, planMin: 10, planMax: 12 }),
      "11 reps · plan 10–12",
    );
  });

  it("hides the plan range when both bounds are the same", () => {
    assert.equal(
      formatSessionRepTargetChip({ targetReps: 10, planMin: 10, planMax: 10 }),
      "10 reps",
    );
    assert.equal(formatSessionRepTargetChip({ targetReps: 8 }), "8 reps");
    assert.equal(formatSessionRepTargetChip({ targetReps: null, planMin: 10, planMax: 12 }), null);
  });
});

describe("planRepRangeForExercise", () => {
  const rows = [
    { exercise_id: "squat", position: 1, target_reps: 5, target_reps_max: 5 },
    { exercise_id: "bench", position: 2, target_reps: 8, target_reps_max: 10 },
  ];

  it("matches the same exercise and position, then the exercise", () => {
    assert.deepEqual(
      planRepRangeForExercise(rows, { exercise_id: "bench", position: 2 }),
      { min: 8, max: 10 },
    );
    assert.deepEqual(
      planRepRangeForExercise(rows, { exercise_id: "bench", position: 9 }),
      { min: 8, max: 10 },
    );
    assert.equal(planRepRangeForExercise(rows, { exercise_id: "row", position: 1 }), null);
  });

  it("fills a missing upper bound from an older snapshot", () => {
    assert.deepEqual(
      planRepRangeForExercise(
        [{ exercise_id: "squat", position: 1, target_reps: 5 }],
        { exercise_id: "squat", position: 1 },
      ),
      { min: 5, max: 5 },
    );
  });
});

describe("nextRepsAfterHit", () => {
  it("steps one rep toward the upper bound, then resets after it", () => {
    assert.equal(nextRepsAfterHit(10, { min: 10, max: 12 }), 11);
    assert.equal(nextRepsAfterHit(11, { min: 10, max: 12 }), 12);
    assert.equal(nextRepsAfterHit(12, { min: 10, max: 12 }), 10);
    assert.equal(nextRepsAfterHit(10, { min: 10, max: 10 }), 10);
  });
});

describe("plan rep range on target suggestions", () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

  function readRepo(...parts: string[]): string {
    return readFileSync(path.join(repoRoot, ...parts), "utf8").replace(/\r\n/g, "\n");
  }

  it("passes the plan range into every target suggestion", () => {
    const logging = readRepo("evo-lift", "app", "sessions", "[id]", "session-exercise-block.tsx");
    const sheet = readRepo("evo-lift", "app", "sessions", "[id]", "session-targets-sheet.tsx");
    const addExercise = readRepo("evo-lift", "app", "sessions", "[id]", "session-add-exercise.tsx");
    const draftList = readRepo("evo-lift", "app", "components", "workout-exercise-draft-list.tsx");
    const sessionPage = readRepo("evo-lift", "app", "(shell)", "app", "sessions", "[id]", "page.tsx");

    for (const source of [logging, sheet, addExercise, draftList]) {
      assert.match(source, /planRepsMin=/);
      assert.match(source, /planRepsMax=/);
    }
    assert.match(sessionPage, /planDayExercises,/);
    assert.match(addExercise, /planRepRangeForExercise/);
  });
});

describe("plan rep range migration", () => {
  it("copies the stored target onto both bounds", () => {
    const migration = readFileSync(
      path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        "../../supabase/migrations/20261129140000_plan_rep_ranges.sql",
      ),
      "utf8",
    ).replace(/\r\n/g, "\n");

    assert.match(migration, /add column if not exists target_reps_max integer/);
    assert.match(
      migration,
      /set target_reps_max = target_reps\s+where target_reps is not null\s+and target_reps_max is null/,
    );
    assert.match(migration, /coalesce\(\s*\(v_exercise->>'target_reps_max'\)::integer,/);
  });
});
