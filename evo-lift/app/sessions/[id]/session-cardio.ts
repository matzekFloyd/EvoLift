import {
  CARDIO_DISTANCE_MAX_METERS,
  CARDIO_DURATION_MAX_SECONDS,
  parseCardioEntryFields,
  type CardioEntryFields,
} from "@/lib/cardio-exercise";

export type CardioFormDraft = {
  durationMinutes: string;
  durationSeconds: string;
  distanceKm: string;
  rpe: string;
  avgHeartRate: string;
  notes: string;
};

export const emptyCardioFormDraft: CardioFormDraft = {
  durationMinutes: "",
  durationSeconds: "",
  distanceKm: "",
  rpe: "",
  avgHeartRate: "",
  notes: "",
};

export type SavedCardioFields = {
  duration_seconds: number;
  distance_meters: number | string | null;
  rpe: number | null;
  avg_heart_rate_bpm: number | null;
  notes: string | null;
};

export function cardioFormFromEntry(entry: SavedCardioFields | null): CardioFormDraft {
  if (!entry) {
    return emptyCardioFormDraft;
  }
  const minutes = Math.floor(entry.duration_seconds / 60);
  const seconds = entry.duration_seconds % 60;
  const meters = finiteNumber(entry.distance_meters);
  return {
    durationMinutes: String(minutes),
    durationSeconds: seconds > 0 ? String(seconds) : "",
    distanceKm: meters == null ? "" : trimNumber(meters / 1000),
    rpe: entry.rpe == null ? "" : String(entry.rpe),
    avgHeartRate: entry.avg_heart_rate_bpm == null ? "" : String(entry.avg_heart_rate_bpm),
    notes: entry.notes ?? "",
  };
}

export function cardioFormIsDirty(draft: CardioFormDraft, entry: SavedCardioFields | null): boolean {
  const baseline = cardioFormFromEntry(entry);
  return (Object.keys(baseline) as Array<keyof CardioFormDraft>).some(
    (key) => normalizeCardioField(key, draft[key]) !== normalizeCardioField(key, baseline[key]),
  );
}

export function parseCardioForm(
  draft: CardioFormDraft,
): { ok: true; value: CardioEntryFields } | { ok: false; message: string } {
  const duration = parseDuration(draft.durationMinutes, draft.durationSeconds);
  if (!duration.ok) {
    return duration;
  }
  const distance = parseDistanceKm(draft.distanceKm);
  if (!distance.ok) {
    return distance;
  }
  return parseCardioEntryFields({
    durationSeconds: duration.value,
    distanceMeters: distance.value,
    rpe: optionalNumber(draft.rpe),
    avgHeartRateBpm: optionalNumber(draft.avgHeartRate),
    notes: draft.notes,
  });
}

function parseDuration(
  minutesText: string,
  secondsText: string,
): { ok: true; value: number } | { ok: false; message: string } {
  const minutesBlank = minutesText.trim() === "";
  const secondsTrimmed = secondsText.trim();
  const secondsBlank = secondsTrimmed === "" || secondsTrimmed === "0";
  if (minutesBlank && secondsBlank) {
    return { ok: false, message: "Please enter a valid duration." };
  }
  const minutes = minutesBlank ? 0 : Number(minutesText);
  const seconds = secondsTrimmed === "" ? 0 : Number(secondsText);
  if (
    !Number.isInteger(minutes) ||
    minutes < 0 ||
    !Number.isInteger(seconds) ||
    seconds < 0 ||
    seconds > 59
  ) {
    return { ok: false, message: "Please enter a valid duration." };
  }
  const total = minutes * 60 + seconds;
  if (total < 1 || total > CARDIO_DURATION_MAX_SECONDS) {
    return { ok: false, message: "Please enter a valid duration." };
  }
  return { ok: true, value: total };
}

function parseDistanceKm(
  text: string,
): { ok: true; value: number | null } | { ok: false; message: string } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  const kilometers = Number(trimmed);
  if (!Number.isFinite(kilometers) || kilometers <= 0) {
    return { ok: false, message: "Please enter a valid distance." };
  }
  const meters = Math.round(kilometers * 1000 * 100) / 100;
  if (meters > CARDIO_DISTANCE_MAX_METERS) {
    return { ok: false, message: "Please enter a valid distance." };
  }
  return { ok: true, value: meters };
}

function optionalNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  return Number(trimmed);
}

function normalizeCardioField(key: keyof CardioFormDraft, value: string): string {
  const trimmed = value.trim();
  if (key === "durationSeconds" && (trimmed === "" || trimmed === "0")) {
    return "";
  }
  return trimmed;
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
