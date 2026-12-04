import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  INSIGHTS_VIEWS,
  INSIGHTS_WEEKLY_METRICS,
  insightsKpiGridClassName,
  insightsActiveE1rmSlug,
  insightsViewForLevelDetails,
} from "./insights-mobile-layout";

describe("insights views", () => {
  it("starts on Training and opens Strength when level details are requested", () => {
    assert.equal(insightsViewForLevelDetails(false), "training");
    assert.equal(insightsViewForLevelDetails(true), "strength");
    assert.deepEqual(
      INSIGHTS_VIEWS.map((view) => view.label),
      ["Training", "Progress", "Strength"],
    );
  });

  it("keeps the three totals in two columns on a phone", () => {
    assert.match(insightsKpiGridClassName, /grid-cols-2/);
    assert.match(insightsKpiGridClassName, /sm:grid-cols-3/);
    assert.match(insightsKpiGridClassName, /\[&>\*:nth-child\(3\)\]:col-span-2/);
  });

  it("switches the weekly chart among sessions, volume, and sets", () => {
    assert.deepEqual(
      INSIGHTS_WEEKLY_METRICS.map((metric) => metric.label),
      ["Sessions", "Volume", "Sets"],
    );
  });

  it("keeps the selected compound chart when that lift is still in the series", () => {
    const slugs = ["back-squat", "barbell-bench-press", "deadlift"];
    assert.equal(insightsActiveE1rmSlug(slugs, null), "back-squat");
    assert.equal(insightsActiveE1rmSlug(slugs, "deadlift"), "deadlift");
    assert.equal(insightsActiveE1rmSlug(slugs, "overhead-press"), "back-squat");
    assert.equal(insightsActiveE1rmSlug([], "deadlift"), null);
  });
});
