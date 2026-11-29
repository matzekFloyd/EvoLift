import { estimateEpley1Rm } from "@/lib/exercise-progress-insights";
import { formatKgAmount, formatRepCount, roundKg } from "@/lib/milestone-progress";
import {
  formatPlanRepRange,
  nextRepsAfterHit,
  resolvePlanRepRange,
  type PlanRepRange,
} from "@/lib/plan-rep-range";

/** Smallest and largest weight step. The step also rounds to this 0.5 kg size. */
const MIN_STEP_KG = 0.5;
const MAX_STEP_KG = 5;
/** Default plate size when rounding a 1RM-converted suggestion. */
export const DEFAULT_LOADABLE_INCREMENT_KG = 2.5;
const LOAD_TOLERANCE_KG = 0.25;
/** Sessions older than this are outside the history window. */
const HISTORY_DAYS = 56;
const MAX_SESSIONS = 3;
const MIN_SESSIONS = 2;
/** A miss starts at more than this many reps. A session with no stored target uses the same gap. */
const REP_GAP = 2;
/**
 * Double progression adds this many reps before a weight increase.
 * The top of the range is the bottom plus one step.
 * The suggestion is the next session's target, not the next set in the current session.
 */
const DOUBLE_PROGRESSION_REP_STEP = 2;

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

function message(text: string): TargetWeightSuggestion {
  return { status: "message", message: text };
}

function suggestion(
  weightKg: number,
  rationale: string,
  previous: { weightKg: number; reps: number | null },
  reps?: number,
): TargetWeightSuggestion {
  const result: TargetWeightSuggestion = {
    status: "suggestion",
    weightKg: roundKg(weightKg),
    rationale,
    previousWeightKg: roundKg(previous.weightKg),
    previousReps: previous.reps,
  };
  if (reps == null) {
    return result;
  }
  return { ...result, reps };
}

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

/**
 * One step from a Loaded (kg).
 * 5% of the load, rounded half-up to the nearest 0.5 kg, then kept between 0.5 and 5.
 */
function weightStepKg(loadKg: number): number {
  const thousandths = Math.round(Math.max(0, loadKg) * 1000);
  // 5% of the load, in 0.5 kg steps, is thousandths / 10_000.
  // Adding half a step (5_000) makes a tie round up before the remainder is dropped.
  const numerator = thousandths + 5_000;
  const increments = (numerator - (numerator % 10_000)) / 10_000;
  const step = increments * MIN_STEP_KG;
  return Math.min(MAX_STEP_KG, Math.max(MIN_STEP_KG, step));
}

/**
 * Move one step. A saved increment replaces the load-based step.
 * A decrease stops at 0 kg.
 */
function stepBy(load: number, direction: 1 | -1, incrementKg?: number | null): number {
  const parsed = incrementKg == null ? null : Number(incrementKg);
  const saved = parsed != null && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  return Math.max(0, roundKg(load + direction * (saved ?? weightStepKg(load))));
}

/**
 * 1 when more kilograms is harder (Loaded).
 * -1 when fewer kilograms is harder (Assistance).
 */
type LoadProgress = 1 | -1;

function loadProgress(assistance: boolean | undefined): LoadProgress {
  return assistance ? -1 : 1;
}

function easierDirection(progress: LoadProgress): 1 | -1 {
  return progress === 1 ? -1 : 1;
}

/** True when left is a harder load than right. */
function isHarder(left: number, right: number, progress: LoadProgress): boolean {
  return (left - right) * progress > 1e-9;
}

/** True when this session was an easier load than the one before it. */
function isEasierSession(referenceKg: number, previousKg: number, progress: LoadProgress): boolean {
  return (previousKg - referenceKg) * progress > LOAD_TOLERANCE_KG + 1e-9;
}

/** Keep a suggestion from going more than one step past the hardest load in the window. */
function clampToHardestStep(
  proposed: number,
  hardestKg: number,
  progress: LoadProgress,
  incrementKg?: number | null,
): number {
  const limit = stepBy(hardestKg, progress, incrementKg);
  return isHarder(proposed, limit, progress) ? limit : proposed;
}

function hardestLoad(loads: number[], progress: LoadProgress): number {
  let best = loads[0] ?? 0;
  for (const load of loads) {
    if (isHarder(load, best, progress)) {
      best = load;
    }
  }
  return best;
}

function loggedLoadKg(value: number | null): number | null {
  if (value == null) {
    return null;
  }
  const load = Number(value);
  if (!Number.isFinite(load) || load < 0) {
    return null;
  }
  return roundKg(load);
}

function calendarAgeDays(performedOn: string, today: string): number | null {
  const performed = performedOn.slice(0, 10);
  const end = today.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(performed) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return null;
  }
  const performedMs = Date.parse(`${performed}T00:00:00Z`);
  const todayMs = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(performedMs) || !Number.isFinite(todayMs)) {
    return null;
  }
  return Math.round((todayMs - performedMs) / 86_400_000);
}

function loadsWithin(left: number, right: number): boolean {
  return Math.abs(left - right) <= LOAD_TOLERANCE_KG + 1e-9;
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

/**
 * Snap a weight to a loadable increment.
 * A saved progression increment wins. Missing uses 2.5 kg.
 */
export function roundToLoadableKg(value: number, incrementKg?: number | null): number {
  const parsed = incrementKg == null ? null : Number(incrementKg);
  const step =
    parsed != null && Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_LOADABLE_INCREMENT_KG;
  return roundKg(Math.round(value / step) * step);
}

/** Load for `nextReps` with the same Epley estimate the progress charts use. */
function weightForNewRepTarget(
  loadKg: number,
  performedReps: number,
  nextReps: number,
  incrementKg?: number | null,
): number | null {
  const estimate = estimateEpley1Rm(loadKg, performedReps);
  if (estimate == null || !Number.isFinite(nextReps) || nextReps < 1) {
    return null;
  }
  const raw = nextReps === 1 ? estimate : estimate / (1 + nextReps / 30);
  return roundToLoadableKg(raw, incrementKg);
}

function repTargetChangeRationale(
  performedReps: number,
  loadKg: number,
  nextReps: number,
  nextLoadKg: number,
): string {
  return `Last session was ${formatRepCount(performedReps)} at ${formatKgAmount(loadKg)}. ${formatRepCount(nextReps)} is about ${formatKgAmount(nextLoadKg)}.`;
}

function repsReached(session: QualifyingSession, plannedReps: number): boolean {
  return session.reps + 1e-9 >= plannedReps;
}

function missedByAtLeast(session: QualifyingSession, plannedReps: number): boolean {
  return session.reps <= plannedReps - REP_GAP + 1e-9;
}

type ProgressionSession = {
  sessionId: string;
  performedOn: string;
  sessionCreatedAt: string;
  /** Planned reps when every set stored the same target, else the shared logged reps. */
  targetReps: number | null;
  /** Shared stored target. Null when the session stored none or the sets disagree. */
  storedTargetReps: number | null;
  sets: Array<{ reps: number; loadedKg: number }>;
};

function agreedPositive(values: Array<number | null>): number | null {
  if (values.length === 0) {
    return null;
  }
  const first = values[0];
  if (first == null || !Number.isFinite(first) || first <= 0) {
    return null;
  }
  if (values.some((value) => value !== first)) {
    return null;
  }
  return first;
}

function progressionTargetReps(rows: TargetWeightHistorySet[]): number | null {
  const stored = agreedPositive(rows.map((row) => row.targetReps));
  if (stored != null) {
    return stored;
  }
  if (rows.some((row) => row.targetReps != null)) {
    return null;
  }
  return agreedPositive(rows.map((row) => row.reps));
}

function sharedLoad(sets: Array<{ loadedKg: number }>): number | null {
  const first = sets[0]?.loadedKg;
  if (first == null || !sets.every((set) => loadsWithin(set.loadedKg, first))) {
    return null;
  }
  return roundKg(first);
}

/**
 * Lowest rep target hit at this Loaded (kg) in the recent streak.
 * Never more than 2 reps under the latest target. A target that is already
 * the bottom does not grow a new floor under it.
 */
function doubleProgressionBottom(sessions: ProgressionSession[], load: number, plannedReps: number): number {
  let bottom = plannedReps;
  for (const older of sessions.slice(1)) {
    const olderLoad = sharedLoad(older.sets);
    if (olderLoad == null || !loadsWithin(olderLoad, load) || older.targetReps == null) {
      break;
    }
    if (older.targetReps > plannedReps + 1e-9) {
      break;
    }
    if (older.targetReps < plannedReps - DOUBLE_PROGRESSION_REP_STEP - 1e-9) {
      break;
    }
    const olderAchieved = older.sets.reduce((min, set) => Math.min(min, set.reps), older.sets[0].reps);
    if (olderAchieved + 1e-9 < older.targetReps) {
      break;
    }
    bottom = Math.min(bottom, older.targetReps);
  }
  return bottom;
}

/**
 * Next session's target when double progression is on. Not the next set.
 *
 * A plan range is the window. Double progression adds 1 rep toward the upper
 * bound at the same weight. When every working set reaches that upper bound,
 * the next suggestion adds weight and resets to the lower bound.
 *
 * With no plan range, the window is one step of 2 reps. The bottom is the
 * lowest rep target hit at the same Loaded (kg) in the recent streak, and
 * never more than 2 reps under the latest target. The top is that bottom plus 2.
 * A hit short of that top jumps to the top.
 *
 * A saved progression increment replaces the load-based step. Missing keeps that step.
 *
 * A miss of 1 rep holds the weight and the rep target. A miss of 2 or more
 * that still reaches the bottom suggests that bottom at the same weight.
 * A working set under the bottom takes one easier step and sets reps to the
 * bottom. On Assisted Dip and Assisted Pull-Up, harder means less assistance.
 * One completed session is enough. Weight-only mode still needs two.
 */
function suggestDoubleProgression(input: {
  sets: TargetWeightHistorySet[];
  plannedReps: number | null;
  excludeSessionId?: string | null;
  today: string;
  assistance?: boolean;
  /** Kilograms for the load change. Null and omitted keep the load-based step. */
  progressionIncrementKg?: number | null;
  /** Plan min/max. Missing keeps the 2-rep window from recent history. */
  repRange?: PlanRepRange | null;
}): TargetWeightSuggestion {
  const progress = loadProgress(input.assistance);
  const excludeSessionId = input.excludeSessionId ?? null;
  let sawWorkingSet = false;
  const bySession = new Map<string, TargetWeightHistorySet[]>();
  for (const row of input.sets) {
    if (excludeSessionId && row.sessionId === excludeSessionId) {
      continue;
    }
    if (row.isWarmup) {
      continue;
    }
    const loadedKg = loggedLoadKg(row.loadedKg);
    if (loadedKg == null) {
      continue;
    }
    sawWorkingSet = true;
    const ageDays = calendarAgeDays(row.performedOn, input.today);
    if (ageDays == null || ageDays < 0 || ageDays > HISTORY_DAYS) {
      continue;
    }
    const list = bySession.get(row.sessionId) ?? [];
    list.push(row);
    bySession.set(row.sessionId, list);
  }

  if (!sawWorkingSet) {
    return message(LOG_WORKING_SET_MESSAGE);
  }

  const sessions: ProgressionSession[] = [];
  for (const [sessionId, rows] of bySession) {
    const first = rows[0];
    sessions.push({
      sessionId,
      performedOn: first.performedOn.slice(0, 10),
      sessionCreatedAt: first.sessionCreatedAt,
      targetReps: progressionTargetReps(rows),
      storedTargetReps: agreedPositive(rows.map((row) => row.targetReps)),
      sets: rows.map((row) => ({
        reps: row.reps,
        loadedKg: loggedLoadKg(row.loadedKg) ?? 0,
      })),
    });
  }

  sessions.sort((left, right) => {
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

  if (sessions.length === 0) {
    return message(THIN_HISTORY_MESSAGE);
  }

  const latest = sessions[0];
  const load = sharedLoad(latest.sets);
  if (load == null) {
    return message(MIXED_LOAD_MESSAGE);
  }
  const plannedReps = latest.targetReps;
  if (plannedReps == null) {
    return message(MIXED_REPS_MESSAGE);
  }

  const achieved = latest.sets.reduce((min, set) => Math.min(min, set.reps), latest.sets[0].reps);
  const range = resolvePlanRepRange(input.repRange?.min ?? null, input.repRange?.max ?? null);
  const bottom = range?.min ?? doubleProgressionBottom(sessions, load, plannedReps);
  const top = range?.max ?? bottom + DOUBLE_PROGRESSION_REP_STEP;
  const fieldReps =
    input.plannedReps != null && Number.isFinite(input.plannedReps) && input.plannedReps > 0
      ? input.plannedReps
      : null;
  // A field inside the current DP window is the next-session target (or Apply), not a plan change.
  // Only convert via 1RM when the field leaves that window.
  if (
    fieldReps != null &&
    latest.storedTargetReps != null &&
    latest.storedTargetReps !== fieldReps &&
    (fieldReps + 1e-9 < bottom || fieldReps > top + 1e-9)
  ) {
    const performedReps = latest.sets.reduce((best, set) => Math.max(best, set.reps), 0);
    const comparedTo = { weightKg: load, reps: latest.storedTargetReps };
    const converted = input.assistance
      ? null
      : weightForNewRepTarget(load, performedReps, fieldReps, input.progressionIncrementKg);
    if (converted == null) {
      return suggestion(load, REP_TARGET_MISMATCH_RATIONALE, comparedTo, fieldReps);
    }
    return suggestion(
      converted,
      repTargetChangeRationale(performedReps, load, fieldReps, converted),
      comparedTo,
      fieldReps,
    );
  }
  const comparedTo = { weightKg: load, reps: plannedReps };
  if (achieved + 1e-9 < plannedReps) {
    if (achieved > plannedReps - REP_GAP + 1e-9) {
      return suggestion(
        load,
        `Hold ${formatRepCount(plannedReps)} at ${formatKgAmount(load)} until every working set hits it.`,
        comparedTo,
        plannedReps,
      );
    }
    if (achieved + 1e-9 >= bottom) {
      return suggestion(
        load,
        `Previous session reached ${formatRepCount(bottom)} at ${formatKgAmount(load)}.`,
        comparedTo,
        bottom,
      );
    }
    return suggestion(
      stepBy(load, easierDirection(progress), input.progressionIncrementKg),
      `Previous session was under ${formatRepCount(bottom)} at ${formatKgAmount(load)}.`,
      comparedTo,
      bottom,
    );
  }

  const hitText = `Previous session hit ${formatRepCount(achieved)} at ${formatKgAmount(load)}.`;
  if (achieved + 1e-9 >= top) {
    const hardest = hardestLoad(
      sessions.flatMap((session) => session.sets.map((set) => set.loadedKg)),
      progress,
    );
    const nextWeight = clampToHardestStep(
      stepBy(load, progress, input.progressionIncrementKg),
      hardest,
      progress,
      input.progressionIncrementKg,
    );
    return suggestion(nextWeight, hitText, comparedTo, bottom);
  }

  return suggestion(load, hitText, comparedTo, range ? nextRepsAfterHit(plannedReps, range) : top);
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
  /** Used only while double progression is on. Null keeps the load-based step. */
  progressionIncrementKg?: number | null;
  /** Plan min/max. Used only while double progression is on. Missing keeps the 2-rep step. */
  repRange?: PlanRepRange | null;
}): TargetWeightSuggestion {
  if (input.doubleProgression) {
    return suggestDoubleProgression(input);
  }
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
    return message(LOG_WORKING_SET_MESSAGE);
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
    return message(THIN_HISTORY_MESSAGE);
  }

  const plannedReps = input.plannedReps;
  const plannedValid = plannedReps != null && Number.isFinite(plannedReps) && plannedReps > 0;
  const reference = qualifying[0];
  if (plannedValid && !sameRepTarget(reference, plannedReps)) {
    if (reference.storedTargetReps == null && qualifying.length < MIN_SESSIONS) {
      return message(THIN_HISTORY_MESSAGE);
    }
    const comparedTo = { weightKg: reference.loadedKg, reps: reference.comparisonReps };
    const converted =
      reference.storedTargetReps != null && !input.assistance
        ? weightForNewRepTarget(
            reference.loadedKg,
            reference.reps,
            plannedReps,
            input.progressionIncrementKg,
          )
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
    return message(THIN_HISTORY_MESSAGE);
  }

  if (!plannedValid || plannedReps == null) {
    return message(NEED_TARGET_REPS_MESSAGE);
  }

  const previous = recent[1];
  const hardest = hardestLoad(
    recent.map((session) => session.loadedKg),
    progress,
  );
  const comparedTo = { weightKg: reference.loadedKg, reps: reference.comparisonReps };
  const hold = (load: number) => clampToHardestStep(load, hardest, progress);

  // The same load twice is a hit even when it is not the stored target weight.
  // A bar in the target, or a target that was edited, used to hold the load and call it mixed.
  const sameLoad = loadsWithin(reference.loadedKg, previous.loadedKg);
  if (repsReached(reference, plannedReps) && repsReached(previous, plannedReps) && sameLoad) {
    return suggestion(
      hold(stepBy(reference.loadedKg, progress)),
      `Last 2 sessions hit ${formatRepCount(plannedReps)} at ${formatKgAmount(reference.loadedKg)}.`,
      comparedTo,
    );
  }

  const recentWorkingWeight = previous.loadedKg;
  const deload = isEasierSession(reference.loadedKg, recentWorkingWeight, progress);
  if (missedByAtLeast(reference, plannedReps) && !deload) {
    return suggestion(
      hold(stepBy(reference.loadedKg, easierDirection(progress))),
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
    const matchesSingle =
      range.min === range.max && suggestedReps != null && range.min === suggestedReps;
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
