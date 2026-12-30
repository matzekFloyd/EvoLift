import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type Client = Pick<SupabaseClient<Database>, "from">;

/** True when a session exercise is marked Skipped. */
export function isSkippedSessionExercise(row: { not_done?: boolean | null }): boolean {
  return row.not_done === true;
}

/**
 * Drop every warmup set, working set, and cardio entry on skipped session exercises.
 * Safe to call when those rows are already gone.
 */
export async function deleteLogsForSkippedSessionExercises(
  client: Client,
  sessionExerciseIds: readonly string[],
): Promise<void> {
  const ids = [...new Set(sessionExerciseIds.filter(Boolean))];
  if (ids.length === 0) {
    return;
  }

  const { error: setsError } = await client.from("workout_sets").delete().in("session_exercise_id", ids);
  if (setsError) {
    throw new Error(`Could not remove sets from a skipped exercise: ${setsError.message}`);
  }

  const { error: cardioError } = await client
    .from("workout_cardio_entries")
    .delete()
    .in("session_exercise_id", ids);
  if (cardioError) {
    throw new Error(`Could not remove cardio from a skipped exercise: ${cardioError.message}`);
  }
}

/** Session UI state after Skip: logged work for those exercises is gone. */
export function withoutSkippedExerciseLogs<
  TSet extends { session_exercise_id: string },
  TCardio extends { session_exercise_id: string },
>(
  sessionExerciseIds: readonly string[],
  workoutSets: readonly TSet[],
  cardioEntries: readonly TCardio[],
): { workoutSets: TSet[]; cardioEntries: TCardio[] } {
  const skipped = new Set(sessionExerciseIds);
  return {
    workoutSets: workoutSets.filter((set) => !skipped.has(set.session_exercise_id)),
    cardioEntries: cardioEntries.filter((entry) => !skipped.has(entry.session_exercise_id)),
  };
}
