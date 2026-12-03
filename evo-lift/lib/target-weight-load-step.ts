import { estimateEpley1Rm } from "@/lib/exercise-progress-insights";
import {
  positiveIncrementKg,
  snapLoadableKg,
  stepEquipmentKg,
  type LoadEquipment,
} from "@/lib/loadable-weight";
import { formatKgAmount, formatRepCount, roundKg } from "@/lib/milestone-progress";
import type { TargetWeightSuggestion } from "@/lib/target-weight-suggestion-model";

/** Smallest and largest weight step. The step also rounds to this 0.5 kg size. */
const MIN_STEP_KG = 0.5;
const MAX_STEP_KG = 5;
/** Default plate size when rounding a 1RM-converted suggestion. */
export const DEFAULT_LOADABLE_INCREMENT_KG = 2.5;
const LOAD_TOLERANCE_KG = 0.25;

export type LoadSnap = {
  /** Kilograms for the load change. Set this and the equipment scale is not used. */
  incrementKg?: number | null;
  /** Missing keeps the load-based step and 2.5 kg rounding. */
  equipment?: LoadEquipment | null;
};

/**
 * 1 when more kilograms is harder (Loaded).
 * -1 when fewer kilograms is harder (Assistance).
 */
export type LoadProgress = 1 | -1;

export function loadProgress(assistance: boolean | undefined): LoadProgress {
  return assistance ? -1 : 1;
}

export function easierDirection(progress: LoadProgress): 1 | -1 {
  return progress === 1 ? -1 : 1;
}

/** True when left is a harder load than right. */
export function isHarder(left: number, right: number, progress: LoadProgress): boolean {
  return (left - right) * progress > 1e-9;
}

/** True when this session was an easier load than the one before it. */
export function isEasierSession(referenceKg: number, previousKg: number, progress: LoadProgress): boolean {
  return (previousKg - referenceKg) * progress > LOAD_TOLERANCE_KG + 1e-9;
}

export function loggedLoadKg(value: number | null): number | null {
  if (value == null) {
    return null;
  }
  const load = Number(value);
  if (!Number.isFinite(load) || load < 0) {
    return null;
  }
  return roundKg(load);
}

export function calendarAgeDays(performedOn: string, today: string): number | null {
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

export function loadsWithin(left: number, right: number): boolean {
  return Math.abs(left - right) <= LOAD_TOLERANCE_KG + 1e-9;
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
 * Move one step. A saved increment replaces the equipment scale and the load-based step.
 * Dumbbells move to the next rack weight. Cables move by 2.5 kg.
 * A barbell or plate-loaded step keeps the load-based size, then lands on a symmetric plate pair.
 * A decrease stops at 0 kg.
 */
export function stepBy(load: number, direction: 1 | -1, snap?: LoadSnap): number {
  const saved = positiveIncrementKg(snap?.incrementKg);
  if (saved != null) {
    return Math.max(0, roundKg(load + direction * saved));
  }
  const equipment = snap?.equipment ?? "other";
  const equipmentStep = stepEquipmentKg(load, direction, equipment);
  if (equipmentStep != null) {
    return equipmentStep;
  }
  const stepped = Math.max(0, roundKg(load + direction * weightStepKg(load)));
  if (equipment === "barbell" || equipment === "plate") {
    return snapLoadableKg(stepped, { equipment, direction: direction === 1 ? "up" : "down" });
  }
  return stepped;
}

/** Keep a suggestion from going more than one step past the hardest load in the window. */
export function clampToHardestStep(
  proposed: number,
  hardestKg: number,
  progress: LoadProgress,
  snap?: LoadSnap,
): number {
  const limit = stepBy(hardestKg, progress, snap);
  return isHarder(proposed, limit, progress) ? limit : proposed;
}

export function hardestLoad(loads: number[], progress: LoadProgress): number {
  let best = loads[0] ?? 0;
  for (const load of loads) {
    if (isHarder(load, best, progress)) {
      best = load;
    }
  }
  return best;
}

/**
 * Snap a weight to a loadable increment.
 * A saved progression increment wins. Missing uses the equipment scale, or 2.5 kg.
 */
export function roundToLoadableKg(
  value: number,
  incrementKg?: number | null,
  equipment?: LoadEquipment | null,
): number {
  const parsed = positiveIncrementKg(incrementKg);
  if (parsed == null && (equipment == null || equipment === "other")) {
    return roundKg(Math.round(value / DEFAULT_LOADABLE_INCREMENT_KG) * DEFAULT_LOADABLE_INCREMENT_KG);
  }
  return snapLoadableKg(value, { incrementKg, equipment: equipment ?? "other", direction: "nearest" });
}

/** Load for `nextReps` with the same Epley estimate the progress charts use. */
export function weightForNewRepTarget(
  loadKg: number,
  performedReps: number,
  nextReps: number,
  snap?: LoadSnap,
): number | null {
  const estimate = estimateEpley1Rm(loadKg, performedReps);
  if (estimate == null || !Number.isFinite(nextReps) || nextReps < 1) {
    return null;
  }
  const raw = nextReps === 1 ? estimate : estimate / (1 + nextReps / 30);
  return roundToLoadableKg(raw, snap?.incrementKg, snap?.equipment);
}

export function repTargetChangeRationale(
  performedReps: number,
  loadKg: number,
  nextReps: number,
  nextLoadKg: number,
): string {
  return `Last session was ${formatRepCount(performedReps)} at ${formatKgAmount(loadKg)}. ${formatRepCount(nextReps)} is about ${formatKgAmount(nextLoadKg)}.`;
}

/** Suggested Loaded (kg). A saved increment is already applied. Equipment snaps the rest. */
function presentableKg(weightKg: number, snap: LoadSnap | undefined): number {
  if (positiveIncrementKg(snap?.incrementKg) != null) {
    return roundKg(weightKg);
  }
  const equipment = snap?.equipment ?? "other";
  if (equipment === "other") {
    return roundKg(weightKg);
  }
  return snapLoadableKg(weightKg, { equipment, direction: "nearest" });
}

export function createSuggestion(snap: LoadSnap | undefined) {
  return function suggestion(
    weightKg: number,
    rationale: string,
    previous: { weightKg: number; reps: number | null },
    reps?: number,
  ): TargetWeightSuggestion {
    const result: TargetWeightSuggestion = {
      status: "suggestion",
      weightKg: presentableKg(weightKg, snap),
      rationale,
      previousWeightKg: roundKg(previous.weightKg),
      previousReps: previous.reps,
    };
    if (reps == null) {
      return result;
    }
    return { ...result, reps };
  };
}
