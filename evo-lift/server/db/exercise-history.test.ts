import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { loadExerciseHistory } from "./exercise-history";

function historyClient(tables: Record<string, { data: unknown; error: { message: string } | null }>) {
  return {
    from(table: string) {
      const result = tables[table] ?? { data: [], error: null };
      const builder: Record<string, unknown> = {};
      const chain = () => builder;
      for (const name of ["select", "eq", "order", "in", "range", "maybeSingle", "not"]) {
        builder[name] = chain;
      }
      builder.maybeSingle = () => Promise.resolve(result);
      builder.then = (onFulfilled: (value: unknown) => unknown) => Promise.resolve(result).then(onFulfilled);
      return builder;
    },
    rpc(name: string) {
      assert.equal(name, "workout_sessions_by_ids");
      return Promise.resolve(tables.workout_sessions ?? { data: [], error: null });
    },
  };
}

describe("loadExerciseHistory", () => {
  it("leaves out sets from a skipped exercise", async () => {
    const loaded = await loadExerciseHistory(
      historyClient({
        exercises: { data: { id: "squat", slug: "back-squat" }, error: null },
        exercise_translations: { data: { name: "Barbell Back Squat" }, error: null },
        workout_session_exercises: {
          data: [
            {
              id: "se-1",
              session_id: "session-1",
              base_weight_kg: 20,
              notes: "kept",
              not_done: false,
            },
            {
              id: "se-skip",
              session_id: "session-skip",
              base_weight_kg: 20,
              notes: "skipped",
              not_done: true,
            },
          ],
          error: null,
        },
        workout_sessions: {
          data: [
            { id: "session-1", performed_on: "2026-10-14", created_at: "2026-10-14T09:00:00Z" },
            { id: "session-skip", performed_on: "2026-10-10", created_at: "2026-10-10T09:00:00Z" },
          ],
          error: null,
        },
        workout_sets: {
          data: [
            {
              session_exercise_id: "se-1",
              set_number: 1,
              reps: 5,
              weight_kg: 60,
              is_warmup: false,
              performed_at: "2026-10-14T12:00:00Z",
            },
            {
              session_exercise_id: "se-skip",
              set_number: 1,
              reps: 5,
              weight_kg: 40,
              is_warmup: true,
              performed_at: "2026-10-10T12:00:00Z",
            },
          ],
          error: null,
        },
        strength_milestones: { data: [], error: null },
      }) as never,
      "user-1",
      "back-squat",
    );
    assert.deepEqual(
      loaded?.sets.map((set) => set.sessionId),
      ["session-1"],
    );
  });
});
