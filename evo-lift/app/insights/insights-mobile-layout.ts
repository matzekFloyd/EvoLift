export const INSIGHTS_VIEWS = [
  { id: "training", label: "Training" },
  { id: "progress", label: "Progress" },
  { id: "strength", label: "Strength" },
] as const;

export type InsightsView = (typeof INSIGHTS_VIEWS)[number]["id"];

/**
 * Two columns on a phone so the three totals stay one short block.
 * The third tile spans that row. Three columns from `sm`.
 */
export const insightsKpiGridClassName =
  "grid grid-cols-2 gap-2 sm:grid-cols-3 [&>*:nth-child(3)]:col-span-2 sm:[&>*:nth-child(3)]:col-span-1";

/** Sessions, volume, and sets are one weekly chart. The control switches the metric. */
export const INSIGHTS_WEEKLY_METRICS = [
  { id: "sessions", label: "Sessions" },
  { id: "volume", label: "Volume" },
  { id: "sets", label: "Sets" },
] as const;

export type InsightsWeeklyMetric = (typeof INSIGHTS_WEEKLY_METRICS)[number]["id"];

/** Level details opens Strength, which is where Lift comparison lives. */
export function insightsViewForLevelDetails(openLevelDetails: boolean): InsightsView {
  return openLevelDetails ? "strength" : "training";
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
