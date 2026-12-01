import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  classifyExrxLift,
  exrxLevelFromAverage,
  exrxLevelProgressScore,
  exrxLevelScore,
  EXRX_STANDARDS_URL,
  exrxTableUrl,
  isPublicStandardLift,
} from "./strength-standards";

describe("ExRx standards", () => {
  it("recognizes the four published lifts", () => {
    assert.equal(isPublicStandardLift("deadlift"), true);
    assert.equal(isPublicStandardLift("ez-bar-curl"), false);
    assert.match(exrxTableUrl("back-squat") ?? "", /exrx\.net/);
    assert.equal(exrxTableUrl("ez-bar-curl"), null);
    assert.equal(EXRX_STANDARDS_URL, "https://exrx.net/Testing/WeightLifting/StrengthStandards");
  });

  it("places a 75 kg male squat on the published row", () => {
    assert.equal(classifyExrxLift("back-squat", 49, "male", 75), "Under the untrained mark");
    assert.equal(classifyExrxLift("back-squat", 50, "male", 75), "Untrained");
    assert.equal(classifyExrxLift("back-squat", 92.5, "male", 75), "Novice");
    assert.equal(classifyExrxLift("back-squat", 112.5, "male", 75), "Intermediate");
    assert.equal(classifyExrxLift("back-squat", 155, "male", 75), "Advanced");
    assert.equal(classifyExrxLift("back-squat", 202.5, "male", 75), "Elite");
  });

  it("uses the women's table and the open bodyweight class", () => {
    assert.equal(classifyExrxLift("back-squat", 20, "female", 44), "Untrained");
    assert.equal(classifyExrxLift("back-squat", 20, "male", 44), "Under the untrained mark");
    assert.equal(classifyExrxLift("back-squat", 70, "male", 200), "Untrained");
  });

  it("numbers the levels from under the untrained mark up to elite", () => {
    assert.equal(exrxLevelScore("Under the untrained mark"), 0);
    assert.equal(exrxLevelScore("Untrained"), 1);
    assert.equal(exrxLevelScore("Elite"), 5);
    assert.equal(exrxLevelFromAverage(1), "Untrained");
    assert.equal(exrxLevelFromAverage(1.25), "Untrained");
    assert.equal(exrxLevelFromAverage(1.999), "Untrained");
    assert.equal(exrxLevelFromAverage(2), "Novice");
    assert.equal(exrxLevelFromAverage(2.5), "Novice");
    assert.equal(exrxLevelFromAverage(3.666), "Intermediate");
    assert.equal(exrxLevelFromAverage(5), "Elite");
    assert.equal(exrxLevelFromAverage(5.4), "Elite");
    assert.equal(exrxLevelFromAverage(0), "Under the untrained mark");
    assert.equal(exrxLevelFromAverage(-0.2), "Under the untrained mark");
  });

  it("scores progress from the current standard toward the next", () => {
    assert.equal(exrxLevelProgressScore("back-squat", 50, "male", 75), 1);
    assert.equal(exrxLevelProgressScore("back-squat", 71.25, "male", 75), 1.5);
    assert.equal(exrxLevelProgressScore("back-squat", 92.5, "male", 75), 2);
    assert.equal(exrxLevelProgressScore("back-squat", 25, "male", 75), 0.5);
    assert.equal(exrxLevelProgressScore("back-squat", 250, "male", 75), 5);
    assert.ok((exrxLevelProgressScore("back-squat", 92.44, "male", 75) ?? 0) < 2);
    assert.equal(exrxLevelProgressScore("back-squat", 92.46, "male", 75), 2);
    assert.equal(exrxLevelProgressScore("ez-bar-curl", 40, "male", 80), null);
  });

  it("returns nothing without a lift, a positive estimate, or a positive bodyweight", () => {
    assert.equal(classifyExrxLift("ez-bar-curl", 40, "male", 80), null);
    assert.equal(classifyExrxLift("deadlift", 0, "male", 80), null);
    assert.equal(classifyExrxLift("deadlift", 140, "female", 0), null);
  });
});
