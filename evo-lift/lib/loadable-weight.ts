/**
 * Weights a lifter can actually put on the equipment.
 * A saved per-exercise increment wins over these defaults.
 */

/** How the exercise is loaded. Other keeps the existing 2.5 kg fallback. */
export type LoadEquipment = "dumbbell" | "barbell" | "plate" | "cable" | "other";

export type SnapDirection = "nearest" | "up" | "down";

/**
 * Barbell lifts whose slug does not start with `barbell-`.
 * Plate-loaded machines use the `plate-loaded-` prefix.
 */
const UNPREFIXED_BARBELL_SLUGS = new Set([
  "back-squat",
  "close-grip-bench-press",
  "deadlift",
  "front-squat",
  "overhead-press",
  "sumo-deadlift",
]);

const CABLE_STEP_CENTS = 250;
const PLATE_STEP_CENTS = 50;
/** 0.5 kg and 1.5 kg cannot be made with a matching plate on each side. */
const IMPOSSIBLE_PLATE_TOTAL_CENTS = new Set([50, 150]);

export function loadEquipmentFromSlug(slug: string | null | undefined): LoadEquipment {
  if (slug == null || slug.length === 0) {
    return "other";
  }
  if (slug.includes("dumbbell")) {
    return "dumbbell";
  }
  if (slug.includes("cable")) {
    return "cable";
  }
  if (slug.startsWith("plate-loaded")) {
    return "plate";
  }
  if (
    slug.startsWith("barbell-") ||
    slug.includes("ez-bar") ||
    slug.includes("trap-bar") ||
    UNPREFIXED_BARBELL_SLUGS.has(slug)
  ) {
    return "barbell";
  }
  return "other";
}

/** A saved progression increment. Zero, negative, and non-numeric values stay unset. */
export function positiveIncrementKg(incrementKg: number | null | undefined): number | null {
  if (incrementKg == null) {
    return null;
  }
  const parsed = Number(incrementKg);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function toCents(kg: number): number {
  return Math.round(kg * 100);
}

function fromCents(cents: number): number {
  return cents / 100;
}

function isDumbbellKg(kg: number): boolean {
  if (kg === 0) {
    return true;
  }
  if (kg >= 1 && kg <= 10) {
    return true;
  }
  return kg >= 12 && kg % 2 === 0;
}

function isSymmetricPlateCents(cents: number): boolean {
  return cents >= 0 && cents % PLATE_STEP_CENTS === 0 && !IMPOSSIBLE_PLATE_TOTAL_CENTS.has(cents);
}

/**
 * Per-side plates: 0.5, 1, 1.25, 1.5, 2, 2.5, 5, 10, 15, 20, 25 kg.
 * The same plates go on both sides, so the added load is twice one side.
 * 0.5 kg and 1.5 kg totals are the loads that pair cannot make.
 * The bar or carriage is base weight, not part of this plate stack.
 */
export function isSymmetricPlateLoadKg(kg: number): boolean {
  if (!Number.isFinite(kg) || kg < 0) {
    return false;
  }
  return isSymmetricPlateCents(toCents(kg));
}

function snapStepCents(cents: number, stepCents: number, direction: SnapDirection): number {
  const value = Math.max(0, cents);
  if (direction === "up") {
    return Math.ceil(value / stepCents - 1e-9) * stepCents;
  }
  if (direction === "down") {
    return Math.max(0, Math.floor(value / stepCents + 1e-9) * stepCents);
  }
  return Math.round(value / stepCents) * stepCents;
}

function snapDumbbellCents(cents: number, direction: SnapDirection): number {
  const value = Math.max(0, cents);
  if (direction === "up") {
    let kg = Math.ceil(value / 100 - 1e-9);
    while (!isDumbbellKg(kg)) {
      kg += 1;
    }
    return kg * 100;
  }
  if (direction === "down") {
    let kg = Math.floor(value / 100 + 1e-9);
    while (kg > 0 && !isDumbbellKg(kg)) {
      kg -= 1;
    }
    return Math.max(0, kg * 100);
  }
  const down = snapDumbbellCents(value, "down");
  const up = snapDumbbellCents(value, "up");
  if (value - down < up - value) {
    return down;
  }
  return up;
}

function snapPlateCents(cents: number, direction: SnapDirection): number {
  const value = Math.max(0, cents);
  if (direction === "up") {
    let next = Math.ceil(value / PLATE_STEP_CENTS - 1e-9) * PLATE_STEP_CENTS;
    while (!isSymmetricPlateCents(next)) {
      next += PLATE_STEP_CENTS;
    }
    return next;
  }
  if (direction === "down") {
    let next = Math.floor(value / PLATE_STEP_CENTS + 1e-9) * PLATE_STEP_CENTS;
    while (next > 0 && !isSymmetricPlateCents(next)) {
      next -= PLATE_STEP_CENTS;
    }
    return Math.max(0, next);
  }
  const down = snapPlateCents(value, "down");
  const up = snapPlateCents(value, "up");
  if (value - down < up - value) {
    return down;
  }
  return up;
}

function snapForEquipment(cents: number, equipment: LoadEquipment, direction: SnapDirection): number {
  if (equipment === "dumbbell") {
    return snapDumbbellCents(cents, direction);
  }
  if (equipment === "barbell" || equipment === "plate") {
    return snapPlateCents(cents, direction);
  }
  return snapStepCents(cents, CABLE_STEP_CENTS, direction);
}

/**
 * Snap Loaded (kg) onto a weight the equipment can hold.
 * A saved increment replaces the equipment scale.
 * `baseWeightKg` is the bar or carriage. It stays out of the plate stack:
 * this snaps the added load, not added load plus the base.
 */
export function snapLoadableKg(
  value: number,
  options: {
    equipment?: LoadEquipment | null;
    incrementKg?: number | null;
    direction?: SnapDirection;
    baseWeightKg?: number | null;
  } = {},
): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const direction = options.direction ?? "nearest";
  const increment = positiveIncrementKg(options.incrementKg);
  const equipment = options.equipment ?? "other";
  const cents = toCents(Math.max(0, value));
  if (increment != null) {
    return fromCents(snapStepCents(cents, toCents(increment), direction));
  }
  return fromCents(snapForEquipment(cents, equipment, direction));
}

/**
 * Next load in one direction.
 * Dumbbells move to the next rack weight. Cables move by 2.5 kg.
 * Barbell and plate-loaded moves return null so the caller can keep the
 * percentage step and then snap the result onto the plate stack.
 */
export function stepEquipmentKg(
  loadKg: number,
  direction: 1 | -1,
  equipment: LoadEquipment,
): number | null {
  if (!Number.isFinite(loadKg)) {
    return 0;
  }
  const cents = toCents(Math.max(0, loadKg));
  if (equipment === "dumbbell") {
    if (direction === 1) {
      return fromCents(snapDumbbellCents(cents + 1, "up"));
    }
    if (cents <= 0) {
      return 0;
    }
    return fromCents(snapDumbbellCents(cents - 1, "down"));
  }
  if (equipment === "cable") {
    if (direction === 1) {
      return fromCents(snapStepCents(cents + 1, CABLE_STEP_CENTS, "up"));
    }
    if (cents <= 0) {
      return 0;
    }
    return fromCents(snapStepCents(cents - 1, CABLE_STEP_CENTS, "down"));
  }
  return null;
}
