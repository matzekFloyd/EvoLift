import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  REP_TARGET_MISMATCH_RATIONALE,
  formatSuggestionKgDelta,
  formatSuggestionRepDelta,
  suggestTargetWeight,
  suggestedRepsDirection,
  suggestionDirection,
  suggestionMatchesTarget,
} from "./target-weight-suggestion";
import { daysBefore, historySet, rawSuggest, suggest, workingSets, TODAY } from "./target-weight-suggestion-fixture";

describe("double progression", () => {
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

  it("holds the weight and the rep target when a miss still reaches the bottom", () => {
    const result = suggest(
      [...workingSets("older", 14, [8, 8], 8), ...workingSets("newer", 3, [10, 8], 10)],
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

  it("holds the weight after one session under the bottom", () => {
    const result = suggest(
      [...workingSets("older", 14, [8, 8], 8), ...workingSets("newer", 3, [10, 6], 10)],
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

  it("holds the weight when the only session is under the bottom", () => {
    const atTen = suggest(workingSets("latest", 3, [10, 8], 10), 10, null, true);
    const atBottom = suggest(workingSets("latest", 3, [6, 6], 8), 8, null, true);

    assert.deepEqual(atTen, {
      status: "suggestion",
      weightKg: 60,
      reps: 10,
      rationale: "Hold 10 reps at 60 kg until every working set hits it.",
    });
    assert.deepEqual(atBottom, {
      status: "suggestion",
      weightKg: 60,
      reps: 8,
      rationale: "Hold 8 reps at 60 kg until every working set hits it.",
    });
  });

  it("drops one weight step after two sessions under the bottom", () => {
    const result = suggest(
      [...workingSets("older", 14, [10, 6], 10), ...workingSets("newer", 3, [10, 6], 10)],
      10,
      null,
      true,
    );

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 57,
      reps: 10,
      rationale: "Previous session was under 10 reps at 60 kg.",
    });
  });
});
