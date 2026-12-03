import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  LOG_WORKING_SET_MESSAGE,
  NEED_TARGET_REPS_MESSAGE,
  REP_TARGET_MISMATCH_RATIONALE,
  THIN_HISTORY_MESSAGE,
  doubleProgressionEnabled,
  exerciseDoubleProgressionEnabled,
  targetSuggestionsEnabled,
} from "./target-weight-suggestion";
import { daysBefore, historySet, suggest } from "./target-weight-suggestion-fixture";

describe("targetSuggestionsEnabled", () => {
  it("stays on unless the account turns it off", () => {
    assert.equal(targetSuggestionsEnabled(undefined), true);
    assert.equal(targetSuggestionsEnabled(true), true);
    assert.equal(targetSuggestionsEnabled(false), false);
  });
});

describe("doubleProgressionEnabled", () => {
  it("stays off unless the account turns it on", () => {
    assert.equal(doubleProgressionEnabled(undefined), false);
    assert.equal(doubleProgressionEnabled(null), false);
    assert.equal(doubleProgressionEnabled(false), false);
    assert.equal(doubleProgressionEnabled(true), true);
  });
});

describe("exerciseDoubleProgressionEnabled", () => {
  it("follows the account switch when the exercise does not choose", () => {
    assert.equal(
      exerciseDoubleProgressionEnabled({ accountEnabled: false, exerciseOverride: null }),
      false,
    );
    assert.equal(
      exerciseDoubleProgressionEnabled({ accountEnabled: true, exerciseOverride: undefined }),
      true,
    );
  });

  it("lets one exercise turn double progression on or off", () => {
    assert.equal(
      exerciseDoubleProgressionEnabled({ accountEnabled: false, exerciseOverride: true }),
      true,
    );
    assert.equal(
      exerciseDoubleProgressionEnabled({ accountEnabled: true, exerciseOverride: false }),
      false,
    );
  });
});

describe("suggestTargetWeight", () => {
  it("increases by one step when the last two sessions hit the same load", () => {
    const result = suggest([
      historySet({ sessionId: "older", performedOn: daysBefore(14), sessionCreatedAt: `${daysBefore(14)}T10:00:00Z` }),
      historySet({ sessionId: "newer", performedOn: daysBefore(3), sessionCreatedAt: `${daysBefore(3)}T10:00:00Z` }),
    ]);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 63,
      rationale: "Last 2 sessions hit 8 reps at 60 kg.",
    });
  });

  it("holds and says so when the last session is one rep short", () => {
    const result = suggest([
      historySet({
        sessionId: "older",
        performedOn: daysBefore(14),
        sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        reps: 8,
      }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        reps: 7,
      }),
    ]);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 60,
      rationale: "Previous session was short of 8 reps at 60 kg.",
    });
  });

  it("decreases by one step when the last session missed by 2 or more reps", () => {
    const result = suggest([
      historySet({ sessionId: "older", performedOn: daysBefore(14), sessionCreatedAt: `${daysBefore(14)}T10:00:00Z` }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        reps: 6,
      }),
    ]);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 57,
      rationale: "Previous session missed 8 reps at 60 kg.",
    });
  });

  it("returns no suggestion when fewer than two sessions qualify", () => {
    const result = suggest([historySet()]);
    assert.deepEqual(result, { status: "message", message: THIN_HISTORY_MESSAGE });
  });

  it("asks for a logged working set when history is empty", () => {
    const result = suggest([]);
    assert.deepEqual(result, { status: "message", message: LOG_WORKING_SET_MESSAGE });
  });

  it("ignores warmups and does not let a heavier warmup set the load", () => {
    const result = suggest([
      historySet({
        sessionId: "warmup-only",
        performedOn: daysBefore(21),
        sessionCreatedAt: `${daysBefore(21)}T10:00:00Z`,
        loadedKg: 100,
        isWarmup: true,
      }),
      historySet({
        sessionId: "older",
        performedOn: daysBefore(14),
        sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        setNumber: 1,
        loadedKg: 100,
        isWarmup: true,
      }),
      historySet({
        sessionId: "older",
        performedOn: daysBefore(14),
        sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        setNumber: 2,
        loadedKg: 60,
      }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
      }),
    ]);

    assert.equal(result.status, "suggestion");
    if (result.status === "suggestion") {
      assert.equal(result.weightKg, 63);
    }
  });

  it("ignores null loads", () => {
    const result = suggest([
      historySet({
        sessionId: "null-only",
        performedOn: daysBefore(21),
        sessionCreatedAt: `${daysBefore(21)}T10:00:00Z`,
        loadedKg: null,
        reps: 12,
      }),
      historySet({ sessionId: "only-real", performedOn: daysBefore(3), sessionCreatedAt: `${daysBefore(3)}T10:00:00Z` }),
    ]);

    assert.deepEqual(result, { status: "message", message: THIN_HISTORY_MESSAGE });
  });

  it("excludes the session currently being edited", () => {
    const result = suggest(
      [
        historySet({ sessionId: "older", performedOn: daysBefore(14), sessionCreatedAt: `${daysBefore(14)}T10:00:00Z` }),
        historySet({ sessionId: "newer", performedOn: daysBefore(7), sessionCreatedAt: `${daysBefore(7)}T10:00:00Z` }),
        historySet({
          sessionId: "current",
          performedOn: daysBefore(0),
          sessionCreatedAt: `${daysBefore(0)}T10:00:00Z`,
          loadedKg: 100,
          reps: 1,
          targetWeightKg: 100,
        }),
      ],
      8,
      "current",
    );

    assert.equal(result.status, "suggestion");
    if (result.status === "suggestion") {
      assert.equal(result.weightKg, 63);
    }
  });

  it("converts a stored rep target through the last session's estimated 1RM", () => {
    const result = suggest(
      [
        historySet({
          sessionId: "older",
          performedOn: daysBefore(14),
          sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
          loadedKg: 100,
          reps: 8,
          targetReps: 8,
          targetWeightKg: 100,
        }),
        historySet({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          loadedKg: 100,
          reps: 8,
          targetReps: 8,
          targetWeightKg: 100,
        }),
      ],
      6,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 105,
      rationale: "Last session was 8 reps at 100 kg. 6 reps is about 105 kg.",
    });
  });

  it("converts from one session when that session stored a different rep target", () => {
    const result = suggest(
      [
        historySet({
          sessionId: "only",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          loadedKg: 100,
          reps: 7,
          targetReps: 8,
          targetWeightKg: 100,
        }),
      ],
      6,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 102.5,
      rationale: "Last session was 7 reps at 100 kg. 6 reps is about 102.5 kg.",
    });
  });

  it("steps up from sessions logged at the new rep target and leaves the old target out", () => {
    const at = (sessionId: string, days: number, targetReps: number, reps: number) =>
      historySet({
        sessionId,
        performedOn: daysBefore(days),
        sessionCreatedAt: `${daysBefore(days)}T10:00:00Z`,
        loadedKg: 100,
        reps,
        targetReps,
        targetWeightKg: 100,
      });
    const result = suggest([at("old", 21, 8, 8), at("middle", 14, 6, 6), at("new", 3, 6, 6)], 6);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 105,
      rationale: "Last 2 sessions hit 6 reps at 100 kg.",
    });
  });

  it("does not treat one session at the new target plus an older target as two hits", () => {
    const result = suggest(
      [
        historySet({
          sessionId: "old",
          performedOn: daysBefore(14),
          sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
          loadedKg: 100,
          reps: 8,
          targetReps: 8,
          targetWeightKg: 100,
        }),
        historySet({
          sessionId: "new",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          loadedKg: 100,
          reps: 6,
          targetReps: 6,
          targetWeightKg: 100,
        }),
      ],
      6,
    );

    assert.deepEqual(result, { status: "message", message: THIN_HISTORY_MESSAGE });
  });

  it("keeps a miss against the stored target when the logged reps are short", () => {
    const result = suggest(
      [
        historySet({
          sessionId: "older",
          performedOn: daysBefore(14),
          sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
          loadedKg: 100,
          reps: 8,
          targetReps: 8,
          targetWeightKg: 100,
        }),
        historySet({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          loadedKg: 100,
          reps: 6,
          targetReps: 8,
          targetWeightKg: 100,
        }),
      ],
      8,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 95,
      rationale: "Previous session missed 8 reps at 100 kg.",
    });
  });

  it("holds assistance when the stored rep target changes", () => {
    const result = suggest(
      [
        historySet({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          loadedKg: 7,
          reps: 8,
          targetReps: 8,
          targetWeightKg: 7,
        }),
      ],
      6,
      null,
      false,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 7,
      rationale: REP_TARGET_MISMATCH_RATIONALE,
    });
  });

  it("holds when the planned reps differ from the reference set by more than 2", () => {
    const result = suggest(
      [
        historySet({
          sessionId: "older",
          performedOn: daysBefore(14),
          sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
          reps: 5,
        }),
        historySet({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          reps: 5,
        }),
      ],
      8,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 60,
      rationale: REP_TARGET_MISMATCH_RATIONALE,
    });
  });
});
