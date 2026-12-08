"use client";

import { useEffect, useState } from "react";
import {
  latestPreviousExerciseNote,
  loadExerciseNoteHistory,
  type ExerciseNoteHistoryRow,
} from "@/lib/exercise-note-history";
import { supabaseBrowserClient } from "@/lib/supabase/browser";

/**
 * Note from the previous session of this exercise.
 * Empty while loading, on failure, when logging is closed, or when that session has no note.
 */
export function usePreviousExerciseNote(
  exerciseId: string | undefined,
  sessionId: string | null,
  sessionPerformedOn: string,
  sessionCreatedAt: string | null | undefined,
  enabled: boolean,
): string | null {
  const [loaded, setLoaded] = useState<{
    exerciseId: string;
    rows: ExerciseNoteHistoryRow[];
  } | null>(null);

  useEffect(() => {
    if (!enabled || !exerciseId) {
      return;
    }
    let cancelled = false;
    void loadExerciseNoteHistory(supabaseBrowserClient, exerciseId)
      .then((rows) => {
        if (!cancelled) {
          setLoaded({ exerciseId, rows });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoaded({ exerciseId, rows: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, exerciseId]);

  if (!enabled || !exerciseId || loaded?.exerciseId !== exerciseId) {
    return null;
  }
  return latestPreviousExerciseNote(loaded.rows, {
    sessionId,
    performedOn: sessionPerformedOn,
    sessionCreatedAt,
  });
}
