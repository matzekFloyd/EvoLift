import { resolveLifterAge } from "@/lib/body-metrics";
import { type LifterProfile } from "@/lib/exercise-progress-insights";
import {
  loadCachedInsightsHistory,
  loadUserStrengthProfile,
  type ExerciseWorkingSetSample,
} from "@/lib/insights-data";
import { overallLevelUpMessage } from "@/lib/overall-level-detail";
import {
  loadCompletedOverallLevelSessions,
  overallLevelSnapshotFromInputs,
  rememberOverallLevelCache,
} from "@/lib/overall-level-cache";
import { overallLevelAroundSession } from "@/lib/overall-level-session-gain";
import type { Database } from "@/lib/supabase/database.types";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Compare the overall level with and without one finished session. */
export function sessionLevelUpMessage(input: {
  samples: readonly ExerciseWorkingSetSample[];
  hiddenExerciseIds: ReadonlySet<string>;
  profile: LifterProfile;
  sessionId: string;
  today: string;
}): string | null {
  const { before, after } = overallLevelAroundSession(input);
  return overallLevelUpMessage(before?.badge ?? null, after?.badge ?? null);
}

export async function loadSessionLevelUpMessage(
  client: SupabaseClient<Database>,
  userId: string,
  sessionId: string,
  today: string,
): Promise<string | null> {
  const [history, profile, hidden, completedSessions] = await Promise.all([
    loadCachedInsightsHistory(client, userId, { from: "", to: "" }, { fresh: true }),
    loadUserStrengthProfile(client, userId),
    client.from("user_hidden_exercises").select("exercise_id").eq("user_id", userId),
    loadCompletedOverallLevelSessions(client, userId).catch(() => undefined),
  ]);
  if (hidden.error) {
    return null;
  }
  const hiddenExerciseIds = new Set((hidden.data ?? []).map((row) => row.exercise_id));
  rememberOverallLevelCache(
    userId,
    overallLevelSnapshotFromInputs({
      samples: history.exerciseSets,
      hiddenExerciseIds,
      profile,
      today,
      completedSessions,
    }),
  );
  const age = resolveLifterAge({
    dateOfBirth: profile.dateOfBirth,
    birthYear: profile.birthYear,
    today: new Date(`${today}T00:00:00`),
  });
  const lifter: LifterProfile = {
    sex: profile.sex,
    bodyweightKg: profile.bodyweightKg,
    bodyweightEntries: profile.bodyweightEntries,
    ageYears: age?.ageYears ?? null,
    ageIsApproximate: age?.ageIsApproximate ?? false,
  };
  return sessionLevelUpMessage({
    samples: history.exerciseSets,
    hiddenExerciseIds,
    profile: lifter,
    sessionId,
    today,
  });
}
