import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabase/chunked-query";
import type { Database } from "@/lib/supabase/database.types";
import { isSkippedSessionExercise } from "@/lib/skipped-exercise-logs";
import { fetchWorkoutSessionsByIds } from "@/lib/workout-sessions-by-ids";

type Client = SupabaseClient<Database>;

export type ExerciseNoteHistoryRow = {
  sessionId: string;
  performedOn: string;
  sessionCreatedAt: string;
  notes: string | null;
};

type SessionExerciseNoteRow = {
  session_id: string;
  notes: string | null;
  not_done: boolean;
};

/**
 * True when `candidate` was performed before the session on screen.
 * A later calendar day is after. The same day uses created time, then id.
 * Without a created time, another session on that day still counts.
 */
function sessionIsBeforeOpenSession(
  candidate: { performedOn: string; sessionCreatedAt: string; sessionId: string },
  sessionPerformedOn: string,
  sessionCreatedAt: string | null | undefined,
  openSessionId: string | null | undefined,
): boolean {
  const openDay = sessionPerformedOn.slice(0, 10);
  const dateCompare = candidate.performedOn.slice(0, 10).localeCompare(openDay);
  if (dateCompare < 0) {
    return true;
  }
  if (dateCompare > 0) {
    return false;
  }
  if (!sessionCreatedAt) {
    return true;
  }
  const createdCompare = candidate.sessionCreatedAt.localeCompare(sessionCreatedAt);
  if (createdCompare < 0) {
    return true;
  }
  if (createdCompare > 0) {
    return false;
  }
  if (!openSessionId) {
    return false;
  }
  return candidate.sessionId.localeCompare(openSessionId) < 0;
}

/**
 * Note from the previous session of this exercise.
 * That session is the latest one before the session on screen, the same order
 * as Previous session. A later session is ignored. A blank note stays hidden
 * and does not fall back to an older note.
 */
export function latestPreviousExerciseNote(
  rows: readonly ExerciseNoteHistoryRow[],
  current: {
    sessionId: string | null;
    performedOn: string;
    sessionCreatedAt?: string | null;
  },
): string | null {
  const earlier = rows.filter((row) => {
    if (current.sessionId && row.sessionId === current.sessionId) {
      return false;
    }
    return sessionIsBeforeOpenSession(
      row,
      current.performedOn,
      current.sessionCreatedAt,
      current.sessionId,
    );
  });
  earlier.sort((left, right) => {
    const dateCompare = right.performedOn.localeCompare(left.performedOn);
    if (dateCompare !== 0) {
      return dateCompare;
    }
    const createdCompare = right.sessionCreatedAt.localeCompare(left.sessionCreatedAt);
    if (createdCompare !== 0) {
      return createdCompare;
    }
    return right.sessionId.localeCompare(left.sessionId);
  });
  const note = earlier[0]?.notes?.trim();
  return note ? note : null;
}

/** Notes saved on this exercise across the signed-in user's sessions. */
export async function loadExerciseNoteHistory(
  client: Client,
  exerciseId: string,
): Promise<ExerciseNoteHistoryRow[]> {
  if (!exerciseId) {
    return [];
  }

  const { data: authData, error: authError } = await client.auth.getUser();
  const userId = authData.user?.id;
  if (authError || !userId) {
    throw new Error("Could not load exercise notes.");
  }

  const { data: exerciseRows, error: exercisesError } = await fetchAllPages<SessionExerciseNoteRow>(
    (from, to) =>
      client
        .from("workout_session_exercises")
        .select("session_id, notes, not_done")
        .eq("exercise_id", exerciseId)
        .eq("not_done", false)
        .order("id", { ascending: true })
        .range(from, to),
  );
  if (exercisesError) {
    throw new Error("Could not load exercise notes.");
  }
  const keptRows = exerciseRows.filter((row) => !isSkippedSessionExercise(row));
  if (keptRows.length === 0) {
    return [];
  }

  const sessionIds = [...new Set(keptRows.map((row) => row.session_id))];
  const { data: sessionRows, error: sessionsError } = await fetchWorkoutSessionsByIds(
    client,
    sessionIds,
    userId,
  );
  if (sessionsError) {
    throw new Error("Could not load exercise notes.");
  }

  const sessionById = new Map(sessionRows.map((row) => [row.id, row]));
  const history: ExerciseNoteHistoryRow[] = [];
  for (const row of keptRows) {
    const session = sessionById.get(row.session_id);
    if (!session) {
      continue;
    }
    history.push({
      sessionId: session.id,
      performedOn: session.performed_on.slice(0, 10),
      sessionCreatedAt: session.created_at,
      notes: row.notes,
    });
  }
  return history;
}
