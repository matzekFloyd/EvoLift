import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { CardioHistoryRow } from "./cardio-history";
import {
  availableCardioChartMetrics,
  availableCardioDurationBuckets,
  buildCardioChartChangeSentence,
  buildCardioSessionChartPoints,
  cardioChartPointsForDurationBucket,
  cardioChartPointsForMetric,
  cardioChartTooltipLines,
  cardioDurationBucketFilterVisible,
  cardioDurationBucketForMinutes,
  formatCardioPace,
  resolveCardioDurationBucket,
} from "./cardio-session-chart";

function row(overrides: Partial<CardioHistoryRow> = {}): CardioHistoryRow {
  return {
    sessionId: "s1",
    performedOn: "2026-06-02",
    sessionCreatedAt: "2026-06-02T10:00:00Z",
    line: "Treadmill · 12 min",
    notes: null,
    durationSeconds: 720,
    durationMinutes: 12,
    distanceKm: null,
    rpe: null,
    avgHeartRateBpm: null,
    ...overrides,
  };
}

describe("buildCardioSessionChartPoints", () => {
  it("orders sessions oldest first and keeps missing optional fields empty", () => {
    const points = buildCardioSessionChartPoints([
      row({
        sessionId: "newer",
        performedOn: "2026-06-03",
        sessionCreatedAt: "2026-06-03T10:00:00Z",
        durationSeconds: 900,
        durationMinutes: 15,
        rpe: 7,
      }),
      row({
        sessionId: "older",
        performedOn: "2026-06-01",
        sessionCreatedAt: "2026-06-01T09:00:00Z",
        durationSeconds: 600,
        durationMinutes: 10,
        distanceKm: 2,
        avgHeartRateBpm: 140,
      }),
    ]);

    assert.deepEqual(
      points.map((point) => point.sessionId),
      ["older", "newer"],
    );
    assert.equal(points[0]?.distanceKm, 2);
    assert.equal(points[0]?.rpe, null);
    assert.equal(points[0]?.avgHeartRateBpm, 140);
    assert.equal(points[1]?.distanceKm, null);
    assert.equal(points[1]?.speedKmh, null);
    assert.equal(points[1]?.paceMinPerKm, null);
    assert.equal(points[1]?.rpe, 7);
  });

  it("derives speed and pace from duration and distance", () => {
    const [point] = buildCardioSessionChartPoints([
      row({
        durationSeconds: 1800,
        durationMinutes: 30,
        distanceKm: 5,
      }),
    ]);

    assert.equal(point?.speedKmh, 10);
    assert.equal(point?.paceMinPerKm, 6);
    assert.equal(formatCardioPace(6), "6:00 min/km");
    assert.deepEqual(cardioChartTooltipLines(point!), [
      "Duration: 30 min",
      "Distance: 5 km",
      "Speed: 10 km/h",
      "Pace: 6:00 min/km",
    ]);
  });

  it("hides optional metrics until a session logs them", () => {
    const durationOnly = buildCardioSessionChartPoints([row()]);
    assert.deepEqual(availableCardioChartMetrics(durationOnly), ["duration"]);

    const mixed = buildCardioSessionChartPoints([
      row({ distanceKm: 3, rpe: 6, avgHeartRateBpm: 132 }),
    ]);
    assert.deepEqual(availableCardioChartMetrics(mixed), [
      "duration",
      "distance",
      "heartRate",
      "rpe",
    ]);
    assert.equal(cardioChartPointsForMetric(mixed, "distance").length, 1);
  });

  it("asks for another session when only one point is plotted", () => {
    const points = buildCardioSessionChartPoints([row()]);
    assert.equal(
      buildCardioChartChangeSentence(points, "duration"),
      "Last session: 12 min. Log another session to see the change.",
    );
  });
});

describe("cardio duration buckets", () => {
  it("keeps 15 min and 30 min in the shorter bucket", () => {
    assert.equal(cardioDurationBucketForMinutes(15), "lte15");
    assert.equal(cardioDurationBucketForMinutes(15 + 1 / 60), "from15to30");
    assert.equal(cardioDurationBucketForMinutes(30), "from15to30");
    assert.equal(cardioDurationBucketForMinutes(30 + 1 / 60), "gt30");
  });

  it("lists All plus only the buckets that have sessions", () => {
    const oneBucket = buildCardioSessionChartPoints([
      row({ durationSeconds: 600, durationMinutes: 10 }),
      row({
        sessionId: "s2",
        performedOn: "2026-06-03",
        sessionCreatedAt: "2026-06-03T10:00:00Z",
        durationSeconds: 900,
        durationMinutes: 15,
      }),
    ]);
    assert.deepEqual(availableCardioDurationBuckets(oneBucket), ["all", "lte15"]);
    assert.equal(cardioDurationBucketFilterVisible(oneBucket), false);

    const mixed = buildCardioSessionChartPoints([
      row({ durationSeconds: 600, durationMinutes: 10 }),
      row({
        sessionId: "s2",
        performedOn: "2026-06-03",
        sessionCreatedAt: "2026-06-03T10:00:00Z",
        durationSeconds: 1800,
        durationMinutes: 30,
        distanceKm: 5,
      }),
      row({
        sessionId: "s3",
        performedOn: "2026-06-04",
        sessionCreatedAt: "2026-06-04T10:00:00Z",
        durationSeconds: 2400,
        durationMinutes: 40,
      }),
    ]);
    assert.deepEqual(availableCardioDurationBuckets(mixed), [
      "all",
      "lte15",
      "from15to30",
      "gt30",
    ]);
    assert.equal(cardioDurationBucketFilterVisible(mixed), true);
  });

  it("filters plotted points and the change sentence to the selected bucket", () => {
    const points = buildCardioSessionChartPoints([
      row({
        sessionId: "short-old",
        performedOn: "2026-06-01",
        sessionCreatedAt: "2026-06-01T09:00:00Z",
        durationSeconds: 600,
        durationMinutes: 10,
      }),
      row({
        sessionId: "long",
        performedOn: "2026-06-02",
        sessionCreatedAt: "2026-06-02T09:00:00Z",
        durationSeconds: 2400,
        durationMinutes: 40,
        distanceKm: 6,
      }),
      row({
        sessionId: "short-new",
        performedOn: "2026-06-03",
        sessionCreatedAt: "2026-06-03T09:00:00Z",
        durationSeconds: 720,
        durationMinutes: 12,
      }),
    ]);

    const shortSessions = cardioChartPointsForDurationBucket(points, "lte15");
    assert.deepEqual(
      shortSessions.map((point) => point.sessionId),
      ["short-old", "short-new"],
    );
    assert.deepEqual(availableCardioChartMetrics(shortSessions), ["duration"]);
    assert.equal(
      buildCardioChartChangeSentence(shortSessions, "duration"),
      "Last session: 12 min, 2 min more than the session before.",
    );
    assert.equal(resolveCardioDurationBucket("gt30", shortSessions), "all");
    assert.equal(resolveCardioDurationBucket("lte15", points), "lte15");
  });
});
