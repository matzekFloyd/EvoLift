import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "vitest";
import {
  deleteLogsForSkippedSessionExercises,
  isSkippedSessionExercise,
  withoutSkippedExerciseLogs,
} from "./skipped-exercise-logs";

function deleteClient(options: { setsError?: string; cardioError?: string } = {}) {
  const deleted: Array<{ table: string; ids: string[] }> = [];
  return {
    deleted,
    client: {
      from(table: string) {
        return {
          delete() {
            return {
              in(_column: string, ids: string[]) {
                deleted.push({ table, ids });
                const message =
                  table === "workout_sets" ? options.setsError : options.cardioError;
                return Promise.resolve({
                  error: message ? { message } : null,
                });
              },
            };
          },
        };
      },
    },
  };
}

describe("isSkippedSessionExercise", () => {
  it("is true only when not_done is set", () => {
    assert.equal(isSkippedSessionExercise({ not_done: true }), true);
    assert.equal(isSkippedSessionExercise({ not_done: false }), false);
    assert.equal(isSkippedSessionExercise({}), false);
  });
});

describe("withoutSkippedExerciseLogs", () => {
  it("drops warmup sets, working sets, and cardio for the skipped exercise", () => {
    const next = withoutSkippedExerciseLogs(
      ["se-skip"],
      [
        { id: "warmup", session_exercise_id: "se-skip" },
        { id: "working", session_exercise_id: "se-skip" },
        { id: "keep", session_exercise_id: "se-keep" },
      ],
      [
        { session_exercise_id: "se-skip" },
        { session_exercise_id: "se-cardio" },
      ],
    );
    assert.deepEqual(
      next.workoutSets.map((set) => set.id),
      ["keep"],
    );
    assert.deepEqual(
      next.cardioEntries.map((entry) => entry.session_exercise_id),
      ["se-cardio"],
    );
  });
});

describe("deleteLogsForSkippedSessionExercises", () => {
  it("deletes sets and cardio for the skipped session exercises", async () => {
    const mock = deleteClient();
    await deleteLogsForSkippedSessionExercises(mock.client as never, ["se-1", "se-1", ""]);
    assert.deepEqual(mock.deleted, [
      { table: "workout_sets", ids: ["se-1"] },
      { table: "workout_cardio_entries", ids: ["se-1"] },
    ]);
  });

  it("does nothing when no exercise is skipped", async () => {
    const mock = deleteClient();
    await deleteLogsForSkippedSessionExercises(mock.client as never, []);
    assert.deepEqual(mock.deleted, []);
  });

  it("reports a set delete failure", async () => {
    const mock = deleteClient({ setsError: "permission denied" });
    await assert.rejects(
      () => deleteLogsForSkippedSessionExercises(mock.client as never, ["se-1"]),
      /Could not remove sets from a skipped exercise: permission denied/,
    );
  });
});

describe("skipped exercise cleanup migration", () => {
  it("deletes leftover sets and cardio on skipped session exercises", () => {
    const migration = readFileSync(
      path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        "../../supabase/migrations/20261230120000_skipped_exercise_clears_logs.sql",
      ),
      "utf8",
    );
    assert.equal(migration.includes("delete from public.workout_sets"), true);
    assert.equal(migration.includes("delete from public.workout_cardio_entries"), true);
    assert.equal(migration.includes("where not_done = true"), true);
  });
});
