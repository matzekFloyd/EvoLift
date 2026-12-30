import type { SupabaseClient } from "@supabase/supabase-js";
import { formatCardioSummary, type CardioDisplayFields } from "@/lib/cardio-exercise";
import { fetchAllPages, fetchInChunks } from "@/lib/supabase/chunked-query";
import type { Database } from "@/lib/supabase/database.types";
import { isSkippedSessionExercise } from "@/lib/skipped-exercise-logs";
import { fetchWorkoutSessionsByIds } from "@/lib/workout-sessions-by-ids";

type Client = SupabaseClient<Database>;

export type CardioHistorySource = CardioDisplayFields & {
  sessionExerciseId: string;
  notes: string | null;
};

export type CardioHistorySessionMeta = {
  performedOn: string;
  createdAt: string;
};

export type CardioHistoryRow = {
  sessionId: string;
  performedOn: string;
  sessionCreatedAt: string;
  line: string;
  notes: string | null;
  durationSeconds: number;
  durationMinutes: number;
  distanceKm: number | null;
  rpe: number | null;
  avgHeartRateBpm: number | null;
};

/** Sessions whose date falls in the inclusive From–To range. */
export function filterCardioHistoryRows(
  rows: readonly CardioHistoryRow[],
  filters: { from: string; to: string },
): CardioHistoryRow[] {
  return rows.filter((row) => {
    const day = row.performedOn.slice(0, 10);
    return day >= filters.from && day <= filters.to;
  });
}

/**
 * Newest sessions first. The session on screen can be left out.
 * `limit` keeps the short overlay short and reports whether older rows remain.
 */
export function buildCardioHistoryRows(input: {
  entries: readonly CardioHistorySource[];
  sessionIdBySessionExerciseId: ReadonlyMap<string, string>;
  sessionMetaBySessionId: ReadonlyMap<string, CardioHistorySessionMeta>;
  exerciseName: string;
  excludeSessionId?: string | null;
  limit?: number | null;
}): { rows: CardioHistoryRow[]; hasMore: boolean } {
  const excludeSessionId = input.excludeSessionId ?? null;
  const grouped = new Map<
    string,
    { performedOn: string; createdAt: string; entry: CardioHistorySource }
  >();

  for (const entry of input.entries) {
    const sessionId = input.sessionIdBySessionExerciseId.get(entry.sessionExerciseId);
    if (!sessionId || (excludeSessionId && sessionId === excludeSessionId)) {
      continue;
    }
    const meta = input.sessionMetaBySessionId.get(sessionId);
    if (!meta) {
      continue;
    }
    grouped.set(sessionId, {
      performedOn: meta.performedOn.slice(0, 10),
      createdAt: meta.createdAt,
      entry,
    });
  }

  const ordered = [...grouped.entries()].sort((left, right) => {
    const dateCompare = right[1].performedOn.localeCompare(left[1].performedOn);
    if (dateCompare !== 0) {
      return dateCompare;
    }
    return right[1].createdAt.localeCompare(left[1].createdAt);
  });
  const limit = input.limit ?? null;
  const visible = limit == null ? ordered : ordered.slice(0, Math.max(0, limit));

  return {
    hasMore: limit != null && ordered.length > visible.length,
    rows: visible.map(([sessionId, session]) => ({
      sessionId,
      performedOn: session.performedOn,
      sessionCreatedAt: session.createdAt,
      line: formatCardioSummary(input.exerciseName, session.entry),
      notes: session.entry.notes?.trim() ? session.entry.notes.trim() : null,
      durationSeconds: session.entry.durationSeconds,
      durationMinutes: session.entry.durationSeconds / 60,
      distanceKm: distanceKmFromMeters(session.entry.distanceMeters),
      rpe: session.entry.rpe,
      avgHeartRateBpm: session.entry.avgHeartRateBpm,
    })),
  };
}

function distanceKmFromMeters(distanceMeters: number | string | null): number | null {
  if (distanceMeters == null || distanceMeters === "") {
    return null;
  }
  const meters = typeof distanceMeters === "number" ? distanceMeters : Number(distanceMeters);
  if (!Number.isFinite(meters) || meters <= 0) {
    return null;
  }
  return meters / 1000;
}

/** Earlier cardio logs for one exercise, newest first. */
export async function loadCardioHistoryRows(
  client: Client,
  exerciseId: string,
  exerciseName: string,
  options: { excludeSessionId?: string | null; limit?: number | null } = {},
): Promise<{ rows: CardioHistoryRow[]; hasMore: boolean }> {
  const empty = { rows: [], hasMore: false };
  if (!exerciseId) {
    return empty;
  }
  const { data: authData, error: authError } = await client.auth.getUser();
  const userId = authData.user?.id;
  if (authError || !userId) {
    throw new Error("Could not load cardio history.");
  }

  const { data: sessionExerciseRows, error: sessionExercisesError } = await fetchAllPages<{
    id: string;
    session_id: string;
    not_done: boolean;
  }>((from, to) =>
    client
      .from("workout_session_exercises")
      .select("id, session_id, not_done")
      .eq("exercise_id", exerciseId)
      .eq("not_done", false)
      .order("id", { ascending: true })
      .range(from, to),
  );
  if (sessionExercisesError) {
    throw new Error("Could not load cardio history.");
  }
  const keptExercises = sessionExerciseRows.filter((row) => !isSkippedSessionExercise(row));
  if (keptExercises.length === 0) {
    return empty;
  }

  const sessionIds = [...new Set(keptExercises.map((row) => row.session_id))];
  const { data: sessionRows, error: sessionsError } = await fetchWorkoutSessionsByIds(
    client,
    sessionIds,
    userId,
  );
  if (sessionsError) {
    throw new Error("Could not load cardio history.");
  }
  const sessionById = new Map(sessionRows.map((row) => [row.id, row]));
  const owned = keptExercises.filter((row) => sessionById.has(row.session_id));
  if (owned.length === 0) {
    return empty;
  }

  const { data: entries, error: entriesError } = await fetchInChunks<{
    session_exercise_id: string;
    duration_seconds: number;
    distance_meters: number | null;
    rpe: number | null;
    avg_heart_rate_bpm: number | null;
    notes: string | null;
  }>(
    owned.map((row) => row.id),
    (chunk, from, to) =>
      client
        .from("workout_cardio_entries")
        .select(
          "session_exercise_id, duration_seconds, distance_meters, rpe, avg_heart_rate_bpm, notes",
        )
        .in("session_exercise_id", chunk)
        .order("session_exercise_id", { ascending: true })
        .range(from, to),
  );
  if (entriesError) {
    throw new Error("Could not load cardio history.");
  }

  return buildCardioHistoryRows({
    entries: entries.map((entry) => ({
      sessionExerciseId: entry.session_exercise_id,
      durationSeconds: entry.duration_seconds,
      distanceMeters: entry.distance_meters,
      rpe: entry.rpe,
      avgHeartRateBpm: entry.avg_heart_rate_bpm,
      notes: entry.notes,
    })),
    sessionIdBySessionExerciseId: new Map(owned.map((row) => [row.id, row.session_id])),
    sessionMetaBySessionId: new Map(
      owned.map((row) => {
        const session = sessionById.get(row.session_id);
        return [
          row.session_id,
          {
            performedOn: session?.performed_on ?? "",
            createdAt: session?.created_at ?? "",
          },
        ];
      }),
    ),
    exerciseName,
    excludeSessionId: options.excludeSessionId,
    limit: options.limit,
  });
}
