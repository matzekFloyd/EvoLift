import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "vitest";
import { fileURLToPath } from "node:url";
import {
  LOG_WORKING_SET_MESSAGE,
  MIXED_LOAD_MESSAGE,
  MIXED_REPS_MESSAGE,
  NEED_TARGET_REPS_MESSAGE,
  REP_TARGET_MISMATCH_RATIONALE,
  THIN_HISTORY_MESSAGE,
  doubleProgressionEnabled,
  exerciseDoubleProgressionEnabled,
  formatPlanTargetNote,
  formatSuggestionKgDelta,
  formatSuggestionRepDelta,
  roundToLoadableKg,
  suggestTargetWeight,
  suggestedRepsDirection,
  suggestionDirection,
  suggestionMatchesTarget,
  targetSuggestionsEnabled,
  type TargetWeightHistorySet,
} from "./target-weight-suggestion";

const TODAY = "2026-10-14";

function daysBefore(days: number): string {
  const date = new Date(`${TODAY}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function historySet(overrides: Partial<TargetWeightHistorySet> = {}): TargetWeightHistorySet {
  return {
    sessionId: "session-a",
    performedOn: daysBefore(7),
    sessionCreatedAt: `${daysBefore(7)}T10:00:00Z`,
    setNumber: 1,
    reps: 8,
    loadedKg: 60,
    isWarmup: false,
    targetWeightKg: 60,
    targetReps: null,
    ...overrides,
  };
}

function rawSuggest(
  sets: TargetWeightHistorySet[],
  plannedReps: number | null = 8,
  excludeSessionId: string | null = null,
  doubleProgression = false,
  assistance = false,
) {
  return suggestTargetWeight({
    sets,
    plannedReps,
    excludeSessionId,
    today: TODAY,
    doubleProgression,
    assistance,
  });
}

function suggest(
  sets: TargetWeightHistorySet[],
  plannedReps: number | null = 8,
  excludeSessionId: string | null = null,
  doubleProgression = false,
  assistance = false,
) {
  const result = rawSuggest(sets, plannedReps, excludeSessionId, doubleProgression, assistance);
  if (result.status !== "suggestion") {
    return result;
  }
  const { previousWeightKg, previousReps, ...rest } = result;
  void previousWeightKg;
  void previousReps;
  return rest;
}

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

describe("suggestionMatchesTarget", () => {
  it("treats a rep change as not yet applied", () => {
    assert.equal(
      suggestionMatchesTarget({
        currentWeightKg: "60",
        suggestedKg: 60,
        currentReps: "10",
        suggestedReps: 12,
      }),
      false,
    );
    assert.equal(
      suggestionMatchesTarget({
        currentWeightKg: "60",
        suggestedKg: 60,
        currentReps: "12",
        suggestedReps: 12,
      }),
      true,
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

  it("does not decrease for a lighter deload", () => {
    const result = suggest([
      historySet({ sessionId: "older", performedOn: daysBefore(14), sessionCreatedAt: `${daysBefore(14)}T10:00:00Z` }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        loadedKg: 40,
        reps: 6,
        targetWeightKg: 40,
      }),
    ]);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 60,
      rationale: "Previous session was lighter than 60 kg.",
    });
  });

  it("does not suggest more than one step above the heaviest load in the window", () => {
    const result = suggest([
      historySet({
        sessionId: "heavy",
        performedOn: daysBefore(21),
        sessionCreatedAt: `${daysBefore(21)}T10:00:00Z`,
        loadedKg: 80,
        targetWeightKg: 80,
      }),
      historySet({ sessionId: "older", performedOn: daysBefore(14), sessionCreatedAt: `${daysBefore(14)}T10:00:00Z` }),
      historySet({ sessionId: "newer", performedOn: daysBefore(3), sessionCreatedAt: `${daysBefore(3)}T10:00:00Z` }),
    ]);

    assert.equal(result.status, "suggestion");
    if (result.status === "suggestion") {
      assert.equal(result.weightKg, 63);
      assert.ok(result.weightKg <= 84);
    }
  });

  it("floors a decrease at 0 kg", () => {
    const result = suggest([
      historySet({
        sessionId: "older",
        performedOn: daysBefore(14),
        sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        loadedKg: 0,
        reps: 6,
        targetWeightKg: 0,
      }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        loadedKg: 0,
        reps: 6,
        targetWeightKg: 0,
      }),
    ]);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 0,
      rationale: "Previous session missed 8 reps at 0 kg.",
    });
  });

  it("treats 0 kg as a real load when reps were logged", () => {
    const result = suggest([
      historySet({
        sessionId: "older",
        performedOn: daysBefore(14),
        sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        loadedKg: 0,
        targetWeightKg: 0,
      }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        loadedKg: 0,
        targetWeightKg: 0,
      }),
    ]);

    assert.equal(result.status, "suggestion");
    if (result.status === "suggestion") {
      assert.equal(result.weightKg, 0.5);
    }
  });

  it("still suggests from sessions older than 30 days", () => {
    const result = suggest([
      historySet({
        sessionId: "older",
        performedOn: daysBefore(45),
        sessionCreatedAt: `${daysBefore(45)}T10:00:00Z`,
      }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(31),
        sessionCreatedAt: `${daysBefore(31)}T10:00:00Z`,
      }),
    ]);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 63,
      rationale: "Last 2 sessions hit 8 reps at 60 kg.",
    });
  });

  it("ignores sessions older than 8 weeks and keeps a session on the boundary", () => {
    const tooOld = suggest([
      historySet({
        sessionId: "old",
        performedOn: daysBefore(57),
        sessionCreatedAt: `${daysBefore(57)}T10:00:00Z`,
      }),
      historySet({ sessionId: "recent", performedOn: daysBefore(3), sessionCreatedAt: `${daysBefore(3)}T10:00:00Z` }),
    ]);
    assert.deepEqual(tooOld, { status: "message", message: THIN_HISTORY_MESSAGE });

    const onBoundary = suggest([
      historySet({
        sessionId: "boundary",
        performedOn: daysBefore(56),
        sessionCreatedAt: `${daysBefore(56)}T10:00:00Z`,
      }),
      historySet({ sessionId: "recent", performedOn: daysBefore(3), sessionCreatedAt: `${daysBefore(3)}T10:00:00Z` }),
    ]);
    assert.equal(onBoundary.status, "suggestion");
    if (onBoundary.status === "suggestion") {
      assert.equal(onBoundary.weightKg, 63);
    }
  });

  it("uses only the last 3 qualifying sessions", () => {
    const result = suggest([
      historySet({
        sessionId: "oldest",
        performedOn: daysBefore(28),
        sessionCreatedAt: `${daysBefore(28)}T10:00:00Z`,
        loadedKg: 100,
        targetWeightKg: 100,
      }),
      historySet({ sessionId: "third", performedOn: daysBefore(21), sessionCreatedAt: `${daysBefore(21)}T10:00:00Z` }),
      historySet({ sessionId: "second", performedOn: daysBefore(14), sessionCreatedAt: `${daysBefore(14)}T10:00:00Z` }),
      historySet({ sessionId: "newest", performedOn: daysBefore(3), sessionCreatedAt: `${daysBefore(3)}T10:00:00Z` }),
    ]);

    assert.equal(result.status, "suggestion");
    if (result.status === "suggestion") {
      assert.equal(result.weightKg, 63);
    }
  });

  it("breaks a load tie with the later set number", () => {
    const result = suggest([
      historySet({ sessionId: "older", performedOn: daysBefore(14), sessionCreatedAt: `${daysBefore(14)}T10:00:00Z` }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        setNumber: 1,
        reps: 8,
      }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        setNumber: 2,
        reps: 5,
      }),
    ]);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 60,
      rationale: REP_TARGET_MISMATCH_RATIONALE,
    });
  });

  it("counts a hit from reps when the session stored no target weight", () => {
    const result = suggest([
      historySet({
        sessionId: "older",
        performedOn: daysBefore(14),
        sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        targetWeightKg: null,
      }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        targetWeightKg: null,
      }),
    ]);

    assert.equal(result.status, "suggestion");
    if (result.status === "suggestion") {
      assert.equal(result.weightKg, 63);
    }
  });

  it("steps up when two sessions hit the reps at the same load even if the stored target differs", () => {
    const result = rawSuggest([
      historySet({
        sessionId: "older",
        performedOn: daysBefore(14),
        sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        loadedKg: 70,
        targetWeightKg: 60,
      }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        loadedKg: 70,
        targetWeightKg: 60,
      }),
    ]);

    assert.equal(result.status, "suggestion");
    if (result.status !== "suggestion") {
      return;
    }
    assert.equal(result.weightKg, 73.5);
    assert.equal(result.reps, undefined);
    assert.equal(result.previousWeightKg, 70);
    assert.equal(result.previousReps, 8);
    assert.equal(result.rationale, "Last 2 sessions hit 8 reps at 70 kg.");
    assert.equal(suggestionDirection(result.weightKg, result.previousWeightKg), "increase");
    assert.equal(suggestedRepsDirection(result), "unchanged");
    assert.equal(formatSuggestionKgDelta(result.weightKg, result.previousWeightKg), "3.5 kg");
    assert.equal(formatSuggestionRepDelta(result.reps, result.previousReps), null);
  });

  it("holds when the last two loads differ", () => {
    const result = suggest([
      historySet({
        sessionId: "older",
        performedOn: daysBefore(14),
        sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        loadedKg: 60,
      }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        loadedKg: 70,
        targetWeightKg: 70,
      }),
    ]);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 70,
      rationale: "Recent sessions were mixed at 70 kg.",
    });
  });

  it("asks for target reps before suggesting a weight", () => {
    const result = suggest(
      [
        historySet({ sessionId: "older", performedOn: daysBefore(14), sessionCreatedAt: `${daysBefore(14)}T10:00:00Z` }),
        historySet({ sessionId: "newer", performedOn: daysBefore(3), sessionCreatedAt: `${daysBefore(3)}T10:00:00Z` }),
      ],
      null,
    );

    assert.deepEqual(result, { status: "message", message: NEED_TARGET_REPS_MESSAGE });
  });

  it("keeps the weight-only rule when double progression is off", () => {
    const result = suggest(
      [
        historySet({ sessionId: "older", performedOn: daysBefore(14), sessionCreatedAt: `${daysBefore(14)}T10:00:00Z` }),
        historySet({ sessionId: "newer", performedOn: daysBefore(3), sessionCreatedAt: `${daysBefore(3)}T10:00:00Z` }),
      ],
      8,
      null,
      false,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 63,
      rationale: "Last 2 sessions hit 8 reps at 60 kg.",
    });
  });

  it("treats loads within 0.25 kg as the same load", () => {
    const result = suggest([
      historySet({
        sessionId: "older",
        performedOn: daysBefore(14),
        sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        loadedKg: 60,
        targetWeightKg: 60,
      }),
      historySet({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        loadedKg: 60.2,
        targetWeightKg: 60.2,
      }),
    ]);

    assert.equal(result.status, "suggestion");
    if (result.status === "suggestion") {
      assert.equal(result.weightKg, 63.2);
    }
  });

  it("sizes one weight step to 5% of the last Loaded (kg)", () => {
    const cases = [
      { load: 8, up: 8.5, down: 7.5 },
      { load: 50, up: 52.5, down: 47.5 },
      { load: 120, up: 125, down: 115 },
      { load: 25, up: 26.5, down: 23.5 },
      { load: 4, up: 4.5, down: 3.5 },
      { load: 200, up: 205, down: 195 },
    ];

    for (const { load, up, down } of cases) {
      const hit = suggest(
        [
          historySet({
            sessionId: "older",
            performedOn: daysBefore(14),
            sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
            loadedKg: load,
            targetWeightKg: load,
          }),
          historySet({
            sessionId: "newer",
            performedOn: daysBefore(3),
            sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
            loadedKg: load,
            targetWeightKg: load,
          }),
        ],
        8,
      );
      const miss = suggest(
        [
          historySet({
            sessionId: "older",
            performedOn: daysBefore(14),
            sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
            loadedKg: load,
            targetWeightKg: load,
            reps: 6,
          }),
          historySet({
            sessionId: "newer",
            performedOn: daysBefore(3),
            sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
            loadedKg: load,
            targetWeightKg: load,
            reps: 6,
          }),
        ],
        8,
      );

      assert.deepEqual(hit, {
        status: "suggestion",
        weightKg: up,
        rationale: `Last 2 sessions hit 8 reps at ${load} kg.`,
      });
      assert.deepEqual(miss, {
        status: "suggestion",
        weightKg: down,
        rationale: `Previous session missed 8 reps at ${load} kg.`,
      });
    }
  });
});

describe("assisted exercises", () => {
  function assisted(overrides: Partial<TargetWeightHistorySet> = {}): TargetWeightHistorySet {
    return historySet({ loadedKg: 7, targetWeightKg: 7, ...overrides });
  }

  it("lowers assistance when the last two sessions hit the same assistance", () => {
    const result = rawSuggest(
      [
        assisted({
          sessionId: "older",
          performedOn: daysBefore(14),
          sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        }),
        assisted({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        }),
      ],
      8,
      null,
      false,
      true,
    );

    assert.equal(result.status, "suggestion");
    if (result.status !== "suggestion") {
      return;
    }
    assert.equal(result.weightKg, 6.5);
    assert.equal(result.previousWeightKg, 7);
    assert.equal(suggestionDirection(result.weightKg, result.previousWeightKg), "decrease");
    assert.equal(formatSuggestionKgDelta(result.weightKg, result.previousWeightKg), "0.5 kg");
    assert.equal(result.rationale, "Last 2 sessions hit 8 reps at 7 kg.");
  });

  it("raises assistance when the last session missed by 2 or more reps", () => {
    const result = suggest(
      [
        assisted({
          sessionId: "older",
          performedOn: daysBefore(14),
          sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        }),
        assisted({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          reps: 6,
        }),
      ],
      8,
      null,
      false,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 7.5,
      rationale: "Previous session missed 8 reps at 7 kg.",
    });
  });

  it("holds assistance when the last session is one rep short", () => {
    const result = suggest(
      [
        assisted({
          sessionId: "older",
          performedOn: daysBefore(14),
          sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        }),
        assisted({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          reps: 7,
        }),
      ],
      8,
      null,
      false,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 7,
      rationale: "Previous session was short of 8 reps at 7 kg.",
    });
  });

  it("stays unassisted when reps were hit at 0 kg", () => {
    const result = suggest(
      [
        assisted({
          sessionId: "older",
          performedOn: daysBefore(14),
          sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
          loadedKg: 0,
          targetWeightKg: 0,
        }),
        assisted({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          loadedKg: 0,
          targetWeightKg: 0,
        }),
      ],
      8,
      null,
      false,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 0,
      rationale: "Last 2 sessions hit 8 reps at 0 kg.",
    });
  });

  it("adds assistance when unassisted reps were missed", () => {
    const result = suggest(
      [
        assisted({
          sessionId: "older",
          performedOn: daysBefore(14),
          sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
          loadedKg: 0,
          targetWeightKg: 0,
          reps: 6,
        }),
        assisted({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          loadedKg: 0,
          targetWeightKg: 0,
          reps: 6,
        }),
      ],
      8,
      null,
      false,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 0.5,
      rationale: "Previous session missed 8 reps at 0 kg.",
    });
  });

  it("returns to the lower assistance after a session that used more", () => {
    const result = suggest(
      [
        assisted({
          sessionId: "older",
          performedOn: daysBefore(14),
          sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        }),
        assisted({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          loadedKg: 10,
          targetWeightKg: 10,
          reps: 6,
        }),
      ],
      8,
      null,
      false,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 7,
      rationale: "Previous session used more assistance than 7 kg.",
    });
  });

  it("uses the least assistance in a session", () => {
    const session = (sessionId: string, days: number) => [
      assisted({
        sessionId,
        performedOn: daysBefore(days),
        sessionCreatedAt: `${daysBefore(days)}T10:00:00Z`,
        setNumber: 1,
        loadedKg: 10,
        targetWeightKg: 10,
      }),
      assisted({
        sessionId,
        performedOn: daysBefore(days),
        sessionCreatedAt: `${daysBefore(days)}T10:00:00Z`,
        setNumber: 2,
        loadedKg: 7,
        targetWeightKg: 7,
      }),
    ];
    const result = suggest([...session("older", 14), ...session("newer", 3)], 8, null, false, true);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 6.5,
      rationale: "Last 2 sessions hit 8 reps at 7 kg.",
    });
  });

  it("ignores an unassisted warmup when the working sets used assistance", () => {
    const result = suggest(
      [
        assisted({
          sessionId: "older",
          performedOn: daysBefore(14),
          sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        }),
        assisted({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          setNumber: 1,
          loadedKg: 0,
          isWarmup: true,
        }),
        assisted({
          sessionId: "newer",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          setNumber: 2,
        }),
      ],
      8,
      null,
      false,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 6.5,
      rationale: "Last 2 sessions hit 8 reps at 7 kg.",
    });
  });

  it("removes assistance and resets reps after the higher rep target is hit", () => {
    const at = (sessionId: string, days: number, reps: number, targetReps: number) =>
      [reps, reps].map((setReps, index) =>
        assisted({
          sessionId,
          performedOn: daysBefore(days),
          sessionCreatedAt: `${daysBefore(days)}T10:00:00Z`,
          setNumber: index + 1,
          reps: setReps,
          targetReps,
        }),
      );
    const result = suggest(
      [...at("older", 14, 10, 10), ...at("newer", 3, 12, 12)],
      12,
      null,
      true,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 6.5,
      reps: 10,
      rationale: "Previous session hit 12 reps at 7 kg.",
    });
  });

  it("adds assistance when a working set is under the lower reps", () => {
    const older = [8, 8].map((reps, index) =>
      assisted({
        sessionId: "older",
        performedOn: daysBefore(14),
        sessionCreatedAt: `${daysBefore(14)}T10:00:00Z`,
        setNumber: index + 1,
        reps,
        targetReps: 8,
      }),
    );
    const newer = [10, 6].map((reps, index) =>
      assisted({
        sessionId: "newer",
        performedOn: daysBefore(3),
        sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        setNumber: index + 1,
        reps,
        targetReps: 10,
      }),
    );
    const result = suggest([...older, ...newer], 10, null, true, true);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 7.5,
      reps: 8,
      rationale: "Previous session was under 8 reps at 7 kg.",
    });
  });

  it("says a hit lowers assistance", () => {
    const glossary = readFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), "../app/(shell)/glossary/page.tsx"),
      "utf8",
    ).replace(/\r\n/g, "\n");
    const definition = glossary.slice(
      glossary.indexOf('term: "Suggested target"'),
      glossary.indexOf('term: "Target assistance (kg)"'),
    );

    assert.match(definition, /a hit lowers assistance/);
  });
});

describe("double progression", () => {
  function workingSets(
    sessionId: string,
    days: number,
    reps: number[],
    targetReps: number,
    loadedKg = 60,
  ): TargetWeightHistorySet[] {
    return reps.map((setReps, index) =>
      historySet({
        sessionId,
        performedOn: daysBefore(days),
        sessionCreatedAt: `${daysBefore(days)}T10:00:00Z`,
        setNumber: index + 1,
        reps: setReps,
        targetReps,
        loadedKg,
        targetWeightKg: loadedKg,
      }),
    );
  }

  it("converts the last session when the field rep target differs", () => {
    const result = rawSuggest(workingSets("latest", 3, [8, 8], 8, 100), 6, null, true);

    assert.equal(result.status, "suggestion");
    if (result.status !== "suggestion") {
      return;
    }
    assert.equal(result.weightKg, 105);
    assert.equal(result.reps, 6);
    assert.equal(result.previousReps, 8);
    assert.equal(result.previousWeightKg, 100);
    assert.equal(result.rationale, "Last session was 8 reps at 100 kg. 6 reps is about 105 kg.");
  });

  it("keeps the weight after applying a double-progression rep step", () => {
    const sets = workingSets("latest", 3, [10, 10, 10], 10);
    const before = rawSuggest(sets, 10, null, true);
    assert.equal(before.status, "suggestion");
    if (before.status !== "suggestion") {
      return;
    }
    assert.equal(before.weightKg, 60);
    assert.equal(before.reps, 12);

    const afterApply = rawSuggest(sets, 12, null, true);
    assert.equal(afterApply.status, "suggestion");
    if (afterApply.status !== "suggestion") {
      return;
    }
    assert.equal(afterApply.weightKg, 60);
    assert.equal(afterApply.reps, 12);
    assert.equal(
      suggestionMatchesTarget({
        currentWeightKg: "60",
        suggestedKg: afterApply.weightKg,
        currentReps: "12",
        suggestedReps: afterApply.reps,
      }),
      true,
    );
  });

  it("rounds a 1RM conversion to the exercise increment", () => {
    const sets = workingSets("latest", 3, [8, 8], 8, 100);
    const withDefault = suggestTargetWeight({
      sets,
      plannedReps: 6,
      today: TODAY,
      doubleProgression: true,
    });
    const withOneKg = suggestTargetWeight({
      sets,
      plannedReps: 6,
      today: TODAY,
      doubleProgression: true,
      progressionIncrementKg: 1,
    });

    assert.equal(withDefault.status, "suggestion");
    assert.equal(withOneKg.status, "suggestion");
    if (withDefault.status !== "suggestion" || withOneKg.status !== "suggestion") {
      return;
    }
    assert.equal(withDefault.weightKg, 105);
    assert.equal(withOneKg.weightKg, 106);
  });

  it("holds assistance when the field rep target differs", () => {
    const result = suggest(
      workingSets("latest", 3, [8, 8], 8, 7).map((set) => ({ ...set, targetWeightKg: 7 })),
      6,
      null,
      true,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 7,
      reps: 6,
      rationale: REP_TARGET_MISMATCH_RATIONALE,
    });
  });

  it("suggests 2 more reps at the same weight when every working set hits 10", () => {
    const result = suggest(workingSets("latest", 3, [10, 10, 10], 10), 10, null, true);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 60,
      reps: 12,
      rationale: "Previous session hit 10 reps at 60 kg.",
    });
  });

  it("does not repeat the same weight and reps after two sessions hit them", () => {
    const result = rawSuggest(
      [...workingSets("older", 14, [8, 8, 8], 8), ...workingSets("newer", 3, [8, 8, 8], 8)],
      8,
      null,
      true,
    );

    assert.equal(result.status, "suggestion");
    if (result.status !== "suggestion") {
      return;
    }
    assert.equal(result.weightKg, 60);
    assert.equal(result.reps, 10);
    assert.equal(result.previousWeightKg, 60);
    assert.equal(result.previousReps, 8);
    assert.equal(suggestionDirection(result.weightKg, result.previousWeightKg), "unchanged");
    assert.equal(suggestedRepsDirection(result), "increase");
    assert.equal(formatSuggestionRepDelta(result.reps, result.previousReps), "2 reps");
    assert.equal(formatSuggestionKgDelta(result.weightKg, result.previousWeightKg), null);
  });

  it("marks a weight increase and a rep reset when the higher target is hit", () => {
    const result = rawSuggest(
      [...workingSets("older", 14, [10, 10], 10), ...workingSets("newer", 3, [12, 12], 12)],
      12,
      null,
      true,
    );

    assert.equal(result.status, "suggestion");
    if (result.status !== "suggestion") {
      return;
    }
    assert.equal(suggestionDirection(result.weightKg, result.previousWeightKg), "increase");
    assert.equal(suggestedRepsDirection(result), "decrease");
    assert.equal(formatSuggestionKgDelta(result.weightKg, result.previousWeightKg), "3 kg");
    assert.equal(formatSuggestionRepDelta(result.reps, result.previousReps), "2 reps");
  });

  it("adds weight and resets reps after the higher rep target is hit", () => {
    const result = suggest(
      [
        ...workingSets("older", 14, [10, 10], 10),
        ...workingSets("newer", 3, [12, 12], 12),
      ],
      12,
      null,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 63,
      reps: 10,
      rationale: "Previous session hit 12 reps at 60 kg.",
    });
  });

  it("adds the saved increment once the upper rep target is hit", () => {
    const sets = [
      ...workingSets("older", 14, [10, 10], 10),
      ...workingSets("newer", 3, [12, 12], 12),
    ];
    const result = suggestTargetWeight({
      sets,
      plannedReps: 12,
      today: TODAY,
      doubleProgression: true,
      progressionIncrementKg: 1,
    });

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 61,
      reps: 10,
      rationale: "Previous session hit 12 reps at 60 kg.",
      previousWeightKg: 60,
      previousReps: 12,
    });
  });

  it("starts the rep step again after the weight increase", () => {
    const result = suggest(
      [
        ...workingSets("first", 21, [10, 10], 10, 60),
        ...workingSets("second", 14, [12, 12], 12, 60),
        ...workingSets("third", 3, [10, 10], 10, 63),
      ],
      10,
      null,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 63,
      reps: 12,
      rationale: "Previous session hit 10 reps at 63 kg.",
    });
  });

  it("holds the rep target when one working set is one rep short", () => {
    const result = suggest(workingSets("latest", 3, [10, 10, 9], 10), 10, null, true);

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 60,
      reps: 10,
      rationale: "Hold 10 reps at 60 kg until every working set hits it.",
    });
  });

  it("holds the latest target on a 1-rep miss even when the bottom is lower", () => {
    const result = suggest(
      [...workingSets("older", 14, [8, 8], 8), ...workingSets("newer", 3, [10, 9], 10)],
      10,
      null,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 60,
      reps: 10,
      rationale: "Hold 10 reps at 60 kg until every working set hits it.",
    });
  });

  it("suggests the bottom at the same weight when a 2-rep miss still reaches it", () => {
    const result = suggest(
      [...workingSets("older", 14, [8, 8], 8), ...workingSets("newer", 3, [10, 8], 10)],
      10,
      null,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 60,
      reps: 8,
      rationale: "Previous session reached 8 reps at 60 kg.",
    });
  });

  it("drops one weight step and uses the bottom when a working set is under it", () => {
    const result = suggest(
      [...workingSets("older", 14, [8, 8], 8), ...workingSets("newer", 3, [10, 6], 10)],
      10,
      null,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 57,
      reps: 8,
      rationale: "Previous session was under 8 reps at 60 kg.",
    });
  });

  it("drops one weight step and keeps the reps when the target is already the bottom", () => {
    const atTen = suggest(workingSets("latest", 3, [10, 8], 10), 10, null, true);
    const atBottom = suggest(workingSets("latest", 3, [6, 6], 8), 8, null, true);

    assert.deepEqual(atTen, {
      status: "suggestion",
      weightKg: 57,
      reps: 10,
      rationale: "Previous session was under 10 reps at 60 kg.",
    });
    assert.deepEqual(atBottom, {
      status: "suggestion",
      weightKg: 57,
      reps: 8,
      rationale: "Previous session was under 8 reps at 60 kg.",
    });
  });

  it("adds and removes the same load-sized step", () => {
    const up = suggest(
      [...workingSets("older", 14, [8, 8], 8, 120), ...workingSets("newer", 3, [10, 10], 10, 120)],
      10,
      null,
      true,
    );
    const down = suggest(
      [...workingSets("older", 14, [8, 8], 8, 8), ...workingSets("newer", 3, [6], 10, 8)],
      10,
      null,
      true,
    );

    assert.deepEqual(up, {
      status: "suggestion",
      weightKg: 125,
      reps: 8,
      rationale: "Previous session hit 10 reps at 120 kg.",
    });
    assert.deepEqual(down, {
      status: "suggestion",
      weightKg: 7.5,
      reps: 8,
      rationale: "Previous session was under 8 reps at 8 kg.",
    });
  });

  it("ignores a heavier warmup when the working sets hit", () => {
    const result = suggest(
      [
        historySet({
          sessionId: "latest",
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
          setNumber: 1,
          reps: 5,
          loadedKg: 100,
          isWarmup: true,
          targetReps: 10,
        }),
        ...workingSets("latest", 3, [10, 10], 10),
      ],
      10,
      null,
      true,
    );

    assert.equal(result.status, "suggestion");
    if (result.status === "suggestion") {
      assert.equal(result.reps, 12);
      assert.equal(result.weightKg, 60);
    }
  });

  it("does not suggest a target when the last session mixed loads", () => {
    const result = suggest(
      [
        historySet({
          sessionId: "latest",
          setNumber: 1,
          reps: 10,
          loadedKg: 60,
          targetReps: 10,
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        }),
        historySet({
          sessionId: "latest",
          setNumber: 2,
          reps: 10,
          loadedKg: 70,
          targetReps: 10,
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        }),
      ],
      10,
      null,
      true,
    );

    assert.deepEqual(result, { status: "message", message: MIXED_LOAD_MESSAGE });
  });

  it("does not suggest a target when working sets do not share a rep target", () => {
    const result = suggest(
      [
        historySet({
          sessionId: "latest",
          setNumber: 1,
          reps: 10,
          targetReps: 10,
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        }),
        historySet({
          sessionId: "latest",
          setNumber: 2,
          reps: 8,
          targetReps: 8,
          performedOn: daysBefore(3),
          sessionCreatedAt: `${daysBefore(3)}T10:00:00Z`,
        }),
      ],
      10,
      null,
      true,
    );

    assert.deepEqual(result, { status: "message", message: MIXED_REPS_MESSAGE });
  });

  it("describes the downward step in the glossary", () => {
    const glossary = readFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), "../app/(shell)/glossary/page.tsx"),
      "utf8",
    ).replace(/\r\n/g, "\n");
    const definition = glossary.slice(
      glossary.indexOf('term: "Double progression"'),
      glossary.indexOf('term: "Exercise"'),
    );

    assert.match(definition, /reaches the lower reps/);
    assert.match(definition, /uses those reps at the same weight/);
    assert.match(definition, /under the lower reps/);
    assert.match(definition, /drops the weight and uses the lower reps/);
    assert.match(definition, /removes assistance after the higher target/);
    assert.match(definition, /adds assistance when a working set is under the lower reps/);
  });

  it("steps one rep toward a plan range and adds weight after the upper bound", () => {
    const range = { min: 10, max: 12 };
    const atTen = suggestTargetWeight({
      sets: workingSets("latest", 3, [10, 10, 10], 10),
      plannedReps: 10,
      today: TODAY,
      doubleProgression: true,
      repRange: range,
    });
    const atEleven = suggestTargetWeight({
      sets: workingSets("latest", 3, [11, 11, 11], 11),
      plannedReps: 11,
      today: TODAY,
      doubleProgression: true,
      repRange: range,
    });
    const atTwelve = suggestTargetWeight({
      sets: workingSets("latest", 3, [12, 12, 12], 12),
      plannedReps: 12,
      today: TODAY,
      doubleProgression: true,
      repRange: range,
    });
    const equalBounds = suggestTargetWeight({
      sets: workingSets("latest", 3, [10, 10, 10], 10),
      plannedReps: 10,
      today: TODAY,
      doubleProgression: true,
      repRange: { min: 10, max: 10 },
    });

    assert.equal(atTen.status, "suggestion");
    assert.equal(atEleven.status, "suggestion");
    assert.equal(atTwelve.status, "suggestion");
    assert.equal(equalBounds.status, "suggestion");
    if (
      atTen.status !== "suggestion" ||
      atEleven.status !== "suggestion" ||
      atTwelve.status !== "suggestion" ||
      equalBounds.status !== "suggestion"
    ) {
      return;
    }
    assert.equal(atTen.weightKg, 60);
    assert.equal(atTen.reps, 11);
    assert.equal(atEleven.weightKg, 60);
    assert.equal(atEleven.reps, 12);
    assert.equal(atTwelve.weightKg, 63);
    assert.equal(atTwelve.reps, 10);
    assert.equal(equalBounds.weightKg, 63);
    assert.equal(equalBounds.reps, 10);
  });

  it("still asks for a logged working set when history is empty", () => {
    const result = suggest([], 10, null, true);
    assert.deepEqual(result, { status: "message", message: LOG_WORKING_SET_MESSAGE });
  });

  it("ignores sessions older than 8 weeks", () => {
    const result = suggest(workingSets("old", 57, [10, 10], 10), 10, null, true);
    assert.deepEqual(result, { status: "message", message: THIN_HISTORY_MESSAGE });
  });
});

describe("roundToLoadableKg", () => {
  it("snaps to 2.5 kg by default", () => {
    assert.equal(roundToLoadableKg(57.14), 57.5);
    assert.equal(roundToLoadableKg(105.56), 105);
    assert.equal(roundToLoadableKg(102.78), 102.5);
  });

  it("uses the saved progression increment when set", () => {
    assert.equal(roundToLoadableKg(105.56, 1), 106);
    assert.equal(roundToLoadableKg(57.14, 1), 57);
  });
});

describe("formatPlanTargetNote", () => {
  it("returns null when the plan already matches the suggestion", () => {
    assert.equal(
      formatPlanTargetNote({
        suggestedWeightKg: 60,
        suggestedReps: 10,
        planWeightKg: 60,
        planReps: 10,
      }),
      null,
    );
  });

  it("shows the plan reps when the suggestion adds a double-progression step", () => {
    assert.equal(
      formatPlanTargetNote({
        suggestedWeightKg: 60,
        suggestedReps: 12,
        planWeightKg: 60,
        planReps: 10,
      }),
      "Plan 10 reps",
    );
  });

  it("shows the plan range when the suggestion sits inside it", () => {
    assert.equal(
      formatPlanTargetNote({
        suggestedWeightKg: 60,
        suggestedReps: 11,
        planWeightKg: 60,
        planReps: 10,
        planRepsMax: 12,
      }),
      "Plan 10–12",
    );
  });

  it("shows weight and reps when both differ", () => {
    assert.equal(
      formatPlanTargetNote({
        suggestedWeightKg: 105,
        suggestedReps: 6,
        planWeightKg: 100,
        planReps: 8,
      }),
      "Plan 100 kg · 8 reps",
    );
  });
});
