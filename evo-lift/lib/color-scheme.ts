export const COLOR_SCHEME_STORAGE_KEY = "evolift-color-scheme";

/** Local time day starts and night starts. */
export const DAY_LIGHT_START_MINUTES = 7 * 60;
export const DAY_LIGHT_END_MINUTES = 19 * 60;

export const COLOR_SCHEMES = ["system", "light", "dark", "sunset"] as const;

export type ColorScheme = (typeof COLOR_SCHEMES)[number];

export const COLOR_SCHEME_OPTIONS: ReadonlyArray<{ id: ColorScheme; label: string }> = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "sunset", label: "Day and night" },
];

type SchemeStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function clockLabel(minutes: number): string {
  return `${Math.floor(minutes / 60)}:00`;
}

export const DAY_NIGHT_NOTE = `Light from ${clockLabel(DAY_LIGHT_START_MINUTES)} to ${clockLabel(DAY_LIGHT_END_MINUTES)} in your time zone. Dark the rest of the time.`;

export function parseColorScheme(value: string | null): ColorScheme {
  if (value === "light" || value === "dark" || value === "sunset" || value === "system") {
    return value;
  }
  return "system";
}

function localMinutes(at: Date): number {
  return at.getHours() * 60 + at.getMinutes();
}

export function isDarkAt(input: { scheme: ColorScheme; at: Date; prefersDark: boolean }): boolean {
  if (input.scheme === "light") {
    return false;
  }
  if (input.scheme === "dark") {
    return true;
  }
  if (input.scheme === "system") {
    return input.prefersDark;
  }

  const minutes = localMinutes(input.at);
  return minutes < DAY_LIGHT_START_MINUTES || minutes >= DAY_LIGHT_END_MINUTES;
}

/** The next local instant day and night should recompute. */
export function nextDayNightChange(at: Date): Date {
  const next = new Date(at);
  next.setSeconds(0, 0);
  const minutes = localMinutes(at);
  if (minutes < DAY_LIGHT_START_MINUTES) {
    next.setHours(DAY_LIGHT_START_MINUTES / 60, 0, 0, 0);
    return next;
  }
  if (minutes < DAY_LIGHT_END_MINUTES) {
    next.setHours(DAY_LIGHT_END_MINUTES / 60, 0, 0, 0);
    return next;
  }
  next.setDate(next.getDate() + 1);
  next.setHours(DAY_LIGHT_START_MINUTES / 60, 0, 0, 0);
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
    const next = nextDayNightChange(at);
    const delay = Math.max(next.getTime() - at.getTime(), 1_000);
    timer = window.setTimeout(apply, delay);
  };

  const onMedia = () => {
    if (readColorScheme() === "system") {
      apply();
    }
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === COLOR_SCHEME_STORAGE_KEY) {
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

  try {
    window.localStorage.removeItem("evolift-sun-coords");
  } catch {
    // Location is no longer used. A blocked store can keep the old value.
  }

  return () => {
    window.clearTimeout(timer);
    media.removeEventListener("change", onMedia);
    window.removeEventListener("storage", onStorage);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
