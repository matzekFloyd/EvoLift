import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { buildExerciseProgressReport, type LifterProfile } from "@/lib/exercise-progress-insights";
import type { ExerciseWorkingSetSample } from "@/lib/insights-data";
import {
  lastCountedOverallLevelSessionId,
  overallLevelLastSessionBefore,
  overallLevelLastSessionGain,
  overallLevelLastSessionGainLabel,
} from "./overall-level-session-gain";

const PROFILE: LifterProfile = {
  sex: "male",
  bodyweightKg: 75,
  bodyweightEntries: [],
  ageYears: 30,
  ageIsApproximate: false,
};

const TODAY = "2026-03-01";

function lift(
  slug: string,
  label: string,
  totalKg: number,
  performedOn: string,
  sessionId: string,
): ExerciseWorkingSetSample {
  return {
    exerciseId: `ex-${slug}`,
    slug,
    label,
    sessionId,
    performedOn,
    reps: 1,
    loadedKg: totalKg,
    totalKg,
  };
}

const early = [
  lift("back-squat", "Barbell Back Squat", 70, "2026-02-01", "early"),
  lift("barbell-bench-press", "Barbell Bench Press", 55, "2026-02-01", "early"),
  lift("deadlift", "Barbell Deadlift", 90, "2026-02-01", "early"),
];

function afterLevel(samples: ExerciseWorkingSetSample[]) {
  return buildExerciseProgressReport(samples, { from: "", to: TODAY }, PROFILE).overallLevel;
}

function gainFor(samples: ExerciseWorkingSetSample[]) {
  const after = afterLevel(samples);
  const before = overallLevelLastSessionBefore({
    samples,
    hiddenExerciseIds: new Set(),
    profile: PROFILE,
    today: TODAY,
  });
  return {
    before,
    after,
    gain: overallLevelLastSessionGain({
      badge: after?.badge ?? "",
      progress: after?.progress ?? { fraction: null, nextLabel: null },
      before,
    }),
  };
}

describe("lastCountedOverallLevelSessionId", () => {
  it("keeps the last main-lift session when a later session has none", () => {
    const samples = [...early, lift("ez-bar-curl", "EZ-Bar Curl", 40, "2026-02-10", "curl")];
    assert.equal(
      lastCountedOverallLevelSessionId({
        samples,
        hiddenExerciseIds: new Set(),
        today: TODAY,
      }),
      "early",
    );
  });

  it("skips a session that is still unfinished", () => {
    const samples = [...early, lift("back-squat", "Barbell Back Squat", 80, "2026-02-10", "open")];
    assert.equal(
      lastCountedOverallLevelSessionId({
        samples,
        hiddenExerciseIds: new Set(),
        today: TODAY,
        completedSessions: [{ id: "early", performedOn: "2026-02-01", completedAt: "2026-02-01T18:00:00Z" }],
      }),
      "early",
    );
  });
});

describe("overallLevelLastSessionGain", () => {
  it("shows the gain when the last session raises the overall percentage", () => {
    const { before, after, gain } = gainFor([
      ...early,
      lift("back-squat", "Barbell Back Squat", 80, "2026-02-10", "later"),
      lift("barbell-bench-press", "Barbell Bench Press", 62, "2026-02-10", "later"),
      lift("deadlift", "Barbell Deadlift", 100, "2026-02-10", "later"),
    ]);
    assert.equal(after?.badge, before?.badge);
    assert.ok((after?.progress.fraction ?? 0) > (before?.fraction ?? 1));
    assert.ok(gain);
    assert.ok((gain?.gainPercent ?? 0) > 0);
    assert.equal(gain?.startPercent, Math.round((before?.fraction ?? 0) * 100));
    assert.equal(overallLevelLastSessionGainLabel(gain?.gainPercent ?? 0), `+${gain?.gainPercent}% last session`);
  });

  it("hides the segment when the last session does not change the percentage", () => {
    const { gain } = gainFor([
      ...early,
      lift("back-squat", "Barbell Back Squat", 70, "2026-02-10", "later"),
      lift("barbell-bench-press", "Barbell Bench Press", 55, "2026-02-10", "later"),
      lift("deadlift", "Barbell Deadlift", 90, "2026-02-10", "later"),
    ]);
    assert.equal(gain, null);
  });

  it("hides the segment when a weaker extra lift pulls the average down", () => {
    const { before, after, gain } = gainFor([
      lift("back-squat", "Barbell Back Squat", 92.5, "2026-02-01", "early"),
      lift("barbell-bench-press", "Barbell Bench Press", 70, "2026-02-01", "early"),
      lift("deadlift", "Barbell Deadlift", 115, "2026-02-01", "early"),
      lift("overhead-press", "Barbell Overhead Press", 32.5, "2026-02-10", "later"),
    ]);
    assert.ok(before?.fraction != null);
    assert.ok((after?.progress.fraction ?? 1) < (before?.fraction ?? 0) || after?.badge !== before?.badge);
    assert.equal(gain, null);
  });

  it("starts the segment at 0% after a level-up", () => {
    const { before, after, gain } = gainFor([
      ...early,
      lift("back-squat", "Barbell Back Squat", 100, "2026-02-10", "later"),
      lift("barbell-bench-press", "Barbell Bench Press", 75, "2026-02-10", "later"),
      lift("deadlift", "Barbell Deadlift", 125, "2026-02-10", "later"),
    ]);
    assert.equal(before?.badge, "Untrained");
    assert.equal(after?.badge, "Novice");
    assert.equal(gain?.startPercent, 0);
    assert.equal(gain?.gainPercent, Math.round((after?.progress.fraction ?? 0) * 100));
  });

  it("hides the segment while the overall level is provisional or Elite", () => {
    const provisional = gainFor([
      lift("back-squat", "Barbell Back Squat", 70, "2026-02-01", "early"),
      lift("barbell-bench-press", "Barbell Bench Press", 55, "2026-02-10", "later"),
    ]);
    assert.equal(provisional.after?.badge, "Provisional");
    assert.equal(provisional.gain, null);

    assert.equal(
      overallLevelLastSessionGain({
        badge: "Elite",
        progress: { fraction: 1, nextLabel: null },
        before: { badge: "Advanced", fraction: 0.9 },
      }),
      null,
    );
  });
});
