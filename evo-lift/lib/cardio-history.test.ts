import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { buildCardioHistoryRows, filterCardioHistoryRows } from "./cardio-history";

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
