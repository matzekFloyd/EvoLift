/** Catalog cardio exercises. Strength exercises stay on weight and reps. */

export const EXERCISE_KINDS = ["strength", "cardio"] as const;

export type ExerciseKind = (typeof EXERCISE_KINDS)[number];

export const CARDIO_EXERCISES = [
  { slug: "cross-trainer", nameEn: "Cross Trainer", nameDe: "Crosstrainer" },
  { slug: "rower", nameEn: "Rower", nameDe: "Rudergeraet" },
  { slug: "stationary-bike", nameEn: "Stationary Bike", nameDe: "Heimtrainer" },
  { slug: "stepper", nameEn: "Stepper", nameDe: "Stepper" },
  { slug: "treadmill", nameEn: "Treadmill", nameDe: "Laufband" },
] as const;

const CARDIO_SLUGS = new Set<string>(CARDIO_EXERCISES.map((exercise) => exercise.slug));

export const CARDIO_DURATION_MAX_SECONDS = 24 * 60 * 60;
export const CARDIO_DISTANCE_MAX_METERS = 200_000;
export const CARDIO_RPE_MIN = 1;
export const CARDIO_RPE_MAX = 10;
export const CARDIO_HEART_RATE_MIN = 30;
export const CARDIO_HEART_RATE_MAX = 250;
export const CARDIO_NOTES_MAX_LENGTH = 500;

export const CARDIO_SET_MESSAGE =
  "Cardio is logged with duration. Weight and reps stay on strength exercises.";

export const CARDIO_TARGET_DURATION_MESSAGE = "Please enter a valid target duration.";

export const CARDIO_TARGET_DURATION_MAX_MINUTES = CARDIO_DURATION_MAX_SECONDS / 60;

export function isExerciseKind(value: string): value is ExerciseKind {
  return (EXERCISE_KINDS as readonly string[]).includes(value);
}

export function isCardioExerciseSlug(slug: string | null | undefined): boolean {
  return slug != null && CARDIO_SLUGS.has(slug);
}

/** Drop cardio rows so volume, 1RM, pace, comparisons, and overall level stay on strength. */
export function omitCardioInsightSamples<T extends { slug: string }>(samples: readonly T[]): T[] {
  return samples.filter((sample) => !isCardioExerciseSlug(sample.slug));
}

/** Blank is allowed. A filled target is whole minutes from 1 to 24 hours. */
export function parseOptionalTargetDurationMinutes(
  raw: string,
): { ok: true; seconds: number | null } | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, seconds: null };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, message: CARDIO_TARGET_DURATION_MESSAGE };
  }
  const minutes = Number(trimmed);
  if (!Number.isInteger(minutes) || minutes <= 0 || minutes > CARDIO_TARGET_DURATION_MAX_MINUTES) {
    return { ok: false, message: CARDIO_TARGET_DURATION_MESSAGE };
  }
  return { ok: true, seconds: minutes * 60 };
}

export function parseOptionalTargetDurationSeconds(
  value: unknown,
): { ok: true; seconds: number | null } | { ok: false; message: string } {
  if (value === undefined || value === null || value === "") {
    return { ok: true, seconds: null };
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0 || value > CARDIO_DURATION_MAX_SECONDS) {
    return { ok: false, message: CARDIO_TARGET_DURATION_MESSAGE };
  }
  return { ok: true, seconds: value };
}

export function targetDurationMinutesFromSeconds(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) {
    return "";
  }
  return String(Math.round(seconds / 60));
}

export function formatTargetDuration(seconds: number): string {
  return `Target ${formatCardioDuration(seconds)}`;
}

export function exerciseHistoryEmptyMessage(slug: string): string {
  if (isCardioExerciseSlug(slug)) {
    return "No cardio logged yet for this exercise.";
  }
  return "No sets logged yet for this exercise.";
}

export type CardioEntryFields = {
  durationSeconds: number;
  distanceMeters: number | null;
  rpe: number | null;
  avgHeartRateBpm: number | null;
  notes: string | null;
};

export function parseCardioEntryFields(input: {
  durationSeconds: unknown;
  distanceMeters: unknown;
  rpe: unknown;
  avgHeartRateBpm: unknown;
  notes: unknown;
}): { ok: true; value: CardioEntryFields } | { ok: false; message: string } {
  const durationSeconds = requiredInt(
    input.durationSeconds,
    "duration",
    1,
    CARDIO_DURATION_MAX_SECONDS,
  );
  if (typeof durationSeconds !== "number") {
    return durationSeconds;
  }

  const distanceMeters = optionalDistance(input.distanceMeters);
  if (!distanceMeters.ok) {
    return distanceMeters;
  }

  const rpe = optionalInt(input.rpe, "RPE", CARDIO_RPE_MIN, CARDIO_RPE_MAX);
  if (!rpe.ok) {
    return rpe;
  }

  const avgHeartRateBpm = optionalInt(
    input.avgHeartRateBpm,
    "average heart rate",
    CARDIO_HEART_RATE_MIN,
    CARDIO_HEART_RATE_MAX,
  );
  if (!avgHeartRateBpm.ok) {
    return avgHeartRateBpm;
  }

  const notes = optionalNotes(input.notes);
  if (!notes.ok) {
    return notes;
  }

  return {
    ok: true,
    value: {
      durationSeconds,
      distanceMeters: distanceMeters.value,
      rpe: rpe.value,
      avgHeartRateBpm: avgHeartRateBpm.value,
      notes: notes.value,
    },
  };
}

function requiredInt(
  value: unknown,
  field: string,
  min: number,
  max: number,
): number | { ok: false; message: string } {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    return { ok: false, message: `Please enter a valid ${field}.` };
  }
  return value;
}

function optionalInt(
  value: unknown,
  field: string,
  min: number,
  max: number,
): { ok: true; value: number | null } | { ok: false; message: string } {
  if (value === undefined || value === null) {
    return { ok: true, value: null };
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    return { ok: false, message: `Please enter a valid ${field}.` };
  }
  return { ok: true, value };
}

function optionalDistance(
  value: unknown,
): { ok: true; value: number | null } | { ok: false; message: string } {
  if (value === undefined || value === null) {
    return { ok: true, value: null };
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return { ok: false, message: "Please enter a valid distance." };
  }
  if (value <= 0 || value > CARDIO_DISTANCE_MAX_METERS || decimalPlaces(value) > 2) {
    return { ok: false, message: "Please enter a valid distance." };
  }
  return { ok: true, value };
}

function optionalNotes(
  value: unknown,
): { ok: true; value: string | null } | { ok: false; message: string } {
  if (value === undefined || value === null) {
    return { ok: true, value: null };
  }
  if (typeof value !== "string") {
    return { ok: false, message: "notes must be a string or null." };
  }
  if (value.length > CARDIO_NOTES_MAX_LENGTH) {
    return {
      ok: false,
      message: `notes cannot be longer than ${CARDIO_NOTES_MAX_LENGTH} characters.`,
    };
  }
  const trimmed = value.trim();
  return { ok: true, value: trimmed.length > 0 ? trimmed : null };
}

function decimalPlaces(value: number): number {
  const text = value.toString();
  if (text.includes("e") || text.includes("E")) {
    return 99;
  }
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : text.length - dot - 1;
}

export type CardioDisplayFields = {
  durationSeconds: number;
  distanceMeters: number | string | null;
  rpe: number | null;
  avgHeartRateBpm: number | null;
};

/** Compact log without the exercise name, such as "12 min · RPE 7 · Ø 142 bpm". */
export function formatCardioCompactLine(entry: CardioDisplayFields): string {
  const parts = [formatCardioDuration(entry.durationSeconds)];
  const distance = formatCardioDistance(entry.distanceMeters);
  if (distance) {
    parts.push(distance);
  }
  if (entry.rpe != null) {
    parts.push(`RPE ${entry.rpe}`);
  }
  if (entry.avgHeartRateBpm != null) {
    parts.push(`Ø ${entry.avgHeartRateBpm} bpm`);
  }
  return parts.join(" · ");
}

/** Session and history line, such as "Stepper · 12 min · RPE 7 · Ø 142 bpm". */
export function formatCardioSummary(name: string, entry: CardioDisplayFields): string {
  const line = formatCardioCompactLine(entry);
  const label = name.trim();
  return label ? `${label} · ${line}` : line;
}

export function formatCardioDuration(durationSeconds: number): string {
  const hours = Math.floor(durationSeconds / 3600);
  const minutes = Math.floor((durationSeconds % 3600) / 60);
  const seconds = durationSeconds % 60;
  const parts: string[] = [];
  if (hours > 0) {
    parts.push(`${hours} h`);
  }
  if (minutes > 0) {
    parts.push(`${minutes} min`);
  }
  if (seconds > 0 || parts.length === 0) {
    parts.push(`${seconds} sec`);
  }
  return parts.join(" ");
}

export function formatCardioDistance(distanceMeters: number | string | null): string | null {
  const meters = finiteNumber(distanceMeters);
  if (meters == null || meters <= 0) {
    return null;
  }
  if (meters >= 1000) {
    return `${trimNumber(meters / 1000)} km`;
  }
  return `${trimNumber(meters)} m`;
}

function finiteNumber(value: number | string | null | undefined): number | null {
  if (value == null || value === "") {
    return null;
  }
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function trimNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return rounded.toFixed(2).replace(/\.?0+$/, "");
}
