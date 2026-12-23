import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "vitest";
import { EXERCISE_MUSCLE_AREA_ROWS } from "./muscle-areas";
import {
  CARDIO_DISTANCE_MAX_METERS,
  CARDIO_DURATION_MAX_SECONDS,
  CARDIO_EXERCISES,
  CARDIO_SET_MESSAGE,
  CARDIO_TARGET_DURATION_MESSAGE,
  exerciseHistoryEmptyMessage,
  formatCardioSummary,
  formatTargetDuration,
  isCardioExerciseSlug,
  isExerciseKind,
  omitCardioInsightSamples,
  parseCardioEntryFields,
  parseOptionalTargetDurationMinutes,
} from "./cardio-exercise";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function readRepo(...parts: string[]): string {
  return readFileSync(path.join(repoRoot, ...parts), "utf8").replace(/\r\n/g, "\n");
}

describe("cardio exercises", () => {
  it("keeps the catalog alphabetical and separate from muscle areas", () => {
    const slugs = CARDIO_EXERCISES.map((exercise) => exercise.slug);
    assert.deepEqual(slugs, [...slugs].sort((left, right) => left.localeCompare(right)));
    assert.equal(new Set(slugs).size, slugs.length);
    assert.equal(isExerciseKind("cardio"), true);
    assert.equal(isExerciseKind("strength"), true);
    assert.equal(isExerciseKind("hiit"), false);

    for (const exercise of CARDIO_EXERCISES) {
      assert.equal(isCardioExerciseSlug(exercise.slug), true);
      assert.equal(
        EXERCISE_MUSCLE_AREA_ROWS.some(([slug]) => slug === exercise.slug),
        false,
        exercise.slug,
      );
    }
    assert.equal(isCardioExerciseSlug("back-squat"), false);
    assert.equal(isCardioExerciseSlug(null), false);
    assert.equal(exerciseHistoryEmptyMessage("treadmill"), "No cardio logged yet for this exercise.");
    assert.equal(exerciseHistoryEmptyMessage("back-squat"), "No sets logged yet for this exercise.");
  });

  it("stores the same catalog rows in the migration and seeds", () => {
    const migration = readRepo("supabase", "migrations", "20261208150000_cardio_exercise_kind.sql");
    const exercises = readRepo("supabase", "seeds", "001_exercises.sql");
    const translations = readRepo("supabase", "seeds", "002_exercise_translations.sql");
    assert.equal(migration.includes("create type public.exercise_kind as enum (\n  'strength',\n  'cardio'\n);"), true);
    assert.equal(migration.includes("default 'strength'"), true);
    assert.equal(migration.includes("workout_cardio_entries"), true);
    assert.equal(exercises.trimEnd().endsWith(";"), true);
    assert.equal(translations.trimEnd().endsWith(";"), true);
    assert.equal(exercises.split(";").filter((part) => part.trim().length > 0).length, 1);
    assert.equal(translations.split(";").filter((part) => part.trim().length > 0).length, 1);
    for (const exercise of CARDIO_EXERCISES) {
      const names = `('${exercise.slug}', '${exercise.nameEn}', '${exercise.nameDe}')`;
      assert.equal(exercises.includes(`'${exercise.slug}'`), true, exercise.slug);
      assert.equal(translations.includes(names), true, exercise.slug);
      assert.equal(migration.includes(names), true, exercise.slug);
    }
  });

  it("requires duration and keeps distance, RPE, heart rate, and note optional", () => {
    const parsed = parseCardioEntryFields({
      durationSeconds: 12 * 60,
      distanceMeters: 3200.5,
      rpe: 7,
      avgHeartRateBpm: 142,
      notes: " incline 2 ",
    });
    assert.deepEqual(parsed, {
      ok: true,
      value: {
        durationSeconds: 720,
        distanceMeters: 3200.5,
        rpe: 7,
        avgHeartRateBpm: 142,
        notes: "incline 2",
      },
    });

    const durationOnly = parseCardioEntryFields({
      durationSeconds: 60,
      distanceMeters: undefined,
      rpe: null,
      avgHeartRateBpm: null,
      notes: "   ",
    });
    assert.equal(durationOnly.ok, true);
    if (durationOnly.ok) {
      assert.equal(durationOnly.value.distanceMeters, null);
      assert.equal(durationOnly.value.notes, null);
    }
  });

  it("rejects values a cardio entry cannot store", () => {
    assert.equal(
      parseCardioEntryFields({
        durationSeconds: 0,
        distanceMeters: null,
        rpe: null,
        avgHeartRateBpm: null,
        notes: null,
      }).ok,
      false,
    );
    assert.equal(
      message({ durationSeconds: CARDIO_DURATION_MAX_SECONDS + 1 }),
      "Please enter a valid duration.",
    );
    assert.equal(message({ distanceMeters: 0 }), "Please enter a valid distance.");
    assert.equal(
      message({ distanceMeters: CARDIO_DISTANCE_MAX_METERS + 1 }),
      "Please enter a valid distance.",
    );
    assert.equal(message({ distanceMeters: 1.234 }), "Please enter a valid distance.");
    assert.equal(message({ rpe: 11 }), "Please enter a valid RPE.");
    assert.equal(message({ avgHeartRateBpm: 20 }), "Please enter a valid average heart rate.");
    assert.equal(message({ notes: 1 }), "notes must be a string or null.");
    assert.match(CARDIO_SET_MESSAGE, /duration/);
    assert.match(CARDIO_SET_MESSAGE, /Weight and reps/);
  });

  it("shows a logged cardio block as one line", () => {
    assert.equal(
      formatCardioSummary("Stepper", {
        durationSeconds: 12 * 60,
        distanceMeters: null,
        rpe: 7,
        avgHeartRateBpm: 142,
      }),
      "Stepper · 12 min · RPE 7 · Ø 142 bpm",
    );
    assert.equal(
      formatCardioSummary("Treadmill", {
        durationSeconds: 90,
        distanceMeters: 3200.5,
        rpe: null,
        avgHeartRateBpm: null,
      }),
      "Treadmill · 1 min 30 sec · 3.2 km",
    );
    assert.equal(
      formatCardioSummary("Rower", {
        durationSeconds: 600,
        distanceMeters: 800,
        rpe: null,
        avgHeartRateBpm: null,
      }),
      "Rower · 10 min · 800 m",
    );
  });

  it("counts a saved cardio entry as logged on Home", () => {
    const migration = readRepo("supabase", "migrations", "20261208180000_home_cardio_logged.sql");
    assert.match(migration, /workout_cardio_entries/);
    assert.match(migration, /count\(cardio\.session_exercise_id\) > 0/);
    assert.match(migration, /e\.kind = 'cardio'/);
  });

  it("stores an optional target duration on templates, plans, and sessions", () => {
    const migration = readRepo("supabase", "migrations", "20261222120000_cardio_target_duration.sql");
    assert.match(migration, /workout_template_exercises[\s\S]*target_duration_seconds/);
    assert.match(migration, /workout_plan_day_exercises[\s\S]*target_duration_seconds/);
    assert.match(migration, /workout_session_exercises[\s\S]*target_duration_seconds/);
    assert.match(migration, /wte\.position/);
  });

  it("reads a blank or whole-minute target duration", () => {
    assert.deepEqual(parseOptionalTargetDurationMinutes(""), { ok: true, seconds: null });
    assert.deepEqual(parseOptionalTargetDurationMinutes("12"), { ok: true, seconds: 720 });
    assert.equal(parseOptionalTargetDurationMinutes("0").ok, false);
    assert.equal(
      parseOptionalTargetDurationMinutes("1.5").ok
        ? ""
        : (parseOptionalTargetDurationMinutes("1.5") as { message: string }).message,
      CARDIO_TARGET_DURATION_MESSAGE,
    );
    assert.equal(formatTargetDuration(720), "Target 12 min");
  });

  it("drops cardio samples from strength insight lists", () => {
    assert.deepEqual(
      omitCardioInsightSamples([
        { slug: "deadlift" },
        { slug: "treadmill" },
        { slug: "back-squat" },
      ]).map((row) => row.slug),
      ["deadlift", "back-squat"],
    );
  });
});

function message(overrides: Partial<Parameters<typeof parseCardioEntryFields>[0]>): string {
  const parsed = parseCardioEntryFields({
    durationSeconds: 60,
    distanceMeters: null,
    rpe: null,
    avgHeartRateBpm: null,
    notes: null,
    ...overrides,
  });
  assert.equal(parsed.ok, false);
  if (parsed.ok) {
    return "";
  }
  return parsed.message;
}
