import { NextRequest } from "next/server";
import { parseCardioEntryFields } from "@/lib/cardio-exercise";
import {
  ApiHttpError,
  handleApi,
  jsonData,
  readJsonObject,
  readRouteParams,
  requireUuid,
} from "@/server/api/http";
import { deleteCardioEntry, saveCardioEntry } from "@/server/db/workouts";

type CardioParams = { id: string; sessionExerciseId: string };

export async function PUT(
  request: NextRequest,
  context: { params: Promise<CardioParams> | CardioParams },
) {
  return handleApi(request, async (auth) => {
    const params = await readRouteParams(context.params);
    const sessionId = requireUuid(params.id, "session id");
    const sessionExerciseId = requireUuid(params.sessionExerciseId, "session exercise id");
    const body = await readJsonObject(request);
    const parsed = parseCardioEntryFields({
      durationSeconds: body.duration_seconds,
      distanceMeters: body.distance_meters,
      rpe: body.rpe,
      avgHeartRateBpm: body.avg_heart_rate_bpm,
      notes: body.notes,
    });
    if (!parsed.ok) {
      throw new ApiHttpError(400, parsed.message);
    }
    const session = await saveCardioEntry(
      auth.client,
      auth.userId,
      sessionId,
      sessionExerciseId,
      parsed.value,
    );
    return jsonData(session);
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<CardioParams> | CardioParams },
) {
  return handleApi(request, async (auth) => {
    const params = await readRouteParams(context.params);
    const sessionId = requireUuid(params.id, "session id");
    const sessionExerciseId = requireUuid(params.sessionExerciseId, "session exercise id");
    const session = await deleteCardioEntry(auth.client, auth.userId, sessionId, sessionExerciseId);
    return jsonData(session);
  });
}
