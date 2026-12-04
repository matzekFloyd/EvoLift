"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, Suspense, type ReactNode } from "react";
import { FilterX } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { ActionButton } from "@/app/components/action-button";
import { ContentPlaceholder } from "@/app/components/content-placeholder";
import {
  INSIGHTS_KPI_PLACEHOLDER_CLASS,
  INSIGHTS_KPI_PLACEHOLDER_COUNT,
  INSIGHTS_WEEKLY_CHART_HEIGHT_CLASS,
} from "@/app/components/content-placeholder-layout";
import { CollapsibleSection } from "@/app/components/collapsible-section";
import { InfoPopover } from "@/app/components/info-popover";
import { mobileTabPanelClassName } from "@/app/components/mobile-tab-panel";
import { KpiBadge } from "@/app/components/kpi-badge";
import { SegmentedTabs } from "@/app/components/segmented-tabs";
import { kpiBadgeTone } from "@/app/components/kpi-badge-tone";
import { ExerciseProgressPanel } from "@/app/components/exercise-progress-panel";
import {
  InsightsCompoundE1rmChart,
  InsightsWeeklyVolumeChart,
} from "@/app/components/chart-dynamic";
import { LiftComparisonPanel } from "@/app/components/lift-comparison-panel";
import { applyDateRangePreset } from "@/app/components/date-range-presets";
import { DateRangeFields } from "@/app/components/date-range-fields";
import { pageTitleClassName } from "@/app/components/page-density";
import { PageShell } from "@/app/components/page-shell";
import { PanelInset } from "@/app/components/panel-inset";
import { StatusNotice } from "@/app/components/status-notice";
import { PRODUCT_TOUR_TARGET_IDS } from "@/lib/product-tour";
import { supabaseBrowserClient } from "@/lib/supabase/browser";
import { getBrowserAuthSession } from "@/lib/supabase/browser-auth";
import { buildExerciseProgressReport, type LifterProfile } from "@/lib/exercise-progress-insights";
import { buildInsightsComparisonSentence } from "@/lib/insights-chart-summary";
import { visibleInsightExerciseSets } from "@/lib/hidden-exercise-lists";
import { loadPlanSwitchEvents, type ChartEvent } from "@/lib/chart-event-markers";
import { buildInsightsCompoundE1rmSeries } from "@/lib/insights-compound-e1rm";
import { resolveLifterAge } from "@/lib/body-metrics";
import {
  loadCachedInsightsHistory,
  loadUserStrengthProfile,
  peekInsightsHistory,
  type ExerciseWorkingSetSample,
  type WeeklyVolumePoint,
  type WorkoutActivityPoint,
} from "@/lib/insights-data";
import {
  formatInsightsVolumeKg,
  insightsActivityTotals,
  insightsKpiNote,
  previousInsightsActivityWindow,
} from "@/lib/insights-kpi";
import { withWeeklyMovingAverage } from "@/app/insights/insights-weekly-chart-data";
import {
  insightsClearFiltersDisabled,
  insightsComparisonPeriodName,
  insightsMarkedRange,
} from "@/app/insights/insights-range";
import {
  INSIGHTS_CHART_VIEWS,
  INSIGHTS_LIFT_VIEWS,
  INSIGHTS_MOBILE_TABS,
  insightsActiveE1rmSlug,
  insightsKpiGridClassName,
  insightsLiftViewForLevelDetails,
  type InsightsChartView,
  type InsightsLiftView,
  type InsightsMobileTab,
} from "@/app/insights/insights-mobile-layout";
import { getInsightsPresetRange, insightsLevelDetailsRequested, insightsOpeningDates } from "@/app/insights/insights-presets";
import { useOverallLevelCache } from "@/app/components/use-overall-level-cache";
import { getTodayYyyyMmDd } from "@/lib/session-date";
import { exerciseProgressWithCachedLevel, cachedOverallLevelCoversRange } from "@/lib/overall-level-cache";
import { rememberedUserId } from "@/lib/signed-in-memory";

function InsightsTabPanel({
  tab,
  active,
  className,
  children,
}: {
  tab: InsightsMobileTab;
  active: InsightsMobileTab;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      id={`insights-sections-panel-${tab}`}
      role="tabpanel"
      aria-labelledby={`insights-sections-tab-${tab}`}
      className={mobileTabPanelClassName(active === tab, className)}
    >
      {children}
    </div>
  );
}

const emptyLifterProfile: LifterProfile = {
  sex: null,
  bodyweightKg: null,
  bodyweightEntries: [],
  ageYears: null,
  ageIsApproximate: false,
};

function InsightsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const todayYyyyMmDd = getTodayYyyyMmDd();
  const presetToday = useMemo(() => new Date(), []);
  const [levelUserId, setLevelUserId] = useState<string | null>(() => rememberedUserId());
  const { snapshot: levelSnapshot } = useOverallLevelCache(levelUserId, { load: false });
  const [openLevelDetails, setOpenLevelDetails] = useState(false);
  const [mobileTab, setMobileTab] = useState<InsightsMobileTab>("summary");
  const [liftView, setLiftView] = useState<InsightsLiftView>("progress");
  const [chartView, setChartView] = useState<InsightsChartView>("e1rm");
  const [e1rmSlug, setE1rmSlug] = useState<string | null>(null);
  const [levelDetailsChecked, setLevelDetailsChecked] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const openingDates = insightsOpeningDates(
    {
      range: searchParams.get("range"),
      from: searchParams.get("from"),
      to: searchParams.get("to"),
    },
    presetToday,
  );
  const [dateFrom, setDateFrom] = useState(() => openingDates.from);
  const [dateTo, setDateTo] = useState(() => openingDates.to);
  const [basePoints, setBasePoints] = useState<WorkoutActivityPoint[]>([]);
  const [weeklyVolumeBase, setWeeklyVolumeBase] = useState<WeeklyVolumePoint[]>([]);
  const [exerciseSets, setExerciseSets] = useState<ExerciseWorkingSetSample[]>([]);
  const [hiddenExerciseIds, setHiddenExerciseIds] = useState<Set<string>>(() => new Set());
  const [lifterProfile, setLifterProfile] = useState<LifterProfile>(emptyLifterProfile);
  const [planEvents, setPlanEvents] = useState<ChartEvent[]>([]);
  const isMountedRef = useRef(true);
  const loadRequestRef = useRef(0);

  useLayoutEffect(() => {
    const requested = insightsLevelDetailsRequested(window.location.hash);
    setOpenLevelDetails(requested);
    if (requested) {
      setMobileTab("lifts");
      setLiftView(insightsLiftViewForLevelDetails(true));
    }
    setLevelDetailsChecked(true);
  }, []);

  useEffect(() => {
    if (!openLevelDetails || isLoading) {
      return;
    }
    document.getElementById("overall-level")?.scrollIntoView({ block: "start" });
  }, [openLevelDetails, isLoading]);

  const loadInsights = useCallback(
    async (mode: "initial" | "refresh") => {
      const requestId = ++loadRequestRef.current;
      const session = await getBrowserAuthSession();
      if (!isMountedRef.current) {
        return;
      }
      if (!session) {
        if (mode === "initial") {
          setIsLoading(false);
        }
        router.replace("/login");
        return;
      }
      setLevelUserId(session.user.id);

      const historyWindow = { from: dateFrom, to: dateTo };
      const cached = mode === "refresh" ? null : peekInsightsHistory(session.user.id, historyWindow);
      if (mode === "initial" && !cached) {
        setIsLoading(true);
      }

      try {
        const [history, profile, hiddenResult, loadedPlanEvents] = await Promise.all([
          loadCachedInsightsHistory(supabaseBrowserClient, session.user.id, historyWindow, {
            fresh: mode === "refresh",
          }),
          loadUserStrengthProfile(supabaseBrowserClient, session.user.id),
          supabaseBrowserClient
            .from("user_hidden_exercises")
            .select("exercise_id")
            .eq("user_id", session.user.id),
          loadPlanSwitchEvents(supabaseBrowserClient, session.user.id).catch(() => [] as ChartEvent[]),
        ]);
        if (hiddenResult.error) {
          throw new Error("Could not load exercise visibility.");
        }
        const points = history.activity;
        const weekly = history.weekly;
        const sets = history.exerciseSets;
        if (!isMountedRef.current || requestId !== loadRequestRef.current) {
          return;
        }
        const age = resolveLifterAge({
          dateOfBirth: profile.dateOfBirth,
          birthYear: profile.birthYear,
        });
        setBasePoints(points);
        setWeeklyVolumeBase(weekly);
        setExerciseSets(sets);
        setHiddenExerciseIds(new Set((hiddenResult.data ?? []).map((row) => row.exercise_id)));
        setPlanEvents(loadedPlanEvents);
        setLifterProfile({
          sex: profile.sex,
          bodyweightKg: profile.bodyweightKg,
          bodyweightEntries: profile.bodyweightEntries,
          ageYears: age?.ageYears ?? null,
          ageIsApproximate: age?.ageIsApproximate ?? false,
        });
        setErrorMessage(null);
      } catch (error) {
        if (!isMountedRef.current || requestId !== loadRequestRef.current) {
          return;
        }
        setErrorMessage(error instanceof Error ? error.message : "Could not load insights.");
      } finally {
        if (isMountedRef.current && requestId === loadRequestRef.current) {
          setIsLoading(false);
        }
      }
    },
    [dateFrom, dateTo, router],
  );

  useEffect(() => {
    isMountedRef.current = true;
    void loadInsights("initial");
    return () => {
      isMountedRef.current = false;
    };
  }, [loadInsights]);

  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        void loadInsights("refresh");
      }
    }
    function onVisibilityChange() {
      if (document.visibilityState === "visible") {
        void loadInsights("refresh");
      }
    }
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [loadInsights]);

  const filteredPoints = useMemo(
    () =>
      basePoints.filter((point) => {
        if (dateFrom && point.date < dateFrom) {
          return false;
        }
        if (dateTo && point.date > dateTo) {
          return false;
        }
        return true;
      }),
    [basePoints, dateFrom, dateTo],
  );

  const summary = useMemo(() => insightsActivityTotals(filteredPoints), [filteredPoints]);

  const weeklyVolumeFiltered = useMemo(
    () =>
      weeklyVolumeBase.filter((point) => {
        if (dateFrom && point.weekStart < dateFrom) {
          return false;
        }
        if (dateTo && point.weekStart > dateTo) {
          return false;
        }
        return true;
      }),
    [dateFrom, dateTo, weeklyVolumeBase],
  );

  const sessionsChartData = useMemo(
    () => withWeeklyMovingAverage(weeklyVolumeFiltered, "sessions"),
    [weeklyVolumeFiltered],
  );

  const volumeChartData = useMemo(
    () => withWeeklyMovingAverage(weeklyVolumeFiltered, "volume"),
    [weeklyVolumeFiltered],
  );

  const workingSetsChartData = useMemo(
    () => withWeeklyMovingAverage(weeklyVolumeFiltered, "workingSets"),
    [weeklyVolumeFiltered],
  );

  const comparisonPeriodName = useMemo(
    () => insightsComparisonPeriodName(dateFrom, dateTo, presetToday),
    [dateFrom, dateTo, presetToday],
  );

  const kpiNotes = useMemo(() => {
    const previousWindow = previousInsightsActivityWindow(dateFrom, dateTo);
    if (!previousWindow) {
      return null;
    }
    const previousPoints = basePoints.filter(
      (point) => point.date >= previousWindow.from && point.date <= previousWindow.to,
    );
    if (previousPoints.length === 0) {
      return null;
    }
    const previous = insightsActivityTotals(previousPoints);
    return {
      workouts: insightsKpiNote(summary.workouts, previous.workouts, "workouts", comparisonPeriodName),
      sets: insightsKpiNote(summary.sets, previous.sets, "sets", comparisonPeriodName),
      volume: insightsKpiNote(summary.volumeKg, previous.volumeKg, "volume", comparisonPeriodName),
    };
  }, [basePoints, comparisonPeriodName, dateFrom, dateTo, summary]);

  const sessionsComparisonSentence = useMemo(
    () =>
      buildInsightsComparisonSentence({
        metric: "sessions",
        currentWeeks: weeklyVolumeFiltered,
        allWeeks: weeklyVolumeBase,
        dateFrom,
        dateTo,
        periodName: comparisonPeriodName,
      }),
    [comparisonPeriodName, dateFrom, dateTo, weeklyVolumeBase, weeklyVolumeFiltered],
  );

  const volumeComparisonSentence = useMemo(
    () =>
      buildInsightsComparisonSentence({
        metric: "volume",
        currentWeeks: weeklyVolumeFiltered,
        allWeeks: weeklyVolumeBase,
        dateFrom,
        dateTo,
        periodName: comparisonPeriodName,
      }),
    [comparisonPeriodName, dateFrom, dateTo, weeklyVolumeBase, weeklyVolumeFiltered],
  );

  const workingSetsComparisonSentence = useMemo(
    () =>
      buildInsightsComparisonSentence({
        metric: "workingSets",
        currentWeeks: weeklyVolumeFiltered,
        allWeeks: weeklyVolumeBase,
        dateFrom,
        dateTo,
        periodName: comparisonPeriodName,
      }),
    [comparisonPeriodName, dateFrom, dateTo, weeklyVolumeBase, weeklyVolumeFiltered],
  );

  const listedExerciseSets = useMemo(
    () => visibleInsightExerciseSets(exerciseSets, hiddenExerciseIds),
    [exerciseSets, hiddenExerciseIds],
  );

  const exerciseProgress = useMemo(
    () =>
      exerciseProgressWithCachedLevel(
        buildExerciseProgressReport(listedExerciseSets, { from: dateFrom, to: dateTo }, lifterProfile),
        levelSnapshot,
        { from: dateFrom, to: dateTo },
      ),
    [dateFrom, dateTo, levelSnapshot, listedExerciseSets, lifterProfile],
  );

  const compoundE1rmSeries = useMemo(() => {
    const inRange = listedExerciseSets.filter((sample) => {
      if (dateFrom && sample.performedOn < dateFrom) {
        return false;
      }
      if (dateTo && sample.performedOn > dateTo) {
        return false;
      }
      return true;
    });
    return buildInsightsCompoundE1rmSeries(inRange);
  }, [dateFrom, dateTo, listedExerciseSets]);
  const activeE1rmSlug = insightsActiveE1rmSlug(
    compoundE1rmSeries.map((item) => item.slug),
    e1rmSlug,
  );

  const hasTrendChartData = weeklyVolumeFiltered.length > 0;
  const showCachedLevel =
    levelSnapshot != null && cachedOverallLevelCoversRange(levelSnapshot.asOf, { from: dateFrom, to: dateTo });
  const levelSection =
    showCachedLevel || (!isLoading && levelDetailsChecked && filteredPoints.length > 0) ? (
      <LiftComparisonPanel report={exerciseProgress} defaultOpen={openLevelDetails} />
    ) : (
      <ContentPlaceholder label="Loading overall level..." rowClassName="h-14" />
    );

  return (
    <PageShell>
      <section id={PRODUCT_TOUR_TARGET_IDS.insights}>
        <h1 className={pageTitleClassName}>Insights</h1>
        <p className="mt-1 text-sm text-zinc-600">
          See which lifts are moving, and which ones have more room than a steady rate.
        </p>
      </section>

      <section className="panel flex min-w-0 flex-col gap-3 p-3 sm:gap-4 sm:p-5">
        <PanelInset className="p-3 sm:p-4">
          <DateRangeFields
            from={dateFrom}
            to={dateTo}
            max={todayYyyyMmDd}
            marked={insightsMarkedRange(dateFrom, dateTo, presetToday)}
            onFromChange={setDateFrom}
            onToChange={setDateTo}
            onSelectRange={(range) => {
              const next = applyDateRangePreset(range, presetToday, getInsightsPresetRange("all", presetToday));
              setDateFrom(next.from);
              setDateTo(next.to);
            }}
            trailing={
              <ActionButton
                type="button"
                onClick={() => {
                  const next = getInsightsPresetRange("all", presetToday);
                  setDateFrom(next.from);
                  setDateTo(next.to);
                }}
                disabled={insightsClearFiltersDisabled(dateFrom, dateTo, presetToday)}
                variant="secondary"
                size="sm"
                className="text-sm font-normal text-amber-800 hover:text-amber-900 max-md:w-9 max-md:px-0"
                iconColor="amber"
              >
                <FilterX className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only md:not-sr-only">Clear filters</span>
              </ActionButton>
            }
          />
        </PanelInset>
        {errorMessage ? (
          <StatusNotice message={errorMessage} tone="error" />
        ) : !isLoading && levelDetailsChecked && filteredPoints.length === 0 ? (
          <p className="text-sm text-zinc-600">
            No workout data in this range yet. Log sessions to unlock insights.
          </p>
        ) : (
          <div className="space-y-3">
            <SegmentedTabs
              value={mobileTab}
              onChange={setMobileTab}
              options={INSIGHTS_MOBILE_TABS.map((tab) => ({ value: tab.id, label: tab.label }))}
              className="md:hidden"
              buttonLayout="equal-row"
              buttonMinWidthClassName="min-w-0"
              tabListAriaLabel="Insights sections"
              a11yIdPrefix="insights-sections"
            />
            <InsightsTabPanel tab="summary" active={mobileTab}>
              {isLoading || !levelDetailsChecked ? (
                <ContentPlaceholder
                  label="Loading insights..."
                  rows={INSIGHTS_KPI_PLACEHOLDER_COUNT}
                  rowClassName={INSIGHTS_KPI_PLACEHOLDER_CLASS}
                  barsClassName={insightsKpiGridClassName}
                />
              ) : (
                <div className="space-y-3">
                  <div className={insightsKpiGridClassName}>
                    <KpiBadge
                      label="Workouts"
                      value={String(summary.workouts)}
                      note={kpiNotes?.workouts}
                      description="Workout sessions in the selected range."
                      tone={kpiBadgeTone("count")}
                    />
                    <KpiBadge
                      label="Sets"
                      value={String(summary.sets)}
                      note={kpiNotes?.sets}
                      description="Logged sets in the selected range."
                      tone={kpiBadgeTone("count")}
                    />
                    <KpiBadge
                      label="Volume (kg)"
                      value={formatInsightsVolumeKg(summary.volumeKg)}
                      note={kpiNotes?.volume}
                      description="Loaded kg × reps in the selected range."
                      tone={kpiBadgeTone("count")}
                    />
                  </div>
                  {exerciseProgress.summary ? (
                    <p className="text-sm text-zinc-800 md:hidden">{exerciseProgress.summary}</p>
                  ) : null}
                </div>
              )}
            </InsightsTabPanel>
            <InsightsTabPanel tab="lifts" active={mobileTab} className="space-y-3">
              <SegmentedTabs
                value={liftView}
                onChange={setLiftView}
                options={INSIGHTS_LIFT_VIEWS.map((view) => ({ value: view.id, label: view.label }))}
                className="md:hidden"
                buttonLayout="equal-row"
                buttonMinWidthClassName="min-w-0"
                tabListAriaLabel="Lift views"
              />
              <div className={mobileTabPanelClassName(liftView === "comparison")}>{levelSection}</div>
              {isLoading || !levelDetailsChecked ? null : (
                <div className={mobileTabPanelClassName(liftView === "progress")}>
                  <ExerciseProgressPanel report={exerciseProgress} defaultOpen={!openLevelDetails} />
                </div>
              )}
            </InsightsTabPanel>
            <InsightsTabPanel tab="charts" active={mobileTab} className="space-y-3">
              {isLoading || !levelDetailsChecked ? (
                <ContentPlaceholder rowClassName={INSIGHTS_WEEKLY_CHART_HEIGHT_CLASS} />
              ) : (
                <>
            <SegmentedTabs
              value={chartView}
              onChange={setChartView}
              options={INSIGHTS_CHART_VIEWS.map((view) => ({ value: view.id, label: view.label }))}
              className="md:hidden"
              buttonLayout="equal-row"
              buttonMinWidthClassName="min-w-0"
              tabListAriaLabel="Charts"
            />
            <div className={mobileTabPanelClassName(chartView === "e1rm")}>
            <CollapsibleSection
              title="1RM"
              defaultOpen={false}
              unfoldBelowMd
              titleEnd={
                <InfoPopover label="How this chart works" panelAlign="right">
                  <p>
                    Epley on Total (kg), working sets of 12 reps or fewer. Not a tested max. A dashed line
                    marks a plan switch. Open an exercise for the full chart.
                  </p>
                </InfoPopover>
              }
            >
              <p className="text-sm text-zinc-800">
                Best estimated 1RM per session for Barbell Back Squat, Barbell Bench Press, Barbell
                Deadlift, and Barbell Overhead Press.
              </p>
              {compoundE1rmSeries.length > 1 ? (
                <SegmentedTabs
                  value={activeE1rmSlug ?? compoundE1rmSeries[0].slug}
                  onChange={setE1rmSlug}
                  options={compoundE1rmSeries.map((item) => ({
                    value: item.slug,
                    label: item.label,
                  }))}
                  className="mt-3 md:hidden"
                  buttonLayout="equal-row"
                  equalRowWrap
                  equalRowWrapUntil="md"
                  buttonMinWidthClassName="min-w-0 text-balance leading-tight"
                  tabListAriaLabel="Estimated 1RM lifts"
                />
              ) : null}
              <div className="mt-3">
                <InsightsCompoundE1rmChart
                  series={compoundE1rmSeries}
                  events={planEvents}
                  phoneFocusSlug={activeE1rmSlug}
                />
              </div>
            </CollapsibleSection>
            </div>
            <div className={`${mobileTabPanelClassName(chartView !== "e1rm")} space-y-3`}>
              {!hasTrendChartData ? (
                <p className="text-xs text-zinc-500">
                  No qualifying session, volume, or working set data for the current filters yet.
                </p>
              ) : (
                <>
                  <div className={mobileTabPanelClassName(chartView === "sessions")}>
                    <CollapsibleSection
                      title="Sessions"
                      defaultOpen={false}
                      unfoldBelowMd
                      titleEnd={
                        <InfoPopover label="How sessions are counted" panelAlign="right">
                          <p>
                            Workout sessions per week. The line is a 4-week average. A dashed line marks a
                            plan switch.
                          </p>
                        </InfoPopover>
                      }
                    >
                      <p className="text-sm text-zinc-800">{sessionsComparisonSentence}</p>
                      <div className="mt-3">
                        <InsightsWeeklyVolumeChart
                          data={sessionsChartData}
                          metric="sessions"
                          events={planEvents}
                        />
                      </div>
                    </CollapsibleSection>
                  </div>
                  <div className={mobileTabPanelClassName(chartView === "volume")}>
                    <CollapsibleSection
                      title="Volume"
                      defaultOpen={false}
                      unfoldBelowMd
                      titleEnd={
                        <InfoPopover label="How volume is counted" panelAlign="right">
                          <p>Weekly total of loaded kg × reps. The line is a 4-week average.</p>
                        </InfoPopover>
                      }
                    >
                      <p className="text-sm text-zinc-800">{volumeComparisonSentence}</p>
                      <div className="mt-3">
                        <InsightsWeeklyVolumeChart
                          data={volumeChartData}
                          metric="volume"
                          events={planEvents}
                        />
                      </div>
                    </CollapsibleSection>
                  </div>
                  <div className={mobileTabPanelClassName(chartView === "sets")}>
                    <CollapsibleSection
                      title="Sets"
                      defaultOpen={false}
                      unfoldBelowMd
                      titleEnd={
                        <InfoPopover label="How working sets are counted" panelAlign="right">
                          <p>Weekly working sets, warmups excluded. The line is a 4-week average.</p>
                        </InfoPopover>
                      }
                    >
                      <p className="text-sm text-zinc-800">{workingSetsComparisonSentence}</p>
                      <div className="mt-3">
                        <InsightsWeeklyVolumeChart
                          data={workingSetsChartData}
                          metric="workingSets"
                          events={planEvents}
                        />
                      </div>
                    </CollapsibleSection>
                  </div>
                </>
              )}
            </div>
                </>
              )}
            </InsightsTabPanel>
          </div>
        )}
      </section>
    </PageShell>
  );
}

export default function InsightsPage() {
  return (
    <Suspense
      fallback={
        <PageShell>
          <h1 className={pageTitleClassName}>Insights</h1>
          <ContentPlaceholder label="Loading insights..." />
        </PageShell>
      }
    >
      <InsightsPageContent />
    </Suspense>
  );
}
