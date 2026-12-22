import type { PlanDayExerciseReps } from "@/lib/plan-rep-range";
import type { Database } from "@/lib/supabase/database.types";
import { createOpenedPageCache } from "@/lib/user-memory-cache";

export type OpenedSessionSnapshot = {
  session: Database["public"]["Tables"]["workout_sessions"]["Row"];
  sessionExercises: Database["public"]["Tables"]["workout_session_exercises"]["Row"][];
  workoutSets: Database["public"]["Tables"]["workout_sets"]["Row"][];
  /** Missing on snapshots cached before cardio logging. */
  cardioEntries?: Database["public"]["Tables"]["workout_cardio_entries"]["Row"][];
  sessionNumber: number | null;
  createdFromLabel: string | null;
  exerciseLabels: Array<[string, string]>;
  exerciseOptions: Array<{ id: string; label: string; slug: string }>;
  hiddenExerciseIds: string[];
  /** Live plan-day bounds for this session. Empty when the session has no plan day. */
  planDayExercises: PlanDayExerciseReps[];
};

const cache = createOpenedPageCache<OpenedSessionSnapshot>();

export function peekOpenedSession(userId: string, sessionId: string): OpenedSessionSnapshot | null {
  return cache.peek(userId, sessionId);
}

export function rememberOpenedSession(userId: string, sessionId: string, snapshot: OpenedSessionSnapshot) {
  cache.remember(userId, sessionId, snapshot);
}

export function invalidateOpenedSessions() {
  cache.invalidate();
}

export function openedSessionEpoch(): number {
  return cache.epoch();
}
