import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { latestPreviousExerciseNote, type ExerciseNoteHistoryRow } from "./exercise-note-history";

function row(
  overrides: Partial<ExerciseNoteHistoryRow> & Pick<ExerciseNoteHistoryRow, "sessionId" | "notes">,
): ExerciseNoteHistoryRow {
  return {
    performedOn: "2026-10-01",
    sessionCreatedAt: "2026-10-01T10:00:00Z",
    ...overrides,
  };
}

const current = {
  sessionId: "today",
  performedOn: "2026-10-14",
  sessionCreatedAt: "2026-10-14T09:00:00Z",
};

describe("latestPreviousExerciseNote", () => {
  it("returns the note from the previous session", () => {
    const note = latestPreviousExerciseNote(
      [
        row({ sessionId: "today", performedOn: "2026-10-14", notes: "this session" }),
        row({
          sessionId: "previous",
          performedOn: "2026-10-10",
          sessionCreatedAt: "2026-10-10T10:00:00Z",
          notes: " Seat 4 ",
        }),
        row({
          sessionId: "older",
          performedOn: "2026-10-03",
          sessionCreatedAt: "2026-10-03T10:00:00Z",
          notes: "old cue",
        }),
      ],
      current,
    );
    assert.equal(note, "Seat 4");
  });

  it("hides Last note when the previous session has a blank note", () => {
    const note = latestPreviousExerciseNote(
      [
        row({ sessionId: "today", performedOn: "2026-10-14", notes: "this session" }),
        row({
          sessionId: "blank",
          performedOn: "2026-10-10",
          sessionCreatedAt: "2026-10-10T10:00:00Z",
          notes: "   ",
        }),
        row({
          sessionId: "cue",
          performedOn: "2026-10-03",
          sessionCreatedAt: "2026-10-03T10:00:00Z",
          notes: " Seat 4 ",
        }),
      ],
      current,
    );
    assert.equal(note, null);
  });

  it("ignores a later session and another session later the same day", () => {
    const note = latestPreviousExerciseNote(
      [
        row({
          sessionId: "future",
          performedOn: "2026-10-20",
          notes: "later week",
        }),
        row({
          sessionId: "afternoon",
          performedOn: "2026-10-14",
          sessionCreatedAt: "2026-10-14T18:00:00Z",
          notes: "later today",
        }),
        row({
          sessionId: "morning",
          performedOn: "2026-10-14",
          sessionCreatedAt: "2026-10-14T07:00:00Z",
          notes: "morning cue",
        }),
      ],
      current,
    );
    assert.equal(note, "morning cue");
  });

  it("returns null when every earlier note is empty", () => {
    assert.equal(
      latestPreviousExerciseNote(
        [row({ sessionId: "old", notes: null }), row({ sessionId: "today", notes: "keep" })],
        current,
      ),
      null,
    );
  });
});
