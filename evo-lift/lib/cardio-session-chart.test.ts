import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { CardioHistoryRow } from "./cardio-history";
import {
  availableCardioChartMetrics,
  buildCardioChartChangeSentence,
  buildCardioSessionChartPoints,
  cardioChartPointsForMetric,
  cardioChartTooltipLines,
  formatCardioPace,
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
