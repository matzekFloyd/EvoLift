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
