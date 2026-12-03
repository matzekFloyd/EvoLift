import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  isSymmetricPlateLoadKg,
  loadEquipmentFromSlug,
  snapLoadableKg,
  stepEquipmentKg,
} from "./loadable-weight";

describe("loadEquipmentFromSlug", () => {
  it("reads dumbbell, cable, plate-loaded, and barbell slugs", () => {
    assert.equal(loadEquipmentFromSlug("dumbbell-bench-press"), "dumbbell");
    assert.equal(loadEquipmentFromSlug("bent-over-reverse-dumbbell-flye"), "dumbbell");
    assert.equal(loadEquipmentFromSlug("cable-curl"), "cable");
    assert.equal(loadEquipmentFromSlug("single-arm-cable-curl"), "cable");
    assert.equal(loadEquipmentFromSlug("plate-loaded-chest-press"), "plate");
    assert.equal(loadEquipmentFromSlug("barbell-bench-press"), "barbell");
    assert.equal(loadEquipmentFromSlug("back-squat"), "barbell");
    assert.equal(loadEquipmentFromSlug("deadlift"), "barbell");
    assert.equal(loadEquipmentFromSlug("overhead-press"), "barbell");
    assert.equal(loadEquipmentFromSlug("ez-bar-curl"), "barbell");
    assert.equal(loadEquipmentFromSlug("trap-bar-deadlift"), "barbell");
    assert.equal(loadEquipmentFromSlug("leg-press"), "other");
    assert.equal(loadEquipmentFromSlug("assisted-dip"), "other");
    assert.equal(loadEquipmentFromSlug(null), "other");
  });
});

describe("stepEquipmentKg", () => {
  it("uses 1 kg dumbbell steps through 10 kg and 2 kg steps after that", () => {
    assert.equal(stepEquipmentKg(8, 1, "dumbbell"), 9);
    assert.equal(stepEquipmentKg(10, 1, "dumbbell"), 12);
    assert.equal(stepEquipmentKg(12, -1, "dumbbell"), 10);
    assert.equal(stepEquipmentKg(10, -1, "dumbbell"), 9);
    assert.equal(stepEquipmentKg(50, 1, "dumbbell"), 52);
    assert.equal(stepEquipmentKg(52, 1, "dumbbell"), 54);
  });

  it("steps a cable by 2.5 kg", () => {
    assert.equal(stepEquipmentKg(40, 1, "cable"), 42.5);
    assert.equal(stepEquipmentKg(42.5, -1, "cable"), 40);
  });

  it("leaves barbell and other equipment on the percentage step", () => {
    assert.equal(stepEquipmentKg(60, 1, "barbell"), null);
    assert.equal(stepEquipmentKg(60, 1, "plate"), null);
    assert.equal(stepEquipmentKg(60, 1, "other"), null);
  });
});

describe("snapLoadableKg", () => {
  it("rejects 0.5 kg and 1.5 kg plate totals and keeps the bar out of the stack", () => {
    assert.equal(isSymmetricPlateLoadKg(0.5), false);
    assert.equal(isSymmetricPlateLoadKg(1.5), false);
    assert.equal(isSymmetricPlateLoadKg(1), true);
    assert.equal(isSymmetricPlateLoadKg(2.5), true);
    assert.equal(isSymmetricPlateLoadKg(3), true);
    assert.equal(snapLoadableKg(0.5, { equipment: "barbell", baseWeightKg: 20 }), 1);
    assert.equal(snapLoadableKg(40.2, { equipment: "barbell", baseWeightKg: 20 }), 40);
    assert.equal(snapLoadableKg(40.2, { equipment: "plate", baseWeightKg: 10 }), 40);
  });
});
