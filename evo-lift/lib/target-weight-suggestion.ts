import type { LoadEquipment } from "@/lib/loadable-weight";
import { formatKgAmount, formatRepCount } from "@/lib/milestone-progress";
import type { PlanRepRange } from "@/lib/plan-rep-range";
import { suggestDoubleProgression } from "@/lib/target-weight-double-progression";
import {
  calendarAgeDays,
  clampToHardestStep,
  createSuggestion,
  easierDirection,
  hardestLoad,
  isEasierSession,
  isHarder,
  loadProgress,
  loggedLoadKg,
  loadsWithin,
  repTargetChangeRationale,
  stepBy,
  weightForNewRepTarget,
  type LoadProgress,
  type LoadSnap,
} from "@/lib/target-weight-load-step";
import {
  HISTORY_DAYS,
  LOG_WORKING_SET_MESSAGE,
  MAX_SESSIONS,
  MIN_SESSIONS,
  NEED_TARGET_REPS_MESSAGE,
  REP_GAP,
  REP_TARGET_MISMATCH_RATIONALE,
  THIN_HISTORY_MESSAGE,
  targetWeightMessage,
  type TargetWeightHistorySet,
  type TargetWeightSuggestion,
} from "@/lib/target-weight-suggestion-model";

export {
  DEFAULT_LOADABLE_INCREMENT_KG,
  roundToLoadableKg,
} from "@/lib/target-weight-load-step";
export {
  doubleProgressionEnabled,
  exerciseDoubleProgressionEnabled,
  LOG_WORKING_SET_MESSAGE,
  MIXED_LOAD_MESSAGE,
  MIXED_REPS_MESSAGE,
  NEED_TARGET_REPS_MESSAGE,
  REP_TARGET_MISMATCH_RATIONALE,
  targetSuggestionsEnabled,
  THIN_HISTORY_MESSAGE,
} from "@/lib/target-weight-suggestion-model";
export type {
  SuggestionDirection,
  TargetWeightHistorySet,
  TargetWeightSuggestion,
} from "@/lib/target-weight-suggestion-model";
export {
  formatPlanTargetNote,
  formatSuggestedTargetInput,
  formatSuggestionKgDelta,
  formatSuggestionRepDelta,
  parsePlanWeightKg,
  suggestedRepsDirection,
  suggestionDirection,
  suggestionMatchesField,
  suggestionMatchesTarget,
} from "@/lib/target-weight-suggestion-format";

type QualifyingSession = {
  sessionId: string;
  performedOn: string;
  sessionCreatedAt: string;
  loadedKg: number;
  reps: number;
  /** Rep target when the session stored one, otherwise the top set's logged reps. */
  comparisonReps: number | null;
  /** Rep target stored on the top set. Null when that set stored none. */
  storedTargetReps: number | null;
};

/** Rep target for the arrow, falling back to the reps that were logged. */
function comparisonReps(row: TargetWeightHistorySet): number | null {
  if (row.targetReps != null && Number.isFinite(row.targetReps) && row.targetReps > 0) {
    return row.targetReps;
  }
  if (Number.isFinite(row.reps) && row.reps > 0) {
    return row.reps;
  }
  return null;
}

function pickTopSet(rows: TargetWeightHistorySet[], progress: LoadProgress): TargetWeightHistorySet {
  let best: TargetWeightHistorySet | null = null;
  let bestLoad = 0;
  for (const row of rows) {
    const load = loggedLoadKg(row.loadedKg);
    if (load == null) {
      continue;
    }
    if (
      best == null ||
      isHarder(load, bestLoad, progress) ||
      (load === bestLoad && row.setNumber > best.setNumber)
    ) {
      best = row;
      bestLoad = load;
    }
  }
  return best ?? rows[0];
}

function storedTargetReps(value: number | null): number | null {
  if (value != null && Number.isFinite(value) && value > 0) {
    return value;
  }
  return null;
}

/**
 * A stored target matches only itself.
 * A session that stored none still matches when the logged reps are within 2 of the field.
 */
function sameRepTarget(
  session: { storedTargetReps: number | null; reps: number },
  plannedReps: number,
): boolean {
  if (session.storedTargetReps != null) {
    return session.storedTargetReps === plannedReps;
  }
  return Math.abs(plannedReps - session.reps) <= REP_GAP + 1e-9;
}

function repsReached(session: QualifyingSession, plannedReps: number): boolean {
  return session.reps + 1e-9 >= plannedReps;
}

function missedByAtLeast(session: QualifyingSession, plannedReps: number): boolean {
  return session.reps <= plannedReps - REP_GAP + 1e-9;
}

/**
 * Suggest a Target weight (kg) from working-set history.
 * On Assisted Dip and Assisted Pull-Up the same rules move assistance the other way:
 * a hit lowers it, and a miss raises it. 0 kg stays unassisted.
 * With double progression on, also suggest the next session's target reps.
 * Returns a message when there is nothing to apply.
 */
export function suggestTargetWeight(input: {
  sets: TargetWeightHistorySet[];
  plannedReps: number | null;
  excludeSessionId?: string | null;
  today: string;
  /** Account switch. Off keeps the weight-only rule. */
  doubleProgression?: boolean;
  /** Assisted Dip and Assisted Pull-Up. Less assistance is the harder step. */
  assistance?: boolean;
  /** Null keeps the equipment step, or the load-based step for other equipment. */
  progressionIncrementKg?: number | null;
  /** Missing keeps the load-based step and 2.5 kg rounding. */
  equipment?: LoadEquipment | null;
  /** Plan min/max. Used only while double progression is on. Missing keeps the 2-rep step. */
  repRange?: PlanRepRange | null;
}): TargetWeightSuggestion {
  if (input.doubleProgression) {
    return suggestDoubleProgression(input);
  }
  const loadSnap: LoadSnap = {
    incrementKg: input.progressionIncrementKg,
    equipment: input.equipment,
  };
  const suggestion = createSuggestion(loadSnap);
  const progress = loadProgress(input.assistance);
  const excludeSessionId = input.excludeSessionId ?? null;
  const historyRows = input.sets.filter((row) => {
    if (excludeSessionId && row.sessionId === excludeSessionId) {
      return false;
    }
    if (row.isWarmup) {
      return false;
    }
    return loggedLoadKg(row.loadedKg) != null;
  });

  if (historyRows.length === 0) {
    return targetWeightMessage(LOG_WORKING_SET_MESSAGE);
  }

  const bySession = new Map<string, TargetWeightHistorySet[]>();
  for (const row of historyRows) {
    const list = bySession.get(row.sessionId) ?? [];
    list.push(row);
    bySession.set(row.sessionId, list);
  }

  const qualifying: QualifyingSession[] = [];
  for (const [sessionId, rows] of bySession) {
    const top = pickTopSet(rows, progress);
    const loadedKg = loggedLoadKg(top.loadedKg);
    const ageDays = calendarAgeDays(top.performedOn, input.today);
    if (loadedKg == null || ageDays == null || ageDays < 0 || ageDays > HISTORY_DAYS) {
      continue;
    }
    qualifying.push({
      sessionId,
      performedOn: top.performedOn.slice(0, 10),
      sessionCreatedAt: top.sessionCreatedAt,
      loadedKg,
      reps: top.reps,
      comparisonReps: comparisonReps(top),
      storedTargetReps: storedTargetReps(top.targetReps),
    });
  }

  qualifying.sort((left, right) => {
    const byDate = right.performedOn.localeCompare(left.performedOn);
    if (byDate !== 0) {
      return byDate;
    }
    const byCreated = right.sessionCreatedAt.localeCompare(left.sessionCreatedAt);
    if (byCreated !== 0) {
      return byCreated;
    }
    return right.sessionId.localeCompare(left.sessionId);
  });

  if (qualifying.length === 0) {
    return targetWeightMessage(THIN_HISTORY_MESSAGE);
  }

  const plannedReps = input.plannedReps;
  const plannedValid = plannedReps != null && Number.isFinite(plannedReps) && plannedReps > 0;
  const reference = qualifying[0];
  if (plannedValid && !sameRepTarget(reference, plannedReps)) {
    if (reference.storedTargetReps == null && qualifying.length < MIN_SESSIONS) {
      return targetWeightMessage(THIN_HISTORY_MESSAGE);
    }
    const comparedTo = { weightKg: reference.loadedKg, reps: reference.comparisonReps };
    const converted =
      reference.storedTargetReps != null && !input.assistance
        ? weightForNewRepTarget(reference.loadedKg, reference.reps, plannedReps, loadSnap)
        : null;
    if (converted == null) {
      return suggestion(reference.loadedKg, REP_TARGET_MISMATCH_RATIONALE, comparedTo);
    }
    return suggestion(
      converted,
      repTargetChangeRationale(reference.reps, reference.loadedKg, plannedReps, converted),
      comparedTo,
    );
  }

  const recent = (plannedValid ? qualifying.filter((session) => sameRepTarget(session, plannedReps)) : qualifying).slice(
    0,
    MAX_SESSIONS,
  );
  if (recent.length < MIN_SESSIONS) {
    return targetWeightMessage(THIN_HISTORY_MESSAGE);
  }

  if (!plannedValid || plannedReps == null) {
    return targetWeightMessage(NEED_TARGET_REPS_MESSAGE);
  }

  const previous = recent[1];
  const hardest = hardestLoad(
    recent.map((session) => session.loadedKg),
    progress,
  );
  const comparedTo = { weightKg: reference.loadedKg, reps: reference.comparisonReps };
  const hold = (load: number) => clampToHardestStep(load, hardest, progress, loadSnap);

  // The same load twice is a hit even when it is not the stored target weight.
  // A bar in the target, or a target that was edited, used to hold the load and call it mixed.
  const sameLoad = loadsWithin(reference.loadedKg, previous.loadedKg);
  if (repsReached(reference, plannedReps) && repsReached(previous, plannedReps) && sameLoad) {
    return suggestion(
      hold(stepBy(reference.loadedKg, progress, loadSnap)),
      `Last 2 sessions hit ${formatRepCount(plannedReps)} at ${formatKgAmount(reference.loadedKg)}.`,
      comparedTo,
    );
  }

  const recentWorkingWeight = previous.loadedKg;
  const deload = isEasierSession(reference.loadedKg, recentWorkingWeight, progress);
  if (missedByAtLeast(reference, plannedReps) && !deload) {
    return suggestion(
      hold(stepBy(reference.loadedKg, easierDirection(progress), loadSnap)),
      `Previous session missed ${formatRepCount(plannedReps)} at ${formatKgAmount(reference.loadedKg)}.`,
      comparedTo,
    );
  }

  if (deload) {
    const rationale = input.assistance
      ? `Previous session used more assistance than ${formatKgAmount(recentWorkingWeight)}.`
      : `Previous session was lighter than ${formatKgAmount(recentWorkingWeight)}.`;
    return suggestion(hold(recentWorkingWeight), rationale, comparedTo);
  }

  if (sameLoad && reference.reps + 1e-9 < plannedReps) {
    return suggestion(
      hold(reference.loadedKg),
      `Previous session was short of ${formatRepCount(plannedReps)} at ${formatKgAmount(reference.loadedKg)}.`,
      comparedTo,
    );
  }

  return suggestion(
    hold(reference.loadedKg),
    `Recent sessions were mixed at ${formatKgAmount(reference.loadedKg)}.`,
    comparedTo,
  );
}
