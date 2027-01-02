import type { Dispatch, SetStateAction } from "react";
import type { Database } from "@/lib/supabase/database.types";
import { isAssistanceExercise } from "@/lib/assistance-exercise";
import { CARDIO_SET_MESSAGE, isCardioExerciseSlug } from "@/lib/cardio-exercise";
import { invalidateLoggedHistoryCaches } from "@/lib/logged-history-cache";
import { invalidateOverallLevelCacheForSlugs } from "@/lib/overall-level-cache";
import { APP_HOME_PATH } from "@/lib/app-paths";
import { PLAN_ALREADY_OPEN_MESSAGE } from "@/lib/plan-cycle";
import {
  MAX_OPEN_SESSIONS,
  OPEN_SESSION_LIMIT_MESSAGE,
  canMarkSessionCompleted,
  canStartOrContinueLogging,
  canUndoSessionCompleted,
  wouldStartSession,
} from "@/lib/session-lifecycle";
import { getTodayYyyyMmDd, isFutureSessionDate } from "@/lib/session-date";
import { supabaseBrowserClient } from "@/lib/supabase/browser";
import { loadEquipmentFromSlug } from "@/lib/loadable-weight";
import { suggestWarmups } from "@/lib/warmup-suggestion";
import { exerciseIdsToSkipOnComplete } from "./session-exercise-status";
import {
  compactSetNumbers,
  nextSetNumber,
  parseAddedSessionExercise,
  parseLoggedSetInput,
  parseSessionTargets,
  PLANNED_SESSION_SETS_MESSAGE,
  TARGETS_EXERCISE_MISSING,
} from "./session-input";
import {
  emptyAddExerciseDraft,
  emptySetDraft,
  exerciseLabelForSessionExercise,
  exerciseNoteForSave,
  maxSessionNotesLength,
  resolvedAddDraft,
  sessionExercisesAfterAdd,
  setsForSessionExercise,
  type AddExerciseDraft,
} from "./session-detail-model";
import { parseCardioForm, type CardioFormDraft } from "./session-cardio";
import { compactComposerAfterSavedSet } from "./session-log-primary";
import { activeExerciseQueryString } from "./session-active-exercise-url";
import {
  parseYyyyMmDdDateOnly,
  SESSION_DATE_HAS_SETS,
  sessionPerformedOnError,
  canEditSetAsWarmup,
  showWarmupSetToggle,
  type SessionSetDraft,
} from "./session-set-draft";

export type SessionRow = Database["public"]["Tables"]["workout_sessions"]["Row"];
export type SessionExerciseRow = Database["public"]["Tables"]["workout_session_exercises"]["Row"];
export type WorkoutSetRow = Database["public"]["Tables"]["workout_sets"]["Row"];
export type WorkoutCardioEntryRow = Database["public"]["Tables"]["workout_cardio_entries"]["Row"];

type RouterReplace = {
  replace: (href: string, options?: { scroll?: boolean }) => void;
};

export type SessionDetailActionDeps = {
  session: SessionRow | null;
  sessionId: string | undefined;
  sessionExercises: SessionExerciseRow[];
  workoutSets: WorkoutSetRow[];
  cardioEntries: WorkoutCardioEntryRow[];
  addDrafts: Record<string, Partial<SessionSetDraft>>;
  editDraft: SessionSetDraft;
  addExerciseDraft: AddExerciseDraft;
  targetsSets: string;
  targetsReps: string;
  targetsWeightKg: string;
  targetsSessionExerciseId: string | null;
  performedOnDraft: string;
  notesDraft: string;
  isCompactView: boolean;
  pathname: string;
  searchParams: { toString: () => string };
  exerciseLabels: Map<string, string>;
  exerciseSlugById: Map<string, string>;
  showError: (messageText: string) => void;
  showWarning: (messageText: string) => void;
  clearMessage: () => void;
  router: RouterReplace;
  setIsSavingSet: Dispatch<SetStateAction<boolean>>;
  setWorkoutSets: Dispatch<SetStateAction<WorkoutSetRow[]>>;
  setCardioEntries: Dispatch<SetStateAction<WorkoutCardioEntryRow[]>>;
  setCardioDrafts: Dispatch<SetStateAction<Record<string, CardioFormDraft>>>;
  setAddDrafts: Dispatch<SetStateAction<Record<string, Partial<SessionSetDraft>>>>;
  setCompactShowExtraSetComposer: Dispatch<SetStateAction<boolean>>;
  setPendingCompactSetFocusSessionExerciseId: Dispatch<SetStateAction<string | null>>;
  setEditingSetId: Dispatch<SetStateAction<string | null>>;
  setEditDraft: Dispatch<SetStateAction<SessionSetDraft>>;
  setIsDeleteSessionConfirmOpen: Dispatch<SetStateAction<boolean>>;
  setIsDeletingSession: Dispatch<SetStateAction<boolean>>;
  setSessionExercises: Dispatch<SetStateAction<SessionExerciseRow[]>>;
  setActiveExerciseIndex: Dispatch<SetStateAction<number>>;
  setIsAddExerciseSheetOpen: Dispatch<SetStateAction<boolean>>;
  setAddExerciseDraft: Dispatch<SetStateAction<AddExerciseDraft>>;
  setIsAddingExercise: Dispatch<SetStateAction<boolean>>;
  setTargetsSessionExerciseId: Dispatch<SetStateAction<string | null>>;
  setTargetsSets: Dispatch<SetStateAction<string>>;
  setTargetsReps: Dispatch<SetStateAction<string>>;
  setTargetsWeightKg: Dispatch<SetStateAction<string>>;
  setIsTargetsSheetOpen: Dispatch<SetStateAction<boolean>>;
  setIsSavingTargets: Dispatch<SetStateAction<boolean>>;
  setIsSavingExerciseNote: Dispatch<SetStateAction<boolean>>;
  setPerformedOnDraft: Dispatch<SetStateAction<string>>;
  setNotesDraft: Dispatch<SetStateAction<string>>;
  setSessionDetailsDateError: Dispatch<SetStateAction<string | null>>;
  setSessionDetailsNotesError: Dispatch<SetStateAction<string | null>>;
  setIsEditingSessionDetails: Dispatch<SetStateAction<boolean>>;
  setIsSavingSessionDetails: Dispatch<SetStateAction<boolean>>;
  setSession: Dispatch<SetStateAction<SessionRow | null>>;
  setIsMarkingCompleted: Dispatch<SetStateAction<boolean>>;
  /** Exercise ids whose account preference turns warmup suggestions off. */
  warmupSuggestionsDisabledExerciseIds: ReadonlySet<string>;
  /** Per-exercise cap; missing or null keeps the full warmup ladder. */
  maxWarmupSetsByExerciseId: ReadonlyMap<string, number | null>;
  /** Saved per-exercise increment. It replaces the equipment warmup scale. */
  progressionIncrementKgByExerciseId: ReadonlyMap<string, number | null>;
  onSessionCompleted?: (session: SessionRow) => void;
  onSessionReopened?: () => void;
};

export function createSessionDetailActions(deps: SessionDetailActionDeps) {
  const {
    session,
    sessionId,
    sessionExercises,
    workoutSets,
    cardioEntries,
    addDrafts,
    editDraft,
    addExerciseDraft,
    targetsSets,
    targetsReps,
    targetsWeightKg,
    targetsSessionExerciseId,
    performedOnDraft,
    notesDraft,
    isCompactView,
    pathname,
    searchParams,
    exerciseLabels,
    exerciseSlugById,
    showError,
    showWarning,
    clearMessage,
    router,
    setIsSavingSet,
    setWorkoutSets,
    setCardioEntries,
    setCardioDrafts,
    setAddDrafts,
    setCompactShowExtraSetComposer,
    setPendingCompactSetFocusSessionExerciseId,
    setEditingSetId,
    setEditDraft,
    setIsDeleteSessionConfirmOpen,
    setIsDeletingSession,
    setSessionExercises,
    setActiveExerciseIndex,
    setIsAddExerciseSheetOpen,
    setAddExerciseDraft,
    setIsAddingExercise,
    setTargetsSessionExerciseId,
    setTargetsSets,
    setTargetsReps,
    setTargetsWeightKg,
    setIsTargetsSheetOpen,
    setIsSavingTargets,
    setIsSavingExerciseNote,
    setPerformedOnDraft,
    setNotesDraft,
    setSessionDetailsDateError,
    setSessionDetailsNotesError,
    setIsEditingSessionDetails,
    setIsSavingSessionDetails,
    setSession,
    setIsMarkingCompleted,
    warmupSuggestionsDisabledExerciseIds,
    maxWarmupSetsByExerciseId,
    progressionIncrementKgByExerciseId,
  } = deps;

  function labelFor(sessionExerciseId: string) {
    return exerciseLabelForSessionExercise(sessionExercises, exerciseLabels, sessionExerciseId);
  }

  function slugForSessionExercise(sessionExerciseId: string): string | undefined {
    const exercise = sessionExercises.find((item) => item.id === sessionExerciseId);
    return exercise ? exerciseSlugById.get(exercise.exercise_id) : undefined;
  }

  /** A working set on a main lift changes the cached level. Warmups do not. */
  function dropLevelCacheForWorkingSet(sessionExerciseId: string) {
    const slug = slugForSessionExercise(sessionExerciseId);
    if (slug) {
      invalidateOverallLevelCacheForSlugs([slug]);
    }
  }

  function dropLevelCacheForSessionDate() {
    const slugs = sessionExercises.flatMap((exercise) => {
      const slug = exerciseSlugById.get(exercise.exercise_id);
      const hasWorkingSet = workoutSets.some(
        (set) => set.session_exercise_id === exercise.id && !set.is_warmup && set.reps > 0,
      );
      return slug && hasWorkingSet ? [slug] : [];
    });
    invalidateOverallLevelCacheForSlugs(slugs);
  }

  function lifecycleFields(row: SessionRow) {
    return {
      performedOn: row.performed_on,
      startedAt: row.started_at,
      completedAt: row.completed_at,
    };
  }

  async function countOtherOpenSessions(currentSessionId: string): Promise<number | null> {
    const { count, error } = await supabaseBrowserClient
      .from("workout_sessions")
      .select("id", { count: "exact", head: true })
      .not("started_at", "is", null)
      .is("completed_at", null)
      .neq("id", currentSessionId);
    if (error || count == null) {
      return null;
    }
    return count;
  }

  /**
   * Enforces the open-session limit and sets started_at on the first logged set.
   * Returns false when the caller should abort the set insert.
   */
  async function prepareSessionForLogging(): Promise<boolean> {
    if (!session || !sessionId) {
      return false;
    }
    if (isFutureSessionDate(session.performed_on)) {
      showWarning(PLANNED_SESSION_SETS_MESSAGE);
      return false;
    }

    const fields = lifecycleFields(session);
    const otherOpenSessionCount = wouldStartSession(fields)
      ? await countOtherOpenSessions(sessionId)
      : 0;
    if (otherOpenSessionCount == null) {
      showError("Could not check open workout sessions.");
      return false;
    }

    const gate = canStartOrContinueLogging({
      targetSessionId: sessionId,
      target: fields,
      otherOpenSessionCount,
    });
    if (!gate.ok) {
      showError(gate.message);
      return false;
    }

    if (!wouldStartSession(fields)) {
      return true;
    }

    const startedAt = new Date().toISOString();
    const { data, error } = await supabaseBrowserClient
      .from("workout_sessions")
      .update({ started_at: startedAt })
      .eq("id", sessionId)
      .is("started_at", null)
      .select(
        "id, user_id, performed_on, notes, created_at, updated_at, source_template_id, plan_id, plan_day_id, plan_version, started_at, completed_at",
      )
      .maybeSingle();

    if (error) {
      if (/open workout session limit|idx_workout_sessions_one_in_progress|unique/i.test(error.message)) {
        showError(OPEN_SESSION_LIMIT_MESSAGE);
      } else {
        showError(`Could not start this workout session: ${error.message}`);
      }
      return false;
    }

    if (data) {
      setSession(data);
    } else {
      // Another request may have started this session; reload started_at.
      const { data: refreshed } = await supabaseBrowserClient
        .from("workout_sessions")
        .select(
          "id, user_id, performed_on, notes, created_at, updated_at, source_template_id, plan_id, plan_day_id, plan_version, started_at, completed_at",
        )
        .eq("id", sessionId)
        .single();
      if (refreshed) {
        setSession(refreshed);
      }
    }

    invalidateLoggedHistoryCaches();
    return true;
  }

  async function handleAddSet(sessionExerciseId: string) {
    const sessionExerciseForKind = sessionExercises.find((item) => item.id === sessionExerciseId);
    if (isCardioExerciseSlug(sessionExerciseForKind ? exerciseSlugById.get(sessionExerciseForKind.exercise_id) : null)) {
      showError(CARDIO_SET_MESSAGE);
      return;
    }
    const draft = resolvedAddDraft(sessionExercises, workoutSets, addDrafts, sessionExerciseId);
    const logged = parseLoggedSetInput(draft.reps, draft.weightKg);
    if (!logged.ok) {
      showError(logged.message);
      return;
    }

    const existingSets = setsForSessionExercise(workoutSets, sessionExerciseId);
    const setNumber = nextSetNumber(existingSets.map((set) => set.set_number));
    const previousSet = existingSets[existingSets.length - 1] ?? null;
    const isWarmup = showWarmupSetToggle(previousSet?.is_warmup ?? null) && draft.isWarmup;

    setIsSavingSet(true);
    const prepared = await prepareSessionForLogging();
    if (!prepared) {
      setIsSavingSet(false);
      return;
    }

    const { data, error } = await supabaseBrowserClient
      .from("workout_sets")
      .insert({
        session_exercise_id: sessionExerciseId,
        set_number: setNumber,
        reps: logged.reps,
        weight_kg: logged.weightKg,
        is_warmup: isWarmup,
      })
      .select("*")
      .single();

    if (error || !data) {
      showError(`Could not add set: ${error?.message ?? "Unknown error"}`);
      setIsSavingSet(false);
      return;
    }

    invalidateLoggedHistoryCaches();
    if (!isWarmup) {
      dropLevelCacheForWorkingSet(sessionExerciseId);
    }
    setWorkoutSets((prev) => [...prev, data]);
    const sessionExercise = sessionExercises.find((item) => item.id === sessionExerciseId);
    const mergedForExercise = [...setsForSessionExercise(workoutSets, sessionExerciseId), data].sort(
      (a, b) => a.set_number - b.set_number,
    );
    const nextWorkingSetCount = mergedForExercise.filter((set) => !set.is_warmup).length;
    const nextSuggested = resolvedAddDraft(
      sessionExercise ? [sessionExercise] : [],
      mergedForExercise,
      {},
      sessionExerciseId,
    );
    setAddDrafts((prev) => ({
      ...prev,
      [sessionExerciseId]: nextSuggested,
    }));
    clearMessage();
    if (isCompactView) {
      const afterSave = compactComposerAfterSavedSet({
        savedSetIsWarmup: Boolean(data.is_warmup),
        workingSetCount: nextWorkingSetCount,
        targetSets: sessionExercise?.target_sets ?? null,
      });
      setCompactShowExtraSetComposer(afterSave.showExtraSetComposer);
      if (afterSave.focusNewSet) {
        setPendingCompactSetFocusSessionExerciseId(sessionExerciseId);
      }
    }
    setIsSavingSet(false);
  }

  async function handleAddWarmups(sessionExerciseId: string) {
    const sessionExerciseForKind = sessionExercises.find((item) => item.id === sessionExerciseId);
    if (isCardioExerciseSlug(sessionExerciseForKind ? exerciseSlugById.get(sessionExerciseForKind.exercise_id) : null)) {
      showError(CARDIO_SET_MESSAGE);
      return;
    }
    const existingSets = setsForSessionExercise(workoutSets, sessionExerciseId);
    if (existingSets.length > 0) {
      return;
    }

    const sessionExercise = sessionExercises.find((item) => item.id === sessionExerciseId);
    if (sessionExercise && warmupSuggestionsDisabledExerciseIds.has(sessionExercise.exercise_id)) {
      return;
    }
    const suggestion = suggestWarmups({
      targetWeightKg: sessionExercise?.target_weight_kg ?? null,
      baseWeightKg: sessionExercise?.base_weight_kg ?? null,
      maxSteps: sessionExercise
        ? (maxWarmupSetsByExerciseId.get(sessionExercise.exercise_id) ?? null)
        : null,
      equipment: loadEquipmentFromSlug(
        sessionExercise ? exerciseSlugById.get(sessionExercise.exercise_id) : null,
      ),
      incrementKg: sessionExercise
        ? (progressionIncrementKgByExerciseId.get(sessionExercise.exercise_id) ?? null)
        : null,
    });
    if (suggestion.status !== "steps" || suggestion.steps.length === 0) {
      return;
    }

    setIsSavingSet(true);
    const prepared = await prepareSessionForLogging();
    if (!prepared) {
      setIsSavingSet(false);
      return;
    }

    const rows = suggestion.steps.map((step, index) => ({
      session_exercise_id: sessionExerciseId,
      set_number: index + 1,
      reps: step.reps,
      weight_kg: step.loadedKg,
      is_warmup: true,
    }));

    const { data, error } = await supabaseBrowserClient.from("workout_sets").insert(rows).select("*");

    if (error || !data || data.length === 0) {
      showError(`Could not add warmups: ${error?.message ?? "Unknown error"}`);
      setIsSavingSet(false);
      return;
    }

    invalidateLoggedHistoryCaches();
    setWorkoutSets((prev) => [...prev, ...data]);
    clearMessage();
    setIsSavingSet(false);
  }

  function startEdit(set: WorkoutSetRow) {
    setEditingSetId(set.id);
    setEditDraft({
      reps: String(set.reps),
      weightKg: set.weight_kg == null ? "" : String(set.weight_kg),
      isWarmup: set.is_warmup,
    });
  }

  function cancelEdit() {
    setEditingSetId(null);
    setEditDraft(emptySetDraft);
  }

  async function saveEdit(setId: string) {
    const logged = parseLoggedSetInput(editDraft.reps, editDraft.weightKg);
    if (!logged.ok) {
      showError(logged.message);
      return;
    }

    const edited = workoutSets.find((set) => set.id === setId);
    const exerciseSets = edited
      ? setsForSessionExercise(workoutSets, edited.session_exercise_id)
      : [];
    const isWarmup = canEditSetAsWarmup(exerciseSets, setId) && editDraft.isWarmup;

    setIsSavingSet(true);

    const { data, error } = await supabaseBrowserClient
      .from("workout_sets")
      .update({
        reps: logged.reps,
        weight_kg: logged.weightKg,
        is_warmup: isWarmup,
      })
      .eq("id", setId)
      .select("*")
      .single();

    if (error || !data) {
      showError(`Could not update set: ${error?.message ?? "Unknown error"}`);
      setIsSavingSet(false);
      return;
    }

    invalidateLoggedHistoryCaches();
    const previousSet = workoutSets.find((item) => item.id === setId);
    if (!isWarmup || (previousSet != null && !previousSet.is_warmup)) {
      dropLevelCacheForWorkingSet(data.session_exercise_id);
    }
    const exerciseLabel = previousSet ? labelFor(previousSet.session_exercise_id) : "exercise";
    setWorkoutSets((prev) => prev.map((item) => (item.id === setId ? data : item)));
    setEditingSetId(null);
    setEditDraft(emptySetDraft);
    clearMessage();
    setIsSavingSet(false);
  }

  async function deleteSet(setId: string) {
    setIsSavingSet(true);

    const deletedSet = workoutSets.find((set) => set.id === setId);
    const { error } = await supabaseBrowserClient.from("workout_sets").delete().eq("id", setId);
    if (error) {
      showError(`Could not delete set: ${error.message}`);
      setIsSavingSet(false);
      return;
    }

    invalidateLoggedHistoryCaches();
    if (deletedSet && !deletedSet.is_warmup) {
      dropLevelCacheForWorkingSet(deletedSet.session_exercise_id);
    }
    const renumberedById = new Map<string, WorkoutSetRow>();
    if (deletedSet) {
      const remaining = setsForSessionExercise(workoutSets, deletedSet.session_exercise_id).filter(
        (set) => set.id !== setId,
      );
      for (const update of compactSetNumbers(remaining)) {
        const { data, error: renumberError } = await supabaseBrowserClient
          .from("workout_sets")
          .update({ set_number: update.setNumber })
          .eq("id", update.id)
          .select("*")
          .single();
        if (renumberError || !data) {
          showError(`Could not renumber sets: ${renumberError?.message ?? "Unknown error"}`);
          setWorkoutSets((prev) =>
            prev
              .filter((set) => set.id !== setId)
              .map((set) => renumberedById.get(set.id) ?? set),
          );
          setIsSavingSet(false);
          return;
        }
        renumberedById.set(update.id, data);
      }
    }
    setWorkoutSets((prev) =>
      prev.filter((set) => set.id !== setId).map((set) => renumberedById.get(set.id) ?? set),
    );
    if (deletedSet) {
      const sessionExerciseId = deletedSet.session_exercise_id;
      const setsBefore = setsForSessionExercise(workoutSets, sessionExerciseId);
      const setsAfter = setsBefore.filter((set) => set.id !== setId);
      const sessionExercise = sessionExercises.find((item) => item.id === sessionExerciseId);
      const autoBefore = resolvedAddDraft(
        sessionExercise ? [sessionExercise] : [],
        setsBefore,
        {},
        sessionExerciseId,
      );
      const autoAfter = resolvedAddDraft(
        sessionExercise ? [sessionExercise] : [],
        setsAfter,
        {},
        sessionExerciseId,
      );
      const addDefaultsChanged =
        autoBefore.reps !== autoAfter.reps ||
        autoBefore.weightKg !== autoAfter.weightKg ||
        autoBefore.isWarmup !== autoAfter.isWarmup;

      if (addDefaultsChanged) {
        setAddDrafts((prev) => {
          const next = { ...prev };
          delete next[sessionExerciseId];
          return next;
        });
      }
    }
    clearMessage();
    setIsSavingSet(false);
  }

  async function deleteSession() {
    if (!sessionId) {
      return;
    }
    setIsDeleteSessionConfirmOpen(false);
    setIsDeletingSession(true);
    clearMessage();

    const sessionExerciseIds = sessionExercises.map((item) => item.id);
    if (sessionExerciseIds.length > 0) {
      const { error: setsDeleteError } = await supabaseBrowserClient
        .from("workout_sets")
        .delete()
        .in("session_exercise_id", sessionExerciseIds);
      if (setsDeleteError) {
        showError(`Could not delete workout sets: ${setsDeleteError.message}`);
        setIsDeletingSession(false);
        return;
      }

      const { error: sessionExercisesDeleteError } = await supabaseBrowserClient
        .from("workout_session_exercises")
        .delete()
        .eq("session_id", sessionId);
      if (sessionExercisesDeleteError) {
        showError(`Could not delete session exercises: ${sessionExercisesDeleteError.message}`);
        setIsDeletingSession(false);
        return;
      }
    }

    const { error: sessionDeleteError } = await supabaseBrowserClient
      .from("workout_sessions")
      .delete()
      .eq("id", sessionId);
    if (sessionDeleteError) {
      showError(`Could not delete workout session: ${sessionDeleteError.message}`);
      setIsDeletingSession(false);
      return;
    }

    invalidateLoggedHistoryCaches();
    dropLevelCacheForSessionDate();
    router.replace(APP_HOME_PATH);
  }

  async function addExerciseToSession() {
    if (!sessionId) {
      return;
    }
    const added = parseAddedSessionExercise({
      exerciseId: addExerciseDraft.exerciseId,
      alreadyInSession: sessionExercises.some((row) => row.exercise_id === addExerciseDraft.exerciseId),
      targetSets: addExerciseDraft.targetSets,
      targetReps: addExerciseDraft.targetReps,
      targetWeightKg: addExerciseDraft.targetWeightKg,
      baseWeightKg: addExerciseDraft.baseWeightKg,
      omitBaseWeight: isAssistanceExercise(
        exerciseSlugById.get(addExerciseDraft.exerciseId),
      ),
      omitStrengthTargets: isCardioExerciseSlug(
        exerciseSlugById.get(addExerciseDraft.exerciseId),
      ),
    });
    if (!added.ok) {
      if (added.tone === "warning") {
        showWarning(added.message);
      } else {
        showError(added.message);
      }
      return;
    }

    const nextPosition =
      sessionExercises.length > 0 ? Math.max(...sessionExercises.map((row) => row.position)) + 1 : 1;

    setIsAddingExercise(true);

    const { data, error } = await supabaseBrowserClient
      .from("workout_session_exercises")
      .insert({
        session_id: sessionId,
        exercise_id: addExerciseDraft.exerciseId,
        position: nextPosition,
        base_weight_kg: added.baseWeightKg,
        target_sets: added.targetSets,
        target_reps: added.targetReps,
        target_weight_kg: added.targetWeightKg,
        notes: addExerciseDraft.notes.trim() ? addExerciseDraft.notes.trim() : null,
      })
      .select("*")
      .single();

    if (error || !data) {
      showError(`Could not add exercise: ${error?.message ?? "Unknown error"}`);
      setIsAddingExercise(false);
      return;
    }

    invalidateLoggedHistoryCaches();
    const nextExercises = sessionExercisesAfterAdd(sessionExercises, data);
    setSessionExercises(nextExercises.sessionExercises);
    if (isCompactView) {
      setActiveExerciseIndex(nextExercises.activeIndex);
      const qs = activeExerciseQueryString({
        searchString: searchParams.toString(),
        activeExerciseIndex: nextExercises.activeIndex,
        activeExerciseId: data.id,
      });
      if (qs !== null) {
        router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
      }
      setIsAddExerciseSheetOpen(false);
    }
    clearMessage();
    setAddExerciseDraft(emptyAddExerciseDraft);
    setIsAddingExercise(false);
  }

  function startTargetsEdit(sessionExercise: SessionExerciseRow, mode: "inline" | "sheet") {
    setTargetsSessionExerciseId(sessionExercise.id);
    setTargetsSets(sessionExercise.target_sets == null ? "" : String(sessionExercise.target_sets));
    setTargetsReps(sessionExercise.target_reps == null ? "" : String(sessionExercise.target_reps));
    setTargetsWeightKg(
      sessionExercise.target_weight_kg == null ? "" : String(sessionExercise.target_weight_kg),
    );
    setIsTargetsSheetOpen(mode === "sheet");
  }

  function cancelTargetsEdit() {
    setIsTargetsSheetOpen(false);
    setTargetsSessionExerciseId(null);
  }

  async function saveTargetsForExercise() {
    if (!targetsSessionExerciseId) {
      showError(TARGETS_EXERCISE_MISSING);
      return;
    }

    const targets = parseSessionTargets({
      targetSets: targetsSets,
      targetReps: targetsReps,
      targetWeightKg: targetsWeightKg,
    });
    if (!targets.ok) {
      showError(targets.message);
      return;
    }

    setIsSavingTargets(true);

    const { data, error } = await supabaseBrowserClient
      .from("workout_session_exercises")
      .update({
        target_sets: targets.targetSets,
        target_reps: targets.targetReps,
        target_weight_kg: targets.targetWeightKg,
      })
      .eq("id", targetsSessionExerciseId)
      .select("*")
      .single();

    if (error || !data) {
      showError(`Could not update targets: ${error?.message ?? "Unknown error"}`);
      setIsSavingTargets(false);
      return;
    }

    invalidateLoggedHistoryCaches();
    setSessionExercises((prev) => prev.map((item) => (item.id === targetsSessionExerciseId ? data : item)));
    setIsSavingTargets(false);
    setIsTargetsSheetOpen(false);
    setTargetsSessionExerciseId(null);
    clearMessage();
  }

  async function saveExerciseNote(sessionExerciseId: string, notes: string | null) {
    if (!sessionId) {
      return;
    }
    const parsed = exerciseNoteForSave(notes ?? "");
    if (!parsed.ok) {
      showError(parsed.message);
      throw new Error(parsed.message);
    }

    setIsSavingExerciseNote(true);
    const { data, error } = await supabaseBrowserClient
      .from("workout_session_exercises")
      .update({ notes: parsed.notes })
      .eq("id", sessionExerciseId)
      .eq("session_id", sessionId)
      .select("*")
      .single();

    if (error || !data) {
      showError(`Could not update the exercise notes: ${error?.message ?? "Unknown error"}`);
      setIsSavingExerciseNote(false);
      throw new Error(error?.message ?? "Could not update the exercise notes.");
    }

    invalidateLoggedHistoryCaches();
    setSessionExercises((prev) => prev.map((item) => (item.id === sessionExerciseId ? data : item)));
    setIsSavingExerciseNote(false);
    clearMessage();
  }

  function beginEditingSessionDetails() {
    if (!session) {
      return;
    }
    setPerformedOnDraft(session.performed_on);
    setNotesDraft(session.notes ?? "");
    setSessionDetailsDateError(null);
    setSessionDetailsNotesError(null);
    setIsEditingSessionDetails(true);
  }

  function cancelEditingSessionDetails() {
    if (!session) {
      setIsEditingSessionDetails(false);
      return;
    }
    setPerformedOnDraft(session.performed_on);
    setNotesDraft(session.notes ?? "");
    setSessionDetailsDateError(null);
    setSessionDetailsNotesError(null);
    setIsEditingSessionDetails(false);
  }

  async function saveSessionDetails(): Promise<boolean> {
    if (!sessionId || !session) {
      return false;
    }

    setSessionDetailsDateError(null);
    setSessionDetailsNotesError(null);

    const parsedDate = parseYyyyMmDdDateOnly(performedOnDraft);
    if (!parsedDate) {
      setSessionDetailsDateError(sessionPerformedOnError(performedOnDraft));
      return false;
    }

    if (workoutSets.length > 0 && isFutureSessionDate(parsedDate)) {
      setSessionDetailsDateError(SESSION_DATE_HAS_SETS);
      return false;
    }

    if (notesDraft.length > maxSessionNotesLength) {
      setSessionDetailsNotesError(
        `Session notes cannot be longer than ${maxSessionNotesLength} characters.`,
      );
      return false;
    }

    const notesTrimmed = notesDraft.trim();
    const notesPayload = notesTrimmed.length > 0 ? notesTrimmed : null;

    setIsSavingSessionDetails(true);
    clearMessage();

    const { data, error } = await supabaseBrowserClient
      .from("workout_sessions")
      .update({
        performed_on: parsedDate,
        notes: notesPayload,
      })
      .eq("id", sessionId)
      .select(
        "id, user_id, performed_on, notes, created_at, updated_at, source_template_id, plan_id, plan_day_id, plan_version, started_at, completed_at",
      )
      .single();

    if (error || !data) {
      const msg = error?.message ?? "Unknown error";
      if (/open plan session limit/i.test(msg)) {
        showWarning(PLAN_ALREADY_OPEN_MESSAGE);
      } else if (/row level security|rls|permission denied|violates row-level/i.test(msg)) {
        showError("You can only update your own workout sessions.");
      } else {
        showError(`Could not update session: ${msg}`);
      }
      setIsSavingSessionDetails(false);
      return false;
    }

    invalidateLoggedHistoryCaches();
    if (parsedDate !== session.performed_on) {
      dropLevelCacheForSessionDate();
    }
    setSession(data);
    setPerformedOnDraft(data.performed_on);
    setNotesDraft(data.notes ?? "");
    setIsEditingSessionDetails(false);
    clearMessage();
    setIsSavingSessionDetails(false);
    return true;
  }

  async function moveSessionToToday() {
    if (!sessionId || !session || !isFutureSessionDate(session.performed_on)) {
      return;
    }
    setIsSavingSessionDetails(true);
    clearMessage();
    setSessionDetailsDateError(null);

    const { data, error } = await supabaseBrowserClient
      .from("workout_sessions")
      .update({ performed_on: getTodayYyyyMmDd() })
      .eq("id", sessionId)
      .select(
        "id, user_id, performed_on, notes, created_at, updated_at, source_template_id, plan_id, plan_day_id, plan_version, started_at, completed_at",
      )
      .single();

    if (error || !data) {
      const msg = error?.message ?? "Unknown error";
      if (/open plan session limit/i.test(msg)) {
        showWarning(PLAN_ALREADY_OPEN_MESSAGE);
      } else if (/row level security|rls|permission denied|violates row-level/i.test(msg)) {
        showError("You can only update your own workout sessions.");
      } else {
        showError(`Could not update session: ${msg}`);
      }
      setIsSavingSessionDetails(false);
      return;
    }

    invalidateLoggedHistoryCaches();
    dropLevelCacheForSessionDate();
    setSession(data);
    setPerformedOnDraft(data.performed_on);
    setNotesDraft(data.notes ?? "");
    setIsEditingSessionDetails(false);
    clearMessage();
    setIsSavingSessionDetails(false);
  }

  async function markSessionCompleted() {
    if (!session || !sessionId) {
      return;
    }
    if (!canMarkSessionCompleted(lifecycleFields(session))) {
      showWarning("This workout session is already completed or still upcoming.");
      return;
    }

    setIsMarkingCompleted(true);
    const skippedExerciseIds = exerciseIdsToSkipOnComplete(
      sessionExercises.map((exercise) => ({ id: exercise.id, notDone: exercise.not_done })),
      workoutSets.map((set) => ({ sessionExerciseId: set.session_exercise_id })),
      cardioEntries.map((entry) => entry.session_exercise_id),
    );
    if (skippedExerciseIds.length > 0) {
      const { error: skipError } = await supabaseBrowserClient
        .from("workout_session_exercises")
        .update({ not_done: true })
        .in("id", skippedExerciseIds);
      if (skipError) {
        showError(`Could not mark empty exercises as skipped: ${skipError.message}`);
        setIsMarkingCompleted(false);
        return;
      }
    }

    const completedAt = new Date().toISOString();
    const { data, error } = await supabaseBrowserClient
      .from("workout_sessions")
      .update({ completed_at: completedAt })
      .eq("id", sessionId)
      .is("completed_at", null)
      .select(
        "id, user_id, performed_on, notes, created_at, updated_at, source_template_id, plan_id, plan_day_id, plan_version, started_at, completed_at",
      )
      .maybeSingle();

    if (error) {
      showError(`Could not finish this session: ${error.message}`);
      setIsMarkingCompleted(false);
      return;
    }

    if (!data) {
      showWarning("This workout session is already completed.");
      setIsMarkingCompleted(false);
      return;
    }

    if (skippedExerciseIds.length > 0) {
      const skippedIds = new Set(skippedExerciseIds);
      setSessionExercises((prev) =>
        prev.map((exercise) =>
          skippedIds.has(exercise.id) ? { ...exercise, not_done: true } : exercise,
        ),
      );
    }

    invalidateLoggedHistoryCaches();
    setSession(data);
    clearMessage();
    setIsMarkingCompleted(false);
    deps.onSessionCompleted?.(data);
  }

  async function undoSessionCompleted() {
    if (!session || !sessionId) {
      return;
    }
    if (!canUndoSessionCompleted(lifecycleFields(session))) {
      showWarning("This workout session is not completed.");
      return;
    }

    if (session.plan_id) {
      const { count, error: openPlanError } = await supabaseBrowserClient
        .from("workout_sessions")
        .select("id", { count: "exact", head: true })
        .eq("plan_id", session.plan_id)
        .is("completed_at", null)
        .lte("performed_on", getTodayYyyyMmDd())
        .neq("id", sessionId);
      if (openPlanError) {
        showError("Could not check the plan.");
        return;
      }
      if ((count ?? 0) >= 1) {
        showWarning(PLAN_ALREADY_OPEN_MESSAGE);
        return;
      }
    }

    setIsMarkingCompleted(true);
    if (session.started_at != null) {
      const otherOpenSessionCount = await countOtherOpenSessions(sessionId);
      if (otherOpenSessionCount == null) {
        showError("Could not check open workout sessions.");
        setIsMarkingCompleted(false);
        return;
      }
      if (otherOpenSessionCount >= MAX_OPEN_SESSIONS) {
        showWarning(OPEN_SESSION_LIMIT_MESSAGE);
        setIsMarkingCompleted(false);
        return;
      }
    }

    const { data, error } = await supabaseBrowserClient
      .from("workout_sessions")
      .update({ completed_at: null })
      .eq("id", sessionId)
      .not("completed_at", "is", null)
      .select(
        "id, user_id, performed_on, notes, created_at, updated_at, source_template_id, plan_id, plan_day_id, plan_version, started_at, completed_at",
      )
      .maybeSingle();

    if (error) {
      const msg = error.message ?? "";
      if (/open plan session limit/i.test(msg)) {
        showWarning(PLAN_ALREADY_OPEN_MESSAGE);
      } else if (/open workout session limit|duplicate|unique|one_in_progress/i.test(msg)) {
        showWarning(OPEN_SESSION_LIMIT_MESSAGE);
      } else {
        showError(`Could not reopen this session: ${msg}`);
      }
      setIsMarkingCompleted(false);
      return;
    }

    if (!data) {
      showWarning("This workout session is not completed.");
      setIsMarkingCompleted(false);
      return;
    }

    invalidateLoggedHistoryCaches();
    setSession(data);
    clearMessage();
    setIsMarkingCompleted(false);
    deps.onSessionReopened?.();
  }

  async function saveCardio(sessionExerciseId: string, draft: CardioFormDraft) {
    if (!isCardioExerciseSlug(slugForSessionExercise(sessionExerciseId))) {
      showError(CARDIO_SET_MESSAGE);
      return;
    }
    const parsed = parseCardioForm(draft);
    if (!parsed.ok) {
      showError(parsed.message);
      return;
    }

    setIsSavingSet(true);
    const prepared = await prepareSessionForLogging();
    if (!prepared) {
      setIsSavingSet(false);
      return;
    }

    const { data, error } = await supabaseBrowserClient
      .from("workout_cardio_entries")
      .upsert({
        session_exercise_id: sessionExerciseId,
        duration_seconds: parsed.value.durationSeconds,
        distance_meters: parsed.value.distanceMeters,
        rpe: parsed.value.rpe,
        avg_heart_rate_bpm: parsed.value.avgHeartRateBpm,
        notes: parsed.value.notes,
      })
      .select("*")
      .single();

    if (error || !data) {
      showError(`Could not save cardio: ${error?.message ?? "Unknown error"}`);
      setIsSavingSet(false);
      return;
    }

    invalidateLoggedHistoryCaches();
    setCardioEntries((prev) => [
      ...prev.filter((entry) => entry.session_exercise_id !== sessionExerciseId),
      data,
    ]);
    setCardioDrafts((prev) => {
      const next = { ...prev };
      delete next[sessionExerciseId];
      return next;
    });
    clearMessage();
    setIsSavingSet(false);
  }

  async function clearCardio(sessionExerciseId: string) {
    setIsSavingSet(true);
    const { error } = await supabaseBrowserClient
      .from("workout_cardio_entries")
      .delete()
      .eq("session_exercise_id", sessionExerciseId);
    if (error) {
      showError(`Could not clear cardio: ${error.message}`);
      setIsSavingSet(false);
      return;
    }
    invalidateLoggedHistoryCaches();
    setCardioEntries((prev) => prev.filter((entry) => entry.session_exercise_id !== sessionExerciseId));
    setCardioDrafts((prev) => {
      const next = { ...prev };
      delete next[sessionExerciseId];
      return next;
    });
    clearMessage();
    setIsSavingSet(false);
  }

  return {
    handleAddSet,
    handleAddWarmups,
    startEdit,
    cancelEdit,
    saveEdit,
    deleteSet,
    deleteSession,
    addExerciseToSession,
    startTargetsEdit,
    cancelTargetsEdit,
    saveTargetsForExercise,
    saveExerciseNote,
    beginEditingSessionDetails,
    cancelEditingSessionDetails,
    saveSessionDetails,
    moveSessionToToday,
    markSessionCompleted,
    undoSessionCompleted,
    saveCardio,
    clearCardio,
  };
}
