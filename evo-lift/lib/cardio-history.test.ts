import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  buildCardioHistoryRows,
  filterCardioHistoryRows,
  loadCardioHistoryRows,
} from "./cardio-history";

function cardioHistoryClient(options: {
  auth?: { data: { user: { id: string } | null }; error: { message: string } | null };
  tables?: Record<string, { data: unknown; error: { message: string } | null }>;
}) {
  return {
    auth: {
      getUser: () => Promise.resolve(options.auth ?? { data: { user: null }, error: null }),
    },
    from(table: string) {
      const result = options.tables?.[table] ?? { data: [], error: null };
      const builder: Record<string, unknown> = {};
      const chain = () => builder;
      for (const name of ["select", "eq", "order", "in", "range"]) {
        builder[name] = chain;
      }
      builder.then = (onFulfilled: (value: unknown) => unknown) => Promise.resolve(result).then(onFulfilled);
      return builder;
    },
    rpc(name: string) {
      assert.equal(name, "workout_sessions_by_ids");
      return Promise.resolve(options.tables?.workout_sessions ?? { data: [], error: null });
    },
  };
}

const entry = {
  sessionExerciseId: "se-1",
  durationSeconds: 720,
  distanceMeters: null,
  rpe: 7,
  avgHeartRateBpm: 142,
  notes: " easy ",
};

describe("cardio history rows", () => {
  it("shows the compact line and leaves the current session out", () => {
    const history = buildCardioHistoryRows({
      entries: [
        entry,
        { ...entry, sessionExerciseId: "se-2", rpe: null, avgHeartRateBpm: null, notes: "  " },
        { ...entry, sessionExerciseId: "se-current" },
      ],
      sessionIdBySessionExerciseId: new Map([
        ["se-1", "newer"],
        ["se-2", "older"],
        ["se-current", "current"],
      ]),
      sessionMetaBySessionId: new Map([
        ["newer", { performedOn: "2026-06-02", createdAt: "2026-06-02T10:00:00Z" }],
        ["older", { performedOn: "2026-06-01", createdAt: "2026-06-01T10:00:00Z" }],
        ["current", { performedOn: "2026-06-03", createdAt: "2026-06-03T10:00:00Z" }],
      ]),
      exerciseName: "Stepper",
      excludeSessionId: "current",
      limit: 1,
    });

    assert.equal(history.hasMore, true);
    assert.deepEqual(history.rows, [
      {
        sessionId: "newer",
        performedOn: "2026-06-02",
        sessionCreatedAt: "2026-06-02T10:00:00Z",
        line: "Stepper · 12 min · RPE 7 · Ø 142 bpm",
        notes: "easy",
        durationSeconds: 720,
        durationMinutes: 12,
        distanceKm: null,
        rpe: 7,
        avgHeartRateBpm: 142,
      },
    ]);
  });

  it("keeps numeric fields and converts logged distance to kilometres", () => {
    const history = buildCardioHistoryRows({
      entries: [{ ...entry, distanceMeters: 2500, durationSeconds: 900 }],
      sessionIdBySessionExerciseId: new Map([["se-1", "run"]]),
      sessionMetaBySessionId: new Map([
        ["run", { performedOn: "2026-06-02", createdAt: "2026-06-02T10:00:00Z" }],
      ]),
      exerciseName: "Treadmill",
    });

    assert.equal(history.rows[0]?.durationMinutes, 15);
    assert.equal(history.rows[0]?.distanceKm, 2.5);
  });

  it("keeps sessions inside the date range", () => {
    const rows = buildCardioHistoryRows({
      entries: [
        entry,
        { ...entry, sessionExerciseId: "se-2" },
      ],
      sessionIdBySessionExerciseId: new Map([
        ["se-1", "newer"],
        ["se-2", "older"],
      ]),
      sessionMetaBySessionId: new Map([
        ["newer", { performedOn: "2026-06-10", createdAt: "2026-06-10T10:00:00Z" }],
        ["older", { performedOn: "2026-06-01", createdAt: "2026-06-01T10:00:00Z" }],
      ]),
      exerciseName: "Stepper",
    }).rows;

    assert.deepEqual(
      filterCardioHistoryRows(rows, { from: "2026-06-05", to: "2026-06-12" }).map(
        (row) => row.sessionId,
      ),
      ["newer"],
    );
  });
});

describe("loadCardioHistoryRows", () => {
  it("leaves out a skipped cardio exercise", async () => {
    const history = await loadCardioHistoryRows(
      cardioHistoryClient({
        auth: { data: { user: { id: "user-1" } }, error: null },
        tables: {
          workout_session_exercises: {
            data: [
              { id: "se-1", session_id: "session-1", not_done: false },
              { id: "se-skip", session_id: "session-skip", not_done: true },
            ],
            error: null,
          },
          workout_sessions: {
            data: [
              { id: "session-1", performed_on: "2026-06-02", created_at: "2026-06-02T10:00:00Z" },
              { id: "session-skip", performed_on: "2026-06-01", created_at: "2026-06-01T10:00:00Z" },
            ],
            error: null,
          },
          workout_cardio_entries: {
            data: [
              {
                session_exercise_id: "se-1",
                duration_seconds: 720,
                distance_meters: null,
                rpe: 7,
                avg_heart_rate_bpm: 142,
                notes: "easy",
              },
              {
                session_exercise_id: "se-skip",
                duration_seconds: 600,
                distance_meters: null,
                rpe: 5,
                avg_heart_rate_bpm: null,
                notes: null,
              },
            ],
            error: null,
          },
        },
      }) as never,
      "stepper",
      "Stepper",
    );
    assert.deepEqual(
      history.rows.map((row) => row.sessionId),
      ["session-1"],
    );
  });
});
