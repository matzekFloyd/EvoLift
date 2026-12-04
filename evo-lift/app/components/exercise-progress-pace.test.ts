import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  exerciseProgressActiveRead,
  exerciseProgressPaceBuckets,
  exerciseProgressPaceLine,
  exerciseProgressPaceChartLabel,
  exerciseProgressPaceTextRows,
  exerciseProgressPaceTotalLabel,
} from "./exercise-progress-pace";

describe("exercise progress pace buckets", () => {
  it("returns no buckets when there are no rows", () => {
    assert.deepEqual(exerciseProgressPaceBuckets([]), []);
    assert.match(exerciseProgressPaceChartLabel([]), /No exercise progress/);
  });

  it("counts only buckets in use, in list order, with percentages", () => {
    const buckets = exerciseProgressPaceBuckets([
      { read: "ahead" },
      { read: "room" },
      { read: "on-track" },
      { read: "room" },
      { read: "early" },
    ]);

    assert.deepEqual(
      buckets.map((bucket) => ({
        read: bucket.read,
        label: bucket.label,
        count: bucket.count,
        percent: bucket.percent,
      })),
      [
        { read: "ahead", label: "Ahead", count: 1, percent: 20 },
        { read: "on-track", label: "On track", count: 1, percent: 20 },
        { read: "room", label: "Room to gain", count: 2, percent: 40 },
        { read: "early", label: "No pace yet", count: 1, percent: 20 },
      ],
    );
    assert.match(exerciseProgressPaceChartLabel(buckets), /2 Room to gain \(40%\)/);
    assert.doesNotMatch(exerciseProgressPaceChartLabel(buckets), /Down/);
    assert.deepEqual(exerciseProgressPaceTextRows(buckets), [
      { read: "ahead", label: "Ahead", countLabel: "1 (20%)" },
      { read: "on-track", label: "On track", countLabel: "1 (20%)" },
      { read: "room", label: "Room to gain", countLabel: "2 (40%)" },
      { read: "early", label: "No pace yet", countLabel: "1 (20%)" },
    ]);
    assert.equal(exerciseProgressPaceTotalLabel(5), "5 lifts");
    assert.equal(exerciseProgressPaceTotalLabel(1), "1 lift");
  });

  it("opens the first group and keeps a group that still has lifts", () => {
    const buckets = exerciseProgressPaceBuckets([
      { read: "ahead" },
      { read: "down" },
      { read: "early" },
    ]);
    assert.equal(exerciseProgressActiveRead(buckets, null), "ahead");
    assert.equal(exerciseProgressActiveRead(buckets, "down"), "down");
    assert.equal(exerciseProgressActiveRead(buckets, "room"), "ahead");
    assert.equal(exerciseProgressActiveRead([], "down"), null);
  });

  it("names only the open pace group", () => {
    assert.equal(
      exerciseProgressPaceLine({ read: "ahead", count: 3 }),
      "3 exercises are ahead of a steady rate.",
    );
    assert.equal(
      exerciseProgressPaceLine({ read: "down", count: 1 }),
      "1 exercise is down from the start of this range.",
    );
    assert.equal(exerciseProgressPaceLine({ read: "early", count: 7 }), "7 exercises have no pace yet.");
    assert.equal(exerciseProgressPaceLine({ read: "on-track", count: 1 }), "1 exercise is on a steady rate.");
    assert.equal(exerciseProgressPaceLine({ read: "room", count: 2 }), "2 exercises have room to gain.");
  });

  it("keeps a single bucket readable at 100%", () => {
    const buckets = exerciseProgressPaceBuckets([{ read: "on-track" }, { read: "on-track" }]);
    assert.equal(buckets.length, 1);
    assert.equal(buckets[0]?.percent, 100);
    assert.equal(buckets[0]?.count, 2);
    assert.equal(buckets[0]?.label, "On track");
  });
});
