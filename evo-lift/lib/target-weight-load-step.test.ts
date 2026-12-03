import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  roundToLoadableKg,
  suggestTargetWeight,
  type TargetWeightHistorySet,
} from "./target-weight-suggestion";
import { daysBefore, historySet, suggest, TODAY } from "./target-weight-suggestion-fixture";

describe("suggestTargetWeight", () => {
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

  it("snaps a dumbbell to the rack, including above 10 kg", () => {
    assert.equal(roundToLoadableKg(8.4, null, "dumbbell"), 8);
    assert.equal(roundToLoadableKg(8.6, null, "dumbbell"), 9);
    assert.equal(roundToLoadableKg(10.4, null, "dumbbell"), 10);
    assert.equal(roundToLoadableKg(11, null, "dumbbell"), 12);
    assert.equal(roundToLoadableKg(51, null, "dumbbell"), 52);
  });

  it("snaps a barbell or plate-loaded load to a symmetric plate pair", () => {
    assert.equal(roundToLoadableKg(0.5, null, "barbell"), 1);
    assert.equal(roundToLoadableKg(1.5, null, "plate"), 2);
    assert.equal(roundToLoadableKg(57.14, null, "barbell"), 57);
    assert.equal(roundToLoadableKg(105.56, null, "barbell"), 105.5);
    assert.equal(roundToLoadableKg(40.2, null, "plate"), 40);
  });

  it("snaps a cable load to 2.5 kg", () => {
    assert.equal(roundToLoadableKg(21.1, null, "cable"), 20);
    assert.equal(roundToLoadableKg(21.3, null, "cable"), 22.5);
    assert.equal(roundToLoadableKg(104, null, "cable"), 105);
  });

  it("lets a saved increment replace the equipment scale", () => {
    assert.equal(roundToLoadableKg(10.4, 1, "dumbbell"), 10);
    assert.equal(roundToLoadableKg(11.2, 1, "barbell"), 11);
    assert.equal(roundToLoadableKg(21.3, 1, "cable"), 21);
  });
});

describe("equipment load steps", () => {
  function hitSessions(loadedKg: number): TargetWeightHistorySet[] {
    return [14, 3].map((days) =>
      historySet({
        sessionId: `session-${days}`,
        performedOn: daysBefore(days),
        sessionCreatedAt: `${daysBefore(days)}T10:00:00Z`,
        reps: 8,
        loadedKg,
        targetWeightKg: loadedKg,
        targetReps: 8,
      }),
    );
  }

  it("steps a dumbbell by 1 kg up to 10 kg and by 2 kg from there", () => {
    const below = suggestTargetWeight({
      sets: hitSessions(8),
      plannedReps: 8,
      today: TODAY,
      equipment: "dumbbell",
    });
    const atTen = suggestTargetWeight({
      sets: hitSessions(10),
      plannedReps: 8,
      today: TODAY,
      equipment: "dumbbell",
    });
    const aboveFifty = suggestTargetWeight({
      sets: hitSessions(50),
      plannedReps: 8,
      today: TODAY,
      equipment: "dumbbell",
    });

    assert.equal(below.status, "suggestion");
    assert.equal(atTen.status, "suggestion");
    assert.equal(aboveFifty.status, "suggestion");
    if (below.status !== "suggestion" || atTen.status !== "suggestion" || aboveFifty.status !== "suggestion") {
      return;
    }
    assert.equal(below.weightKg, 9);
    assert.equal(atTen.weightKg, 12);
    assert.equal(aboveFifty.weightKg, 52);
  });

  it("steps a cable by 2.5 kg", () => {
    const result = suggestTargetWeight({
      sets: hitSessions(40),
      plannedReps: 8,
      today: TODAY,
      equipment: "cable",
    });

    assert.equal(result.status, "suggestion");
    if (result.status !== "suggestion") {
      return;
    }
    assert.equal(result.weightKg, 42.5);
  });

  it("keeps a barbell increase on a symmetric plate total", () => {
    const result = suggestTargetWeight({
      sets: hitSessions(1),
      plannedReps: 8,
      today: TODAY,
      equipment: "barbell",
    });

    assert.equal(result.status, "suggestion");
    if (result.status !== "suggestion") {
      return;
    }
    assert.notEqual(result.weightKg, 0.5);
    assert.notEqual(result.weightKg, 1.5);
    assert.equal(result.weightKg, 2);
  });

  it("converts a new rep target onto the equipment scale", () => {
    const sets = hitSessions(24).slice(0, 1);
    const barbell = suggestTargetWeight({
      sets,
      plannedReps: 6,
      today: TODAY,
      doubleProgression: true,
      equipment: "barbell",
    });
    const plate = suggestTargetWeight({
      sets,
      plannedReps: 6,
      today: TODAY,
      doubleProgression: true,
      equipment: "plate",
    });
    const dumbbell = suggestTargetWeight({
      sets,
      plannedReps: 6,
      today: TODAY,
      doubleProgression: true,
      equipment: "dumbbell",
    });
    const cable = suggestTargetWeight({
      sets,
      plannedReps: 6,
      today: TODAY,
      doubleProgression: true,
      equipment: "cable",
    });

    assert.equal(barbell.status, "suggestion");
    assert.equal(plate.status, "suggestion");
    assert.equal(dumbbell.status, "suggestion");
    assert.equal(cable.status, "suggestion");
    if (
      barbell.status !== "suggestion" ||
      plate.status !== "suggestion" ||
      dumbbell.status !== "suggestion" ||
      cable.status !== "suggestion"
    ) {
      return;
    }
    assert.equal(barbell.weightKg, 25.5);
    assert.equal(plate.weightKg, 25.5);
    assert.equal(dumbbell.weightKg, 26);
    assert.equal(cable.weightKg, 25);
  });

  it("lets a saved increment replace the dumbbell rack", () => {
    const sets = hitSessions(10);
    const rack = suggestTargetWeight({
      sets,
      plannedReps: 8,
      today: TODAY,
      equipment: "dumbbell",
    });
    const saved = suggestTargetWeight({
      sets,
      plannedReps: 8,
      today: TODAY,
      equipment: "dumbbell",
      progressionIncrementKg: 1,
    });

    assert.equal(rack.status, "suggestion");
    assert.equal(saved.status, "suggestion");
    if (rack.status !== "suggestion" || saved.status !== "suggestion") {
      return;
    }
    assert.equal(rack.weightKg, 12);
    assert.equal(saved.weightKg, 11);
  });
});
