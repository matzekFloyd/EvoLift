import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  INSIGHTS_CHART_VIEWS,
  INSIGHTS_LIFT_VIEWS,
  INSIGHTS_MOBILE_TABS,
  insightsKpiGridClassName,
  insightsActiveE1rmSlug,
  insightsLiftViewForLevelDetails,
  insightsMobileTabForLevelDetails,
} from "./insights-mobile-layout";

describe("insights mobile layout", () => {
  it("starts on the summary and moves to lifts when level details are requested", () => {
    assert.equal(insightsMobileTabForLevelDetails(false), "summary");
    assert.equal(insightsMobileTabForLevelDetails(true), "lifts");
    assert.deepEqual(
      INSIGHTS_MOBILE_TABS.map((tab) => tab.label),
      ["Summary", "Lifts", "Charts"],
    );
  });

  it("keeps the three totals in two columns on a phone", () => {
    assert.match(insightsKpiGridClassName, /grid-cols-2/);
    assert.match(insightsKpiGridClassName, /sm:grid-cols-3/);
    assert.match(insightsKpiGridClassName, /\[&>\*:nth-child\(3\)\]:col-span-2/);
  });

  it("shows one lift view and one chart at a time on a phone", () => {
    assert.deepEqual(
      INSIGHTS_LIFT_VIEWS.map((view) => view.label),
      ["Progress", "Comparison"],
    );
    assert.deepEqual(
      INSIGHTS_CHART_VIEWS.map((view) => view.label),
      ["1RM", "Sessions", "Volume", "Sets"],
    );
    assert.equal(insightsLiftViewForLevelDetails(false), "progress");
    assert.equal(insightsLiftViewForLevelDetails(true), "comparison");
  });

  it("keeps the selected compound chart when that lift is still in the series", () => {
    const slugs = ["back-squat", "barbell-bench-press", "deadlift"];
    assert.equal(insightsActiveE1rmSlug(slugs, null), "back-squat");
    assert.equal(insightsActiveE1rmSlug(slugs, "deadlift"), "deadlift");
    assert.equal(insightsActiveE1rmSlug(slugs, "overhead-press"), "back-squat");
    assert.equal(insightsActiveE1rmSlug([], "deadlift"), null);
  });
});
