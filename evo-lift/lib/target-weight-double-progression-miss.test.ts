import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "vitest";
import { fileURLToPath } from "node:url";
import {
  LOG_WORKING_SET_MESSAGE,
  MIXED_LOAD_MESSAGE,
  MIXED_REPS_MESSAGE,
  THIN_HISTORY_MESSAGE,
  suggestTargetWeight,
} from "./target-weight-suggestion";
import { daysBefore, historySet, suggest, workingSets, TODAY } from "./target-weight-suggestion-fixture";

describe("double progression", () => {
  it("adds and removes the same load-sized step", () => {
    const up = suggest(
      [...workingSets("older", 14, [8, 8], 8, 120), ...workingSets("newer", 3, [10, 10], 10, 120)],
      10,
      null,
      true,
    );
    const down = suggest(
      [...workingSets("older", 14, [6], 10, 8), ...workingSets("newer", 3, [6], 10, 8)],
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
      reps: 10,
      rationale: "Previous session was under 10 reps at 8 kg.",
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

    assert.match(definition, /at or above the lower reps/);
    assert.match(definition, /holds the weight and the target reps/);
    assert.match(definition, /under the lower reps/);
    assert.match(definition, /Two sessions in a row under the lower reps/);
    assert.match(definition, /drop the weight and use the lower reps/);
    assert.match(definition, /removes assistance after the higher target/);
    assert.match(definition, /adds assistance after two sessions in a row under the lower reps/);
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

  it("holds 22 kg and 10 reps when one set is still inside an 8–10 range", () => {
    const result = suggestTargetWeight({
      sets: [
        ...workingSets("older", 14, [9, 8, 7], 10, 22),
        ...workingSets("newer", 3, [10, 10, 8], 10, 22),
      ],
      plannedReps: 10,
      today: TODAY,
      doubleProgression: true,
      equipment: "dumbbell",
      repRange: { min: 8, max: 10 },
    });

    assert.deepEqual(result, {
      status: "suggestion",
      weightKg: 22,
      reps: 10,
      rationale: "Hold 10 reps at 22 kg until every working set hits it.",
      previousWeightKg: 22,
      previousReps: 10,
    });
  });

  it("holds the weight after one session below the plan range, then steps down after two", () => {
    const range = { min: 8, max: 10 };
    const oneBelow = suggestTargetWeight({
      sets: workingSets("latest", 3, [10, 10, 7], 10, 22),
      plannedReps: 10,
      today: TODAY,
      doubleProgression: true,
      equipment: "dumbbell",
      repRange: range,
    });
    const twoBelow = suggestTargetWeight({
      sets: [
        ...workingSets("older", 14, [8, 7, 7], 10, 22),
        ...workingSets("newer", 3, [8, 7, 6], 10, 22),
      ],
      plannedReps: 10,
      today: TODAY,
      doubleProgression: true,
      equipment: "dumbbell",
      repRange: range,
    });

    assert.equal(oneBelow.status, "suggestion");
    assert.equal(twoBelow.status, "suggestion");
    if (oneBelow.status !== "suggestion" || twoBelow.status !== "suggestion") {
      return;
    }
    assert.equal(oneBelow.weightKg, 22);
    assert.equal(oneBelow.reps, 10);
    assert.equal(twoBelow.weightKg, 20);
    assert.equal(twoBelow.reps, 8);
  });

  it("does not lower the weight when the latest session added reps", () => {
    const result = suggestTargetWeight({
      sets: [
        ...workingSets("older", 14, [7, 7, 6], 10, 22),
        ...workingSets("newer", 3, [8, 7, 7], 10, 22),
      ],
      plannedReps: 10,
      today: TODAY,
      doubleProgression: true,
      equipment: "dumbbell",
      repRange: { min: 8, max: 10 },
    });

    assert.equal(result.status, "suggestion");
    if (result.status !== "suggestion") {
      return;
    }
    assert.equal(result.weightKg, 22);
    assert.equal(result.reps, 10);
  });

  it("holds assistance when one assisted set stays inside the plan range", () => {
    const result = suggestTargetWeight({
      sets: workingSets("latest", 3, [10, 10, 8], 10, 7),
      plannedReps: 10,
      today: TODAY,
      doubleProgression: true,
      assistance: true,
      repRange: { min: 8, max: 10 },
    });

    assert.equal(result.status, "suggestion");
    if (result.status !== "suggestion") {
      return;
    }
    assert.equal(result.weightKg, 7);
    assert.equal(result.reps, 10);
  });

  it("adds assistance after two assisted sessions below the plan range", () => {
    const result = suggestTargetWeight({
      sets: [
        ...workingSets("older", 14, [8, 7, 7], 10, 7),
        ...workingSets("newer", 3, [8, 7, 6], 10, 7),
      ],
      plannedReps: 10,
      today: TODAY,
      doubleProgression: true,
      assistance: true,
      repRange: { min: 8, max: 10 },
    });

    assert.equal(result.status, "suggestion");
    if (result.status !== "suggestion") {
      return;
    }
    assert.equal(result.weightKg, 7.5);
    assert.equal(result.reps, 8);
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
