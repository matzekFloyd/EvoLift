export const INSIGHTS_MOBILE_TABS = [
  { id: "summary", label: "Summary" },
  { id: "lifts", label: "Lifts" },
  { id: "charts", label: "Charts" },
] as const;

export type InsightsMobileTab = (typeof INSIGHTS_MOBILE_TABS)[number]["id"];

/**
 * Two columns on a phone so the three totals stay one short block.
 * The third tile spans that row. Three columns from `sm`.
 */
export const insightsKpiGridClassName =
  "grid grid-cols-2 gap-2 sm:grid-cols-3 [&>*:nth-child(3)]:col-span-2 sm:[&>*:nth-child(3)]:col-span-1";

export const INSIGHTS_LIFT_VIEWS = [
  { id: "progress", label: "Progress" },
  { id: "comparison", label: "Comparison" },
] as const;

export type InsightsLiftView = (typeof INSIGHTS_LIFT_VIEWS)[number]["id"];

export const INSIGHTS_CHART_VIEWS = [
  { id: "e1rm", label: "1RM" },
  { id: "sessions", label: "Sessions" },
  { id: "volume", label: "Volume" },
  { id: "sets", label: "Sets" },
] as const;

export type InsightsChartView = (typeof INSIGHTS_CHART_VIEWS)[number]["id"];

/** Level details opens the comparison, which is where that section lives. */
export function insightsLiftViewForLevelDetails(openLevelDetails: boolean): InsightsLiftView {
  return openLevelDetails ? "comparison" : "progress";
}

/** One compound chart on a phone. Keeps the current pick when that lift is in the series. */
export function insightsActiveE1rmSlug(slugs: readonly string[], selected: string | null): string | null {
  if (slugs.length === 0) {
    return null;
  }
  if (selected != null && slugs.includes(selected)) {
    return selected;
  }
  return slugs[0] ?? null;
}

/** Level details deep-link opens the lifts tab, where that section lives. */
export function insightsMobileTabForLevelDetails(openLevelDetails: boolean): InsightsMobileTab {
  return openLevelDetails ? "lifts" : "summary";
}
