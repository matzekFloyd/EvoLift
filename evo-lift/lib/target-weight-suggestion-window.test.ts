import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  NEED_TARGET_REPS_MESSAGE,
  REP_TARGET_MISMATCH_RATIONALE,
  THIN_HISTORY_MESSAGE,
  formatSuggestionKgDelta,
  formatSuggestionRepDelta,
  suggestedRepsDirection,
  suggestionDirection,
} from "./target-weight-suggestion";
import { daysBefore, historySet, rawSuggest, suggest } from "./target-weight-suggestion-fixture";

describe("suggestTargetWeight", () => {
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

});
