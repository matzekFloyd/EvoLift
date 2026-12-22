import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  cardioFormFromEntry,
  cardioFormIsDirty,
  emptyCardioFormDraft,
  parseCardioForm,
} from "./session-cardio";

describe("cardio log form", () => {
  it("turns minutes, kilometers, and optional fields into a cardio entry", () => {
    assert.deepEqual(
      parseCardioForm({
        durationMinutes: "12",
        durationSeconds: "",
        distanceKm: "3.2",
        rpe: "7",
        avgHeartRate: "142",
        notes: " incline 2 ",
      }),
      {
        ok: true,
        value: {
          durationSeconds: 720,
          distanceMeters: 3200,
          rpe: 7,
          avgHeartRateBpm: 142,
          notes: "incline 2",
        },
      },
    );
  });

  it("keeps seconds and treats blank optionals as empty", () => {
    const parsed = parseCardioForm({
      ...emptyCardioFormDraft,
      durationMinutes: "1",
      durationSeconds: "30",
    });
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.value.durationSeconds, 90);
      assert.equal(parsed.value.distanceMeters, null);
      assert.equal(parsed.value.notes, null);
    }
  });

  it("rejects a missing duration, a bad distance, and an RPE outside 1 to 10", () => {
    assert.deepEqual(parseCardioForm(emptyCardioFormDraft), {
      ok: false,
      message: "Please enter a valid duration.",
    });
    assert.equal(
      parseCardioForm({ ...emptyCardioFormDraft, durationMinutes: "12", durationSeconds: "60" }).ok,
      false,
    );
    assert.deepEqual(
      parseCardioForm({ ...emptyCardioFormDraft, durationMinutes: "12", distanceKm: "0" }),
      { ok: false, message: "Please enter a valid distance." },
    );
    assert.deepEqual(
      parseCardioForm({ ...emptyCardioFormDraft, durationMinutes: "12", rpe: "11" }),
      { ok: false, message: "Please enter a valid RPE." },
    );
  });

  it("fills the form from a saved entry and notices edits", () => {
    const entry = {
      duration_seconds: 720,
      distance_meters: "3200.00",
      rpe: 7,
      avg_heart_rate_bpm: 142,
      notes: "incline 2",
    };
    const draft = cardioFormFromEntry(entry);
    assert.equal(draft.durationMinutes, "12");
    assert.equal(draft.durationSeconds, "");
    assert.equal(draft.distanceKm, "3.2");
    assert.equal(cardioFormIsDirty(draft, entry), false);
    assert.equal(cardioFormIsDirty({ ...draft, durationSeconds: "0" }, entry), false);
    assert.equal(cardioFormIsDirty({ ...draft, rpe: "8" }, entry), true);
    assert.equal(cardioFormIsDirty(emptyCardioFormDraft, null), false);
  });
});
