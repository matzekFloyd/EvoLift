import {
  suggestTargetWeight,
  type TargetWeightHistorySet,
  type TargetWeightSuggestion,
} from "./target-weight-suggestion";

export const TODAY = "2026-10-14";

export function daysBefore(days: number): string {
  const date = new Date(`${TODAY}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

export function historySet(overrides: Partial<TargetWeightHistorySet> = {}): TargetWeightHistorySet {
  return {
    sessionId: "session-a",
    performedOn: daysBefore(7),
    sessionCreatedAt: `${daysBefore(7)}T10:00:00Z`,
    setNumber: 1,
    reps: 8,
    loadedKg: 60,
    isWarmup: false,
    targetWeightKg: 60,
    targetReps: null,
    ...overrides,
  };
}

export function rawSuggest(
  sets: TargetWeightHistorySet[],
  plannedReps: number | null = 8,
  excludeSessionId: string | null = null,
  doubleProgression = false,
  assistance = false,
): TargetWeightSuggestion {
  return suggestTargetWeight({
    sets,
    plannedReps,
    excludeSessionId,
    today: TODAY,
    doubleProgression,
    assistance,
  });
}

export function suggest(
  sets: TargetWeightHistorySet[],
  plannedReps: number | null = 8,
  excludeSessionId: string | null = null,
  doubleProgression = false,
  assistance = false,
) {
  const result = rawSuggest(sets, plannedReps, excludeSessionId, doubleProgression, assistance);
  if (result.status !== "suggestion") {
    return result;
  }
  const { previousWeightKg, previousReps, ...rest } = result;
  void previousWeightKg;
  void previousReps;
  return rest;
}

export function workingSets(
  sessionId: string,
  days: number,
  reps: number[],
  targetReps: number,
  loadedKg = 60,
): TargetWeightHistorySet[] {
  return reps.map((setReps, index) =>
    historySet({
      sessionId,
      performedOn: daysBefore(days),
      sessionCreatedAt: `${daysBefore(days)}T10:00:00Z`,
      setNumber: index + 1,
      reps: setReps,
      targetReps,
      loadedKg,
      targetWeightKg: loadedKg,
    }),
  );
}
