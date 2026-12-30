"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { LayoutList, LineChart } from "lucide-react";
import { ContentPlaceholder } from "@/app/components/content-placeholder";
import {
  EXERCISE_CHART_HEIGHT_CLASS,
  EXERCISE_HISTORY_PLACEHOLDER_ROWS,
} from "@/app/components/content-placeholder-layout";
import { externalLoadFieldLabel, isAssistanceExercise } from "@/lib/assistance-exercise";
import { exerciseHistoryEmptyMessage, isCardioExerciseSlug } from "@/lib/cardio-exercise";
import {
  filterCardioHistoryRows,
  loadCardioHistoryRows,
  type CardioHistoryRow,
} from "@/lib/cardio-history";
import { buildCardioSessionChartPoints } from "@/lib/cardio-session-chart";
import { CardioHistorySection } from "@/app/exercises/[slug]/cardio-history-section";
import { CardioChartSection } from "@/app/exercises/[slug]/cardio-chart-section-loader";
import { isBodyweightPlusLoadExercise } from "@/lib/bodyweight-plus-load";
import {
  historyPageCount,
  sliceRowsForPage,
  type HistoryPageSize,
} from "@/app/components/history-page-controls";
import {
  buildExerciseDetailFilterQueryString,
  setsUseBaseWeight,
  summarizeExerciseHistory,
} from "@/app/exercises/[slug]/exercise-history-display";
import {
  parseExerciseDetailFiltersFromSearchParams,
  sortExerciseHistoryRowsCanonical,
} from "@/app/exercises/[slug]/exercise-history";
import {
  buildExerciseSetHistoryRows,
  buildGoalLabelsByAchievedAt,
  filterExerciseHistoryRows,
  fullHistoryClearDateRange as computeFullHistoryClearDateRange,
  sortExerciseHistoryTableRows,
  bestSetRowKeyFor,
  type ExerciseSetHistoryRow,
  type HistorySortDirection,
  type HistorySortKey,
} from "@/app/exercises/[slug]/exercise-detail-data";
import { ExerciseDetailCharts } from "@/app/exercises/[slug]/exercise-chart-sections-loader";
import { openingDateRange } from "@/app/components/date-range-presets";
import { ExerciseFiltersSection } from "@/app/exercises/[slug]/exercise-filters-section";
import { ExerciseSetHistorySection } from "@/app/exercises/[slug]/exercise-set-history-section";
import { MuscleAreaFigure } from "@/app/components/muscle-area-figure";
import { exerciseDetailMuscleArea } from "@/app/exercises/[slug]/exercise-muscle-area-header";
import { ExerciseSummarySection } from "@/app/exercises/[slug]/exercise-summary-section";
import { ExerciseInsightPanel } from "@/app/components/lift-comparison-panel";
import { DocumentTitle } from "@/app/components/document-title";
import { ExerciseBadgeChip } from "@/app/components/exercise-badge-chip";
import { PageShell } from "@/app/components/page-shell";
import { SegmentedTabs } from "@/app/components/segmented-tabs";
import { StatusNotice } from "@/app/components/status-notice";
import {
  getExerciseMetadataCacheStatus,
  loadExerciseMetadata,
} from "@/lib/exercise-metadata-cache";
import {
  openedExerciseHistoryEpoch,
  peekOpenedExerciseHistory,
  rememberOpenedExerciseHistory,
} from "@/lib/opened-exercise-history-cache";
import { confirmSignedInUser } from "@/lib/confirm-signed-in-user";
import { rememberedUserId } from "@/lib/signed-in-memory";
import { supabaseBrowserClient } from "@/lib/supabase/browser";
import { getBrowserAuthSession } from "@/lib/supabase/browser-auth";
import { fetchAllPages, fetchInChunks } from "@/lib/supabase/chunked-query";
import { buildExerciseSessionE1rmChartPoints } from "@/lib/exercise-session-e1rm-chart";
import { buildExerciseSessionVolumeChartPoints } from "@/lib/exercise-session-volume-chart";
import { buildExerciseSessionWeightChartPoints } from "@/lib/exercise-session-weight-chart";
import { createPageLoadPerfTracker } from "@/lib/page-load-perf";
import { resolveLifterAge } from "@/lib/body-metrics";
import { buildExerciseProgressReport, type LifterProfile } from "@/lib/exercise-progress-insights";
import {
  loadCachedInsightsHistory,
  loadUserStrengthProfile,
  peekInsightsExerciseSets,
  type ExerciseWorkingSetSample,
} from "@/lib/insights-data";
import { loadPlanSwitchEvents, type ChartEvent } from "@/lib/chart-event-markers";
import { getTodayYyyyMmDd } from "@/lib/session-date";

type ExerciseRow = {
  id: string;
  slug: string;
};

type SessionRow = {
  id: string;
  performed_on: string;
  created_at: string;
};

type SessionExerciseRow = {
  id: string;
  session_id: string;
  base_weight_kg: number | null;
  notes: string | null;
};

type WorkoutSetRow = {
  session_exercise_id: string;
  set_number: number;
  reps: number;
  weight_kg: number | null;
  is_warmup: boolean;
  performed_at: string;
};

/** Prefix for tab / tabpanel ids (`SegmentedTabs` + `role="tabpanel"`). */
const EXERCISE_DETAIL_A11Y_PREFIX = "exercise-detail";

type ExerciseDetailPanelTab = "data" | "charts";

function ExerciseDetailHeading({ slug, label }: { slug?: string; label: string }) {
  return (
    <h1 className="inline-flex min-w-0 max-w-full items-center gap-2 text-xl font-semibold tracking-tight">
      {slug ? <ExerciseBadgeChip slug={slug} /> : null}
      <span className="min-w-0 truncate">{label}</span>
    </h1>
  );
}

function ExerciseDetailPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const [openedHistory] = useState(() => {
    const userId = rememberedUserId();
    if (!slug || !userId) {
      return null;
    }
    return peekOpenedExerciseHistory(userId, slug);
  });
  const [trackedSlug, setTrackedSlug] = useState(slug);
  const assistance = isAssistanceExercise(slug);
  const bodyweightPlusLoad = isBodyweightPlusLoadExercise(slug);
  const loadColumnLabel = externalLoadFieldLabel(slug);
  const presetToday = useMemo(() => new Date(), []);
  const defaultDateRange = useMemo(() => openingDateRange(presetToday), [presetToday]);
  const [isLoading, setIsLoading] = useState(openedHistory == null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [exerciseLabel, setExerciseLabel] = useState(openedHistory?.label ?? "");
  const [historyRows, setHistoryRows] = useState<ExerciseSetHistoryRow[]>(openedHistory?.rows ?? []);
  const [cardioRows, setCardioRows] = useState<CardioHistoryRow[]>([]);
  const [insightSamples, setInsightSamples] = useState<ExerciseWorkingSetSample[]>([]);
  const [lifterProfile, setLifterProfile] = useState<LifterProfile>({
    sex: null,
    bodyweightKg: null,
    bodyweightEntries: [],
    ageYears: null,
    ageIsApproximate: false,
  });
  const [insightReady, setInsightReady] = useState(false);
  const [isCompactView, setIsCompactView] = useState(false);
  const [sortKey, setSortKey] = useState<HistorySortKey>("performedOn");
  const [sortDirection, setSortDirection] = useState<HistorySortDirection>("desc");
  const [historyPageSize, setHistoryPageSize] = useState<HistoryPageSize>("25");
  const [historyPage, setHistoryPage] = useState(1);
  const [detailPanelTab, setDetailPanelTab] = useState<ExerciseDetailPanelTab>("data");
  const [planEvents, setPlanEvents] = useState<ChartEvent[]>([]);

  if (slug !== trackedSlug) {
    setTrackedSlug(slug);
    const userId = rememberedUserId();
    const nextHistory = slug && userId ? peekOpenedExerciseHistory(userId, slug) : null;
    setCardioRows([]);
    if (nextHistory) {
      setExerciseLabel(nextHistory.label);
      setHistoryRows(nextHistory.rows);
      setIsLoading(false);
      setIsNotFound(false);
      setErrorMessage(null);
    } else {
      setIsLoading(true);
      setExerciseLabel("");
      setHistoryRows([]);
    }
  }

  const filterState = useMemo(
    () =>
      parseExerciseDetailFiltersFromSearchParams(
        searchParams,
        defaultDateRange,
        getTodayYyyyMmDd(),
      ),
    [searchParams, defaultDateRange],
  );
  const historyFilterKey = `${filterState.from}|${filterState.to}|${filterState.hideWarmups}`;
  const [historyPageFilterKey, setHistoryPageFilterKey] = useState(historyFilterKey);
  if (historyPageFilterKey !== historyFilterKey) {
    setHistoryPageFilterKey(historyFilterKey);
    setHistoryPage(1);
  }

  const commitExerciseFilters = useCallback(
    (patch: Partial<{ from: string; to: string; hideWarmups: boolean }>) => {
      const merged = {
        from: patch.from ?? filterState.from,
        to: patch.to ?? filterState.to,
        hideWarmups: patch.hideWarmups ?? filterState.hideWarmups,
      };
      let { from, to } = merged;
      const { hideWarmups } = merged;
      if (from > to) {
        const s = from;
        from = to;
        to = s;
      }
      const qs = buildExerciseDetailFilterQueryString(
        from,
        to,
        hideWarmups,
        defaultDateRange,
      );
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [
      defaultDateRange,
      filterState.from,
      filterState.hideWarmups,
      filterState.to,
      pathname,
      router,
    ],
  );

  useEffect(() => {
    let isMounted = true;
    const startedEpoch = openedExerciseHistoryEpoch();
    const perf = createPageLoadPerfTracker("/app/exercises/[slug]");

    async function loadData() {
      if (!slug) {
        setIsNotFound(true);
        setIsLoading(false);
        return;
      }

      const visit = await perf.trackQuery("auth.getUser", () => confirmSignedInUser());
      if (!isMounted || startedEpoch !== openedExerciseHistoryEpoch()) {
        return;
      }
      if (visit.status === "signed-out") {
        router.replace("/login");
        return;
      }
      const cached = peekOpenedExerciseHistory(visit.userId, slug);
      const keepCached = Boolean(cached && visit.showCached);
      if (keepCached && cached) {
        setExerciseLabel(cached.label);
        setHistoryRows(cached.rows);
        setIsLoading(false);
      } else {
        setIsLoading(true);
      }

      perf.noteCache("exerciseMetadata", getExerciseMetadataCacheStatus(5 * 60 * 1000));
      let metadataRows: Array<{ id: string; slug: string; label: string }> = [];
      try {
        metadataRows = await perf.trackQuery("exerciseMetadata.load", () =>
          loadExerciseMetadata(supabaseBrowserClient, { ttlMs: 5 * 60 * 1000 }),
        );
      } catch (error) {
        if (!keepCached) {
          setErrorMessage(error instanceof Error ? error.message : "Could not load exercise.");
        }
        setIsLoading(false);
        perf.flush();
        return;
      }
      const exerciseData = metadataRows.find((row) => row.slug === slug);
      if (!exerciseData) {
        setIsNotFound(true);
        setIsLoading(false);
        perf.flush();
        return;
      }

      const exercise = exerciseData as ExerciseRow;

      if (isCardioExerciseSlug(slug)) {
        try {
          const history = await loadCardioHistoryRows(
            supabaseBrowserClient,
            exercise.id,
            exerciseData.label,
          );
          if (!isMounted || startedEpoch !== openedExerciseHistoryEpoch()) {
            return;
          }
          setExerciseLabel(exerciseData.label);
          setCardioRows(history.rows);
          setHistoryRows([]);
          setIsLoading(false);
        } catch (error) {
          if (!keepCached) {
            setErrorMessage(error instanceof Error ? error.message : "Could not load cardio history.");
          }
          setIsLoading(false);
        }
        perf.flush();
        return;
      }

      const { data: sessionExerciseRows, error: sessionExercisesError } = await perf.trackQuery(
        "workout_session_exercises.selectByExerciseId",
        () =>
          fetchAllPages((from, to) =>
            supabaseBrowserClient
              .from("workout_session_exercises")
              .select("id, session_id, base_weight_kg, notes")
              .eq("exercise_id", exercise.id)
              .eq("not_done", false)
              .order("id", { ascending: true })
              .range(from, to),
          ),
      );
      if (sessionExercisesError) {
        if (!keepCached) {
          setErrorMessage("Could not load exercise sessions.");
        }
        setIsLoading(false);
        perf.flush();
        return;
      }

      const typedSessionExercises = (sessionExerciseRows ?? []) as SessionExerciseRow[];
      const sessionIds = [...new Set(typedSessionExercises.map((row) => row.session_id))];
      const sessionExerciseIds = typedSessionExercises.map((row) => row.id);
      const sessionIdBySessionExerciseId = new Map<string, string>();
      const baseWeightBySessionExerciseId = new Map<string, number>();
      const notesBySessionExerciseId = new Map<string, string | null>();
      for (const row of typedSessionExercises) {
        sessionIdBySessionExerciseId.set(row.id, row.session_id);
        baseWeightBySessionExerciseId.set(row.id, row.base_weight_kg ?? 0);
        notesBySessionExerciseId.set(row.id, row.notes);
      }

      const sessionsPromise =
        sessionIds.length === 0
          ? Promise.resolve({ data: [] as SessionRow[], error: null })
          : perf.trackQuery("workout_sessions.selectByIds", () =>
              fetchInChunks(sessionIds, (chunk, from, to) =>
                supabaseBrowserClient
                  .from("workout_sessions")
                  .select("id, performed_on, created_at")
                  .in("id", chunk)
                  .order("id", { ascending: true })
                  .range(from, to),
              ),
            );
      const setsPromise =
        sessionExerciseIds.length === 0
          ? Promise.resolve({ data: [] as WorkoutSetRow[], error: null })
          : perf.trackQuery("workout_sets.selectBySessionExerciseIds", () =>
              fetchInChunks(sessionExerciseIds, (chunk, from, to) =>
                supabaseBrowserClient
                  .from("workout_sets")
                  .select("session_exercise_id, set_number, reps, weight_kg, is_warmup, performed_at")
                  .in("session_exercise_id", chunk)
                  .order("id", { ascending: true })
                  .range(from, to),
              ),
            );
      const milestonesPromise = perf.trackQuery("strength_milestones.selectByExerciseId", () =>
        supabaseBrowserClient
          .from("strength_milestones")
          .select("milestone_type, target_weight_kg, bodyweight_multiple, min_reps, achieved_at")
          .eq("exercise_id", exercise.id)
          .not("achieved_at", "is", null),
      );
      const [sessionsResult, setsResult, milestonesResult, loadedPlanEvents] = await Promise.all([
        sessionsPromise,
        setsPromise,
        milestonesPromise,
        loadPlanSwitchEvents(supabaseBrowserClient, visit.userId).catch(() => [] as ChartEvent[]),
      ]);
      if (sessionsResult.error) {
        if (!keepCached) {
          setErrorMessage("Could not load your workout sessions.");
        }
        setIsLoading(false);
        perf.flush();
        return;
      }
      if (setsResult.error) {
        if (!keepCached) {
          setErrorMessage("Could not load exercise sets.");
        }
        setIsLoading(false);
        perf.flush();
        return;
      }
      if (!isMounted) {
        return;
      }
      setPlanEvents(loadedPlanEvents);

      const sessionMetaBySessionId = new Map<string, { performedOn: string; createdAt: string }>();
      for (const row of sessionsResult.data ?? []) {
        sessionMetaBySessionId.set(row.id, {
          performedOn: row.performed_on,
          createdAt: row.created_at,
        });
      }

      const goalLabelsByAchievedAt = buildGoalLabelsByAchievedAt(
        exercise.id,
        milestonesResult.data ?? [],
      );

      let history: ExerciseSetHistoryRow[] = [];
      if (sessionExerciseIds.length > 0) {
        history = buildExerciseSetHistoryRows({
          sets: setsResult.data ?? [],
          sessionIdBySessionExerciseId,
          baseWeightBySessionExerciseId,
          sessionMetaBySessionId,
          goalLabelsByAchievedAt,
          notesBySessionExerciseId,
          assistance: isAssistanceExercise(slug),
        });
      }

      if (!isMounted || startedEpoch !== openedExerciseHistoryEpoch()) {
        return;
      }
      rememberOpenedExerciseHistory(visit.userId, slug, {
        label: exerciseData.label,
        rows: history.map((row) => ({ ...row })),
      });
      setExerciseLabel(exerciseData.label);
      setHistoryRows(history);
      setIsLoading(false);
      perf.flush();
    }

    void loadData();
    return () => {
      isMounted = false;
    };
  }, [router, slug]);

  useEffect(() => {
    let isMounted = true;

    async function loadInsight() {
      if (!slug || isCardioExerciseSlug(slug)) {
        return;
      }
      const session = await getBrowserAuthSession();
      if (!isMounted || !session) {
        return;
      }
      const historyWindow = { from: filterState.from, to: filterState.to };
      try {
        const cachedSets = peekInsightsExerciseSets(session.user.id, historyWindow);
        const [sets, profile] = await Promise.all([
          cachedSets
            ? Promise.resolve(cachedSets)
            : loadCachedInsightsHistory(supabaseBrowserClient, session.user.id, historyWindow).then(
                (history) => history.exerciseSets,
              ),
          loadUserStrengthProfile(supabaseBrowserClient, session.user.id),
        ]);
        if (!isMounted) {
          return;
        }
        const age = resolveLifterAge({
          dateOfBirth: profile.dateOfBirth,
          birthYear: profile.birthYear,
        });
        setInsightSamples(sets);
        setLifterProfile({
          sex: profile.sex,
          bodyweightKg: profile.bodyweightKg,
          bodyweightEntries: profile.bodyweightEntries,
          ageYears: age?.ageYears ?? null,
          ageIsApproximate: age?.ageIsApproximate ?? false,
        });
        setInsightReady(true);
      } catch {
        if (!isMounted) {
          return;
        }
        setInsightReady(false);
      }
    }

    void loadInsight();
    return () => {
      isMounted = false;
    };
  }, [filterState.from, filterState.to, slug]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 768px)");
    const apply = () => setIsCompactView(mediaQuery.matches);
    apply();
    const onChange = () => apply();
    mediaQuery.addEventListener("change", onChange);
    return () => mediaQuery.removeEventListener("change", onChange);
  }, []);

  /** “Clear filters” uses the full span of loaded sets for this exercise (not the 12-week landing default). */
  const fullHistoryClearDateRange = useMemo(
    () =>
      computeFullHistoryClearDateRange(
        isCardioExerciseSlug(slug) ? cardioRows : historyRows,
        getTodayYyyyMmDd(),
      ),
    [cardioRows, historyRows, slug],
  );

  const isExerciseFiltersFullyCleared =
    (isCardioExerciseSlug(slug) || !filterState.hideWarmups) &&
    filterState.from === fullHistoryClearDateRange.from &&
    filterState.to === fullHistoryClearDateRange.to;

  const exerciseInsight = useMemo(
    () =>
      buildExerciseProgressReport(
        insightSamples,
        { from: filterState.from, to: filterState.to },
        lifterProfile,
      ),
    [filterState.from, filterState.to, insightSamples, lifterProfile],
  );

  const filteredHistoryRows = useMemo(
    () =>
      filterExerciseHistoryRows(historyRows, {
        from: filterState.from,
        to: filterState.to,
        hideWarmups: filterState.hideWarmups,
      }),
    [historyRows, filterState.from, filterState.to, filterState.hideWarmups],
  );

  const filteredCardioRows = useMemo(
    () =>
      filterCardioHistoryRows(cardioRows, {
        from: filterState.from,
        to: filterState.to,
      }),
    [cardioRows, filterState.from, filterState.to],
  );

  const cardioChartPoints = useMemo(
    () => buildCardioSessionChartPoints(filteredCardioRows),
    [filteredCardioRows],
  );

  const hasWarmupSets = useMemo(() => historyRows.some((row) => row.isWarmup), [historyRows]);

  const workingRows = useMemo(
    () => filteredHistoryRows.filter((row) => !row.isWarmup),
    [filteredHistoryRows],
  );

  const historyStats = useMemo(
    () => summarizeExerciseHistory(filteredHistoryRows, { assistance }),
    [assistance, filteredHistoryRows],
  );

  const showSummaryTotal = !assistance && setsUseBaseWeight(workingRows);
  const showHistoryTotal = !assistance && setsUseBaseWeight(filteredHistoryRows);

  const bodyweightEntries = lifterProfile.bodyweightEntries;
  const chartLoadOptions = useMemo(
    () =>
      assistance
        ? { assistance: true as const, bodyweightEntries }
        : bodyweightPlusLoad
          ? { bodyweightPlusLoad: true as const, bodyweightEntries }
          : undefined,
    [assistance, bodyweightEntries, bodyweightPlusLoad],
  );

  const sessionWeightChartPoints = useMemo(
    () => buildExerciseSessionWeightChartPoints(filteredHistoryRows, chartLoadOptions),
    [chartLoadOptions, filteredHistoryRows],
  );

  const sessionE1rmChartPoints = useMemo(
    () => buildExerciseSessionE1rmChartPoints(filteredHistoryRows, chartLoadOptions),
    [chartLoadOptions, filteredHistoryRows],
  );

  const sessionVolumeChartPoints = useMemo(
    () => buildExerciseSessionVolumeChartPoints(filteredHistoryRows, chartLoadOptions),
    [chartLoadOptions, filteredHistoryRows],
  );

  /** Default date + session + set order (newest first, highest set first); same as Session date ↓ on wide layout. */
  const compactHistoryRows = useMemo(
    () => sortExerciseHistoryRowsCanonical([...filteredHistoryRows]),
    [filteredHistoryRows],
  );

  const bestSetRowKey = useMemo(
    () => bestSetRowKeyFor(workingRows, { assistance }),
    [assistance, workingRows],
  );

  const sortedTableRows = useMemo(
    () => sortExerciseHistoryTableRows(filteredHistoryRows, sortKey, sortDirection),
    [filteredHistoryRows, sortDirection, sortKey],
  );

  const historyTotalPages = historyPageCount(filteredHistoryRows.length, historyPageSize);
  const historyPageIndex = Math.min(historyPage, historyTotalPages);
  const pagedCompactHistoryRows = useMemo(
    () => sliceRowsForPage(compactHistoryRows, historyPageIndex, historyPageSize),
    [compactHistoryRows, historyPageIndex, historyPageSize],
  );
  const pagedTableRows = useMemo(
    () => sliceRowsForPage(sortedTableRows, historyPageIndex, historyPageSize),
    [historyPageIndex, historyPageSize, sortedTableRows],
  );

  function handleSort(nextKey: HistorySortKey) {
    setHistoryPage(1);
    if (sortKey === nextKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(nextKey);
    setSortDirection(nextKey === "performedOn" ? "desc" : "asc");
  }

  function handleHistoryPageSize(nextSize: HistoryPageSize) {
    setHistoryPageSize(nextSize);
    setHistoryPage(1);
  }

  const muscleArea = slug ? exerciseDetailMuscleArea(slug) : null;
  const exerciseTitle = (
    <ExerciseDetailHeading slug={slug} label={exerciseLabel || slug || "Exercise"} />
  );

  return (
    <PageShell>
      <DocumentTitle page={exerciseLabel.trim() ? exerciseLabel : null} />
      <section>
        {muscleArea ? (
          <MuscleAreaFigure
            title={exerciseTitle}
            label={muscleArea.label}
            primaryLabel={muscleArea.primary}
            secondaryLabel={muscleArea.secondary}
            primary={muscleArea.primaryArea}
            secondary={muscleArea.secondaryArea}
          />
        ) : (
          exerciseTitle
        )}
      </section>

      <section className="panel p-3 sm:p-5">
        {errorMessage ? (
          <StatusNotice message={errorMessage} tone="error" />
        ) : isLoading ? (
          <div className="space-y-3">
            <ContentPlaceholder
              label="Loading exercise history..."
              rowClassName={EXERCISE_CHART_HEIGHT_CLASS}
            />
            <ContentPlaceholder rows={EXERCISE_HISTORY_PLACEHOLDER_ROWS} />
          </div>
        ) : isNotFound ? (
          <p className="text-sm text-zinc-600">
            Exercise not found. Please check the link or open an exercise from the list.
          </p>
        ) : isCardioExerciseSlug(slug) ? (
          cardioRows.length === 0 ? (
            <p className="text-sm text-zinc-600">{exerciseHistoryEmptyMessage(slug ?? "")}</p>
          ) : (
            <div className="flex flex-col gap-4">
              <ExerciseFiltersSection
                shownCount={filteredCardioRows.length}
                totalCount={cardioRows.length}
                from={filterState.from}
                to={filterState.to}
                hideWarmups={false}
                hasWarmupSets={false}
                isFullyCleared={isExerciseFiltersFullyCleared}
                clearRange={fullHistoryClearDateRange}
                presetToday={presetToday}
                onCommit={commitExerciseFilters}
                countNoun="sessions"
              />
              {filteredCardioRows.length === 0 ? (
                <p className="text-sm text-zinc-600">No cardio sessions match the current filters.</p>
              ) : (
                <>
                  <CardioChartSection points={cardioChartPoints} />
                  <CardioHistorySection rows={filteredCardioRows} />
                </>
              )}
            </div>
          )
        ) : historyRows.length === 0 ? (
          <p className="text-sm text-zinc-600">
            {exerciseHistoryEmptyMessage(slug ?? "")}
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <ExerciseFiltersSection
              shownCount={filteredHistoryRows.length}
              totalCount={historyRows.length}
              from={filterState.from}
              to={filterState.to}
              hideWarmups={filterState.hideWarmups}
              hasWarmupSets={hasWarmupSets}
              isFullyCleared={isExerciseFiltersFullyCleared}
              clearRange={fullHistoryClearDateRange}
              presetToday={presetToday}
              onCommit={commitExerciseFilters}
            />
            {insightReady ? <ExerciseInsightPanel report={exerciseInsight} slug={slug ?? ""} /> : null}
            <SegmentedTabs<ExerciseDetailPanelTab>
              value={detailPanelTab}
              onChange={setDetailPanelTab}
              className="w-full"
              tabListAriaLabel="Exercise detail"
              a11yIdPrefix={EXERCISE_DETAIL_A11Y_PREFIX}
              buttonLayout="equal-row"
              buttonMinWidthClassName="min-w-0"
              options={[
                {
                  value: "data",
                  label: "Stats & history",
                  icon: <LayoutList className="h-3.5 w-3.5 shrink-0 text-zinc-600" aria-hidden />,
                },
                {
                  value: "charts",
                  label: "Charts",
                  icon: <LineChart className="h-3.5 w-3.5 shrink-0 text-zinc-600" aria-hidden />,
                },
              ]}
            />

            <div
              id={`${EXERCISE_DETAIL_A11Y_PREFIX}-panel-data`}
              role="tabpanel"
              aria-labelledby={`${EXERCISE_DETAIL_A11Y_PREFIX}-tab-data`}
              hidden={detailPanelTab !== "data"}
              className="flex flex-col gap-4"
            >
              <ExerciseSummarySection
                loggedSetCount={filteredHistoryRows.length}
                stats={historyStats}
                assistance={assistance}
                showTotal={showSummaryTotal}
              />
              <ExerciseSetHistorySection
                filteredCount={filteredHistoryRows.length}
                pagedCompactRows={pagedCompactHistoryRows}
                pagedTableRows={pagedTableRows}
                bestSetRowKey={bestSetRowKey}
                assistance={assistance}
                isCompactView={isCompactView}
                hideWarmups={filterState.hideWarmups}
                showTotal={showHistoryTotal}
                loadColumnLabel={loadColumnLabel}
                sortKey={sortKey}
                sortDirection={sortDirection}
                onSort={handleSort}
                pageSize={historyPageSize}
                onPageSizeChange={handleHistoryPageSize}
                page={historyPageIndex}
                totalPages={historyTotalPages}
                onPageChange={setHistoryPage}
                onClearFilters={() =>
                  commitExerciseFilters({
                    from: fullHistoryClearDateRange.from,
                    to: fullHistoryClearDateRange.to,
                    hideWarmups: false,
                  })
                }
              />
            </div>

            <div
              id={`${EXERCISE_DETAIL_A11Y_PREFIX}-panel-charts`}
              role="tabpanel"
              aria-labelledby={`${EXERCISE_DETAIL_A11Y_PREFIX}-tab-charts`}
              hidden={detailPanelTab !== "charts"}
              className="flex flex-col gap-4"
            >
              {detailPanelTab === "charts" ? (
                <ExerciseDetailCharts
                  weightPoints={sessionWeightChartPoints}
                  e1rmPoints={sessionE1rmChartPoints}
                  volumePoints={sessionVolumeChartPoints}
                  assistance={assistance}
                  bodyweightPlusLoad={bodyweightPlusLoad}
                  usesBaseWeight={showSummaryTotal}
                  events={planEvents}
                />
              ) : null}
            </div>
          </div>
        )}
      </section>
    </PageShell>
  );
}

function ExerciseDetailFallback() {
  return (
    <PageShell>
      <ExerciseDetailHeading label="Exercise" />
      <section className="panel p-3 sm:p-5">
        <div className="space-y-3">
          <ContentPlaceholder
            label="Loading exercise history..."
            rowClassName={EXERCISE_CHART_HEIGHT_CLASS}
          />
          <ContentPlaceholder rows={EXERCISE_HISTORY_PLACEHOLDER_ROWS} />
        </div>
      </section>
    </PageShell>
  );
}

export default function ExerciseDetailPage() {
  return (
    <Suspense fallback={<ExerciseDetailFallback />}>
      <ExerciseDetailPageContent />
    </Suspense>
  );
}
