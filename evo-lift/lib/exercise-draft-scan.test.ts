import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { exerciseDraftScan } from "./exercise-draft-scan";

describe("exercise draft scan", () => {
  it("leads with the lift and lists targets in form order", () => {
    const scan = exerciseDraftScan({
      label: "Barbell Back Squat",
      baseWeightKg: "20",
      targetSets: "4",
      targetWeightKg: "80",
      targetReps: "5",
      usesAssistance: false,
    });
    assert.equal(scan.name, "Barbell Back Squat");
    assert.equal(scan.details, "Base weight 20 kg, 4 sets, Target weight 80 kg, 5 reps");
  });

  it("names assistance instead of target weight and skips base weight", () => {
    const scan = exerciseDraftScan({
      label: "Assisted pull-up",
      baseWeightKg: "20",
      targetSets: "3",
      targetWeightKg: "15",
      targetReps: "8",
      usesAssistance: true,
    });
    assert.equal(scan.details, "3 sets, Target assistance 15 kg, 8 reps");
  });

  it("shows a rep range when the upper bound is higher", () => {
    const scan = exerciseDraftScan({
      label: "Barbell Back Squat",
      baseWeightKg: "",
      targetSets: "3",
      targetWeightKg: "",
      targetReps: "10",
      targetRepsMax: "12",
      usesAssistance: false,
    });
    assert.equal(scan.details, "3 sets, 10–12 reps");
  });

  it("uses Exercise when no lift is chosen and omits blank targets", () => {
    const scan = exerciseDraftScan({
      label: "  ",
      baseWeightKg: "",
      targetSets: "",
      targetWeightKg: "",
      targetReps: "5",
      usesAssistance: false,
    });
    assert.equal(scan.name, "Exercise");
    assert.equal(scan.details, "5 reps");
  });

  it("marks cardio without strength targets", () => {
    const scan = exerciseDraftScan({
      label: "Stepper",
      baseWeightKg: "20",
      targetSets: "3",
      targetWeightKg: "60",
      targetReps: "8",
      usesAssistance: false,
      cardio: true,
    });
    assert.equal(scan.name, "Stepper");
    assert.equal(scan.details, "Cardio");
  });

  it("shows a cardio target duration on a collapsed row", () => {
    const scan = exerciseDraftScan({
      label: "Treadmill",
      baseWeightKg: "",
      targetSets: "",
      targetWeightKg: "",
      targetReps: "",
      usesAssistance: false,
      cardio: true,
      targetDurationMinutes: "12",
    });
    assert.equal(scan.details, "Target 12 min");
  });
});
