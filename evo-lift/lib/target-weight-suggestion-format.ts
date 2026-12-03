import { formatKgAmount, formatRepCount, roundKg } from "@/lib/milestone-progress";
import { formatPlanRepRange, resolvePlanRepRange } from "@/lib/plan-rep-range";
import type { SuggestionDirection } from "@/lib/target-weight-suggestion-model";

/** Value to write into a Target weight (kg) number field. */
export function formatSuggestedTargetInput(weightKg: number): string {
  return String(roundKg(weightKg));
}

export function suggestionMatchesField(currentWeightKg: string, suggestedKg: number): boolean {
  const trimmed = currentWeightKg.trim();
  if (!trimmed) {
    return false;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return false;
  }
  return roundKg(parsed) === roundKg(suggestedKg);
}

/** True when the fields already show this suggestion. Reps are checked only when suggested. */
export function suggestionMatchesTarget(input: {
  currentWeightKg: string;
  suggestedKg: number;
  currentReps?: string;
  suggestedReps?: number;
}): boolean {
  if (!suggestionMatchesField(input.currentWeightKg, input.suggestedKg)) {
    return false;
  }
  if (input.suggestedReps == null) {
    return true;
  }
  const trimmed = (input.currentReps ?? "").trim();
  if (!trimmed) {
    return false;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed === input.suggestedReps;
}

/** Up, down, or unchanged versus the last session. A missing number stays unchanged. */
export function suggestionDirection(
  suggested: number | null | undefined,
  previous: number | null | undefined,
): SuggestionDirection {
  if (suggested == null || previous == null || !Number.isFinite(suggested) || !Number.isFinite(previous)) {
    return "unchanged";
  }
  if (suggested > previous + 1e-9) {
    return "increase";
  }
  if (suggested < previous - 1e-9) {
    return "decrease";
  }
  return "unchanged";
}

/** Weight-only suggestions do not change reps, so that mark stays unchanged. */
export function suggestedRepsDirection(input: {
  reps?: number | null;
  previousReps: number | null;
}): SuggestionDirection {
  if (input.reps == null) {
    return "unchanged";
  }
  return suggestionDirection(input.reps, input.previousReps);
}

/** Absolute Loaded (kg) change. Null when the suggestion matches the last session. */
export function formatSuggestionKgDelta(suggested: number, previous: number): string | null {
  if (suggestionDirection(suggested, previous) === "unchanged") {
    return null;
  }
  return formatKgAmount(Math.abs(suggested - previous));
}

/** Absolute rep change. Null when reps were not suggested or did not change. */
export function formatSuggestionRepDelta(
  suggested: number | null | undefined,
  previous: number | null | undefined,
): string | null {
  if (suggested == null || previous == null || suggestionDirection(suggested, previous) === "unchanged") {
    return null;
  }
  return formatRepCount(Math.abs(suggested - previous));
}

/**
 * Plan / session target line when it differs from the suggestion.
 * Null when the fields already match what is suggested, or when both plan values are empty.
 */
export function formatPlanTargetNote(input: {
  suggestedWeightKg: number;
  suggestedReps?: number | null;
  planWeightKg: number | null;
  planReps: number | null;
  planRepsMax?: number | null;
}): string | null {
  const parts: string[] = [];
  if (
    input.planWeightKg != null &&
    Number.isFinite(input.planWeightKg) &&
    roundKg(input.planWeightKg) !== roundKg(input.suggestedWeightKg)
  ) {
    parts.push(formatKgAmount(input.planWeightKg));
  }
  const range = resolvePlanRepRange(input.planReps, input.planRepsMax ?? input.planReps);
  if (range) {
    const suggestedReps = input.suggestedReps;
    const matchesSingle = range.min === range.max && suggestedReps != null && range.min === suggestedReps;
    if (!matchesSingle) {
      parts.push(formatPlanRepRange(range));
    }
  }
  if (parts.length === 0) {
    return null;
  }
  return `Plan ${parts.join(" · ")}`;
}

/** Parse a Target weight (kg) field. Empty or invalid stays null. */
export function parsePlanWeightKg(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return roundKg(parsed);
}
