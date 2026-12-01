export const COLOR_SCHEME_STORAGE_KEY = "evolift-color-scheme";
export const SUN_COORDS_STORAGE_KEY = "evolift-sun-coords";

/** Local time the fallback day starts and ends when location is unavailable. */
export const SUN_FALLBACK_LIGHT_START_MINUTES = 7 * 60;
export const SUN_FALLBACK_LIGHT_END_MINUTES = 19 * 60;

export const COLOR_SCHEMES = ["system", "light", "dark", "sunset"] as const;

export type ColorScheme = (typeof COLOR_SCHEMES)[number];

export const COLOR_SCHEME_OPTIONS: ReadonlyArray<{ id: ColorScheme; label: string }> = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "sunset", label: "Sunset to sunrise" },
];

export type SunCoords = {
  latitude: number;
  longitude: number;
};

export type SolarDay =
  | { kind: "normal"; sunriseUtcHours: number; sunsetUtcHours: number }
  | { kind: "always-up" }
  | { kind: "always-down" };

type SchemeStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const RADIANS = Math.PI / 180;

function clockLabel(minutes: number): string {
  return `${Math.floor(minutes / 60)}:00`;
}

export const SUN_FALLBACK_NOTE = `Location is off. The app is light from ${clockLabel(SUN_FALLBACK_LIGHT_START_MINUTES)} to ${clockLabel(SUN_FALLBACK_LIGHT_END_MINUTES)} in your time zone.`;

export const SUN_LOCATION_NOTE = "Switches at sunrise and sunset for this location.";

export function parseColorScheme(value: string | null): ColorScheme {
  if (value === "light" || value === "dark" || value === "sunset" || value === "system") {
    return value;
  }
  return "system";
}

export function parseSunCoords(value: string | null): SunCoords | null {
  if (!value) {
    return null;
  }
  try {
    const parsed = JSON.parse(value) as { latitude?: unknown; longitude?: unknown };
    const latitude = parsed.latitude;
    const longitude = parsed.longitude;
    if (typeof latitude !== "number" || typeof longitude !== "number") {
      return null;
    }
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null;
    }
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return null;
    }
    return { latitude, longitude };
  } catch {
    return null;
  }
}

function dayOfYear(at: Date): number {
  const start = Date.UTC(at.getFullYear(), 0, 0);
  const today = Date.UTC(at.getFullYear(), at.getMonth(), at.getDate());
  return Math.floor((today - start) / 86_400_000);
}

function wrapDegrees(value: number): number {
  return ((value % 360) + 360) % 360;
}

function wrapHours(value: number): number {
  return ((value % 24) + 24) % 24;
}

/**
 * Sunrise and sunset for the local calendar day, from the US Naval Observatory approximation.
 * Polar day and polar night return a whole-day result.
 */
export function solarDay(at: Date, coords: SunCoords): SolarDay {
  const zenith = 90.833;
  const day = dayOfYear(at);
  const longitudeHour = coords.longitude / 15;

  function event(rising: boolean): number | "none" | "always" {
    const approximate = day + ((rising ? 6 : 18) - longitudeHour) / 24;
    const meanAnomaly = 0.9856 * approximate - 3.289;
    const longitudeSun = wrapDegrees(
      meanAnomaly +
        1.916 * Math.sin(meanAnomaly * RADIANS) +
        0.02 * Math.sin(2 * meanAnomaly * RADIANS) +
        282.634,
    );
    let rightAscension = Math.atan(0.91764 * Math.tan(longitudeSun * RADIANS)) / RADIANS;
    rightAscension = wrapDegrees(rightAscension);
    const longitudeQuadrant = Math.floor(longitudeSun / 90) * 90;
    const ascensionQuadrant = Math.floor(rightAscension / 90) * 90;
    rightAscension = (rightAscension + (longitudeQuadrant - ascensionQuadrant)) / 15;
    const sinDeclination = 0.39782 * Math.sin(longitudeSun * RADIANS);
    const cosDeclination = Math.cos(Math.asin(sinDeclination));
    const cosHour =
      (Math.cos(zenith * RADIANS) - sinDeclination * Math.sin(coords.latitude * RADIANS)) /
      (cosDeclination * Math.cos(coords.latitude * RADIANS));
    if (cosHour > 1) {
      return "none";
    }
    if (cosHour < -1) {
      return "always";
    }
    const hourAngle =
      (rising ? 360 - Math.acos(cosHour) / RADIANS : Math.acos(cosHour) / RADIANS) / 15;
    return wrapHours(hourAngle + rightAscension - 0.06571 * approximate - 6.622 - longitudeHour);
  }

  const sunrise = event(true);
  const sunset = event(false);
  if (sunrise === "always" || sunset === "always") {
    return { kind: "always-up" };
  }
  if (sunrise === "none" || sunset === "none" || typeof sunrise !== "number" || typeof sunset !== "number") {
    return { kind: "always-down" };
  }
  return { kind: "normal", sunriseUtcHours: sunrise, sunsetUtcHours: sunset };
}

function localMinutes(at: Date): number {
  return at.getHours() * 60 + at.getMinutes();
}

function utcHoursToLocalMinutes(utcHours: number, at: Date): number {
  const instant = new Date(Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) + utcHours * 3_600_000);
  return instant.getHours() * 60 + instant.getMinutes();
}

export function isDarkAt(input: {
  scheme: ColorScheme;
  at: Date;
  coords: SunCoords | null;
  prefersDark: boolean;
}): boolean {
  if (input.scheme === "light") {
    return false;
  }
  if (input.scheme === "dark") {
    return true;
  }
  if (input.scheme === "system") {
    return input.prefersDark;
  }

  if (!input.coords) {
    const minutes = localMinutes(input.at);
    return minutes < SUN_FALLBACK_LIGHT_START_MINUTES || minutes >= SUN_FALLBACK_LIGHT_END_MINUTES;
  }

  const day = solarDay(input.at, input.coords);
  if (day.kind === "always-up") {
    return false;
  }
  if (day.kind === "always-down") {
    return true;
  }

  const minutes = localMinutes(input.at);
  const sunrise = utcHoursToLocalMinutes(day.sunriseUtcHours, input.at);
  const sunset = utcHoursToLocalMinutes(day.sunsetUtcHours, input.at);
  if (sunset < sunrise) {
    return minutes >= sunset && minutes < sunrise;
  }
  return minutes < sunrise || minutes >= sunset;
}

/** The next local instant sunset mode should recompute. */
export function nextSunsetChange(at: Date, coords: SunCoords | null): Date {
  const next = new Date(at);
  next.setSeconds(0, 0);
  if (!coords) {
    const minutes = localMinutes(at);
    if (minutes < SUN_FALLBACK_LIGHT_START_MINUTES) {
      next.setHours(SUN_FALLBACK_LIGHT_START_MINUTES / 60, 0, 0, 0);
      return next;
    }
    if (minutes < SUN_FALLBACK_LIGHT_END_MINUTES) {
      next.setHours(SUN_FALLBACK_LIGHT_END_MINUTES / 60, 0, 0, 0);
      return next;
    }
    next.setDate(next.getDate() + 1);
    next.setHours(SUN_FALLBACK_LIGHT_START_MINUTES / 60, 0, 0, 0);
    return next;
  }

  const day = solarDay(at, coords);
  if (day.kind !== "normal") {
    next.setDate(next.getDate() + 1);
    next.setHours(0, 1, 0, 0);
    return next;
  }

  const minutes = localMinutes(at);
  const marks = [
    utcHoursToLocalMinutes(day.sunriseUtcHours, at),
    utcHoursToLocalMinutes(day.sunsetUtcHours, at),
  ].sort((left, right) => left - right);
  const upcoming = marks.find((mark) => mark > minutes);
  if (upcoming != null) {
    next.setHours(Math.floor(upcoming / 60), upcoming % 60, 0, 0);
    return next;
  }
  next.setDate(next.getDate() + 1);
  next.setHours(0, 1, 0, 0);
  return next;
}

function browserStorage(): SchemeStorage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readColorScheme(storage: SchemeStorage | null = browserStorage()): ColorScheme {
  if (!storage) {
    return "system";
  }
  try {
    return parseColorScheme(storage.getItem(COLOR_SCHEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

export function writeColorScheme(scheme: ColorScheme, storage: SchemeStorage | null = browserStorage()): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(COLOR_SCHEME_STORAGE_KEY, scheme);
  } catch {
    // Private mode can reject the write. The choice still applies until reload.
  }
}

export function readSunCoords(storage: SchemeStorage | null = browserStorage()): SunCoords | null {
  if (!storage) {
    return null;
  }
  try {
    return parseSunCoords(storage.getItem(SUN_COORDS_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeSunCoords(coords: SunCoords | null, storage: SchemeStorage | null = browserStorage()): void {
  if (!storage) {
    return;
  }
  try {
    if (!coords) {
      storage.removeItem(SUN_COORDS_STORAGE_KEY);
      return;
    }
    storage.setItem(SUN_COORDS_STORAGE_KEY, JSON.stringify(coords));
  } catch {
    // Keep the in-memory choice when storage is blocked.
  }
}

export function applyColorScheme(input?: {
  at?: Date;
  prefersDark?: boolean;
  storage?: SchemeStorage | null;
}): boolean {
  const at = input?.at ?? new Date();
  const storage = input?.storage === undefined ? browserStorage() : input.storage;
  const prefersDark =
    input?.prefersDark ??
    (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const dark = isDarkAt({
    scheme: readColorScheme(storage),
    at,
    coords: readSunCoords(storage),
    prefersDark,
  });
  if (typeof document !== "undefined") {
    if (dark) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }
  return dark;
}

export type SunCoordsRequest = "saved" | "denied" | "unavailable";

/** Asks for location only while Sunset to sunrise is the saved choice. */
export function requestSunCoords(): Promise<SunCoordsRequest> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve("unavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        writeSunCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        applyColorScheme();
        resolve("saved");
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          writeSunCoords(null);
          applyColorScheme();
          resolve("denied");
          return;
        }
        resolve("unavailable");
      },
      { maximumAge: 60 * 60 * 1000, timeout: 10_000 },
    );
  });
}

/** Keeps the document theme in step with the system, the clock, and other tabs. */
export function watchColorScheme(): () => void {
  let timer = 0;

  const apply = () => {
    applyColorScheme();
    window.clearTimeout(timer);
    if (readColorScheme() !== "sunset") {
      return;
    }
    const at = new Date();
    const next = nextSunsetChange(at, readSunCoords());
    const delay = Math.max(next.getTime() - at.getTime(), 1_000);
    timer = window.setTimeout(apply, delay);
  };

  const onMedia = () => {
    if (readColorScheme() === "system") {
      apply();
    }
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === COLOR_SCHEME_STORAGE_KEY || event.key === SUN_COORDS_STORAGE_KEY) {
      apply();
    }
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") {
      apply();
    }
  };

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onMedia);
  window.addEventListener("storage", onStorage);
  document.addEventListener("visibilitychange", onVisible);
  apply();

  if (readColorScheme() === "sunset" && navigator.permissions?.query) {
    void navigator.permissions.query({ name: "geolocation" }).then((status) => {
      if (status.state === "granted" && readColorScheme() === "sunset") {
        void requestSunCoords();
      }
    });
  }

  return () => {
    window.clearTimeout(timer);
    media.removeEventListener("change", onMedia);
    window.removeEventListener("storage", onStorage);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
