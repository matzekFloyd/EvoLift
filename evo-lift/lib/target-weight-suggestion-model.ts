/** Sessions older than this are outside the history window. */
export const HISTORY_DAYS = 56;
export const MAX_SESSIONS = 3;
export const MIN_SESSIONS = 2;
/** A miss starts at more than this many reps. A session with no stored target uses the same gap. */
export const REP_GAP = 2;
/**
 * Double progression adds this many reps before a weight increase.
 * The top of the range is the bottom plus one step.
 * The suggestion is the next session's target, not the next set in the current session.
 */
export const DOUBLE_PROGRESSION_REP_STEP = 2;

export const LOG_WORKING_SET_MESSAGE = "Log a working set to get suggestions.";
export const THIN_HISTORY_MESSAGE = "Not enough recent working sets to suggest a target.";
export const NEED_TARGET_REPS_MESSAGE = "Enter target reps to get a suggestion.";
export const REP_TARGET_MISMATCH_RATIONALE = "History is for a different rep target.";
export const MIXED_LOAD_MESSAGE = "Previous session used more than one Loaded (kg).";
export const MIXED_REPS_MESSAGE = "Previous session's working sets did not share a rep target.";

/** Missing account rows stay on, same as an explicit true. */
export function targetSuggestionsEnabled(suggestTarget: boolean | null | undefined): boolean {
  return suggestTarget !== false;
}

/** Missing or false stays off. Double progression runs only after the account turns it on. */
export function doubleProgressionEnabled(value: boolean | null | undefined): boolean {
  return value === true;
}

/**
 * Per-exercise yes or no wins. Null and a missing row follow the account switch.
 */
export function exerciseDoubleProgressionEnabled(input: {
  accountEnabled: boolean | null | undefined;
  exerciseOverride: boolean | null | undefined;
}): boolean {
  if (input.exerciseOverride === true || input.exerciseOverride === false) {
    return input.exerciseOverride;
  }
  return doubleProgressionEnabled(input.accountEnabled);
}

/**
 * One logged set used to suggest Target weight (kg).
 * Loaded (kg) only — base weight is not part of the suggestion.
 */
export type TargetWeightHistorySet = {
  sessionId: string;
  performedOn: string;
  sessionCreatedAt: string;
  setNumber: number;
  reps: number;
  loadedKg: number | null;
  isWarmup: boolean;
  targetWeightKg: number | null;
  /** Rep target stored on that session exercise. Null when the session had none. */
  targetReps: number | null;
};

export type SuggestionDirection = "increase" | "decrease" | "unchanged";

export type TargetWeightSuggestion =
  | { status: "message"; message: string }
  | {
      status: "suggestion";
      weightKg: number;
      rationale: string;
      reps?: number;
      /** Loaded (kg) on the last session in the window. */
      previousWeightKg: number;
      /** That session's rep target, or its logged reps when it stored none. */
      previousReps: number | null;
    };

export function targetWeightMessage(text: string): TargetWeightSuggestion {
  return { status: "message", message: text };
}
