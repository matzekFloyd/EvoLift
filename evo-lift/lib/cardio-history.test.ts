import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { buildCardioHistoryRows } from "./cardio-history";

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
        line: "Stepper · 12 min · RPE 7 · Ø 142 bpm",
        notes: "easy",
      },
    ]);
  });
});
