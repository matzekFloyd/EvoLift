import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { formatPlanTargetNote, suggestionMatchesTarget } from "./target-weight-suggestion";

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
