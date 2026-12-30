"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { invalidateLoggedHistoryCaches } from "@/lib/logged-history-cache";
import {
  deleteLogsForSkippedSessionExercises,
  withoutSkippedExerciseLogs,
} from "@/lib/skipped-exercise-logs";
import { supabaseBrowserClient } from "@/lib/supabase/browser";
import type {
  SessionExerciseRow,
  WorkoutCardioEntryRow,
  WorkoutSetRow,
} from "./session-detail-actions";

/** Optimistically toggles an exercise's Skipped flag, rolling back and reporting on failure. */
export function useToggleExerciseNotDone(input: {
  setSessionExercises: Dispatch<SetStateAction<SessionExerciseRow[]>>;
  workoutSets: WorkoutSetRow[];
  setWorkoutSets: Dispatch<SetStateAction<WorkoutSetRow[]>>;
  cardioEntries: WorkoutCardioEntryRow[];
  setCardioEntries: Dispatch<SetStateAction<WorkoutCardioEntryRow[]>>;
  showError: (messageText: string) => void;
}) {
  const {
    setSessionExercises,
    workoutSets,
    setWorkoutSets,
    cardioEntries,
    setCardioEntries,
    showError,
  } = input;
  const [savingNotDoneId, setSavingNotDoneId] = useState<string | null>(null);

  async function toggleExerciseNotDone(sessionExercise: SessionExerciseRow) {
    if (savingNotDoneId === sessionExercise.id) {
      return;
    }
    const next = !sessionExercise.not_done;
    const previousSets = workoutSets;
    const previousCardio = cardioEntries;
    setSavingNotDoneId(sessionExercise.id);
    setSessionExercises((prev) =>
      prev.map((item) => (item.id === sessionExercise.id ? { ...item, not_done: next } : item)),
    );
    if (next) {
      const cleared = withoutSkippedExerciseLogs(
        [sessionExercise.id],
        previousSets,
        previousCardio,
      );
      setWorkoutSets(cleared.workoutSets);
      setCardioEntries(cleared.cardioEntries);
    }
    const { error } = await supabaseBrowserClient
      .from("workout_session_exercises")
      .update({ not_done: next })
      .eq("id", sessionExercise.id);
    if (error) {
      setSessionExercises((prev) =>
        prev.map((item) =>
          item.id === sessionExercise.id ? { ...item, not_done: !next } : item,
        ),
      );
      if (next) {
        setWorkoutSets(previousSets);
        setCardioEntries(previousCardio);
      }
      showError(`Could not update this exercise: ${error.message}`);
      setSavingNotDoneId(null);
      return;
    }
    if (next) {
      try {
        await deleteLogsForSkippedSessionExercises(supabaseBrowserClient, [sessionExercise.id]);
      } catch (deleteError) {
        showError(
          deleteError instanceof Error
            ? deleteError.message
            : "Could not remove sets from a skipped exercise.",
        );
      }
    }
    invalidateLoggedHistoryCaches();
    setSavingNotDoneId(null);
  }

  return { savingNotDoneId, toggleExerciseNotDone };
}
