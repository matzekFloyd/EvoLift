import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { describe, it } from "vitest";
import { colorSchemeBootScript } from "./color-scheme-boot";
import {
  COLOR_SCHEME_OPTIONS,
  COLOR_SCHEME_STORAGE_KEY,
  SUN_COORDS_STORAGE_KEY,
  SUN_FALLBACK_NOTE,
  isDarkAt,
  nextSunsetChange,
  parseColorScheme,
  parseSunCoords,
  solarDay,
  type SunCoords,
} from "./color-scheme";

const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");

function channel(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

function linear(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [red, green, blue] = channel(hex);
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

function contrast(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function memoryStorage(initial: Record<string, string> = {}) {
  const values = { ...initial };
  return {
    getItem(key: string) {
      return values[key] ?? null;
    },
    setItem(key: string, value: string) {
      values[key] = value;
    },
    removeItem(key: string) {
      delete values[key];
    },
  };
}

function bootTheme(storage: Record<string, string>, prefersDark: boolean, at: Date): string | null {
  const attributes = new Map<string, string>();
  const FixedDate = class extends Date {
    constructor(value?: number | string | Date) {
      super(value === undefined ? at.getTime() : value);
    }
  };
  runInNewContext(colorSchemeBootScript, {
    Date: FixedDate,
    Math,
    JSON,
    localStorage: memoryStorage(storage),
    window: { matchMedia: () => ({ matches: prefersDark }) },
    document: {
      documentElement: {
        setAttribute(name: string, value: string) {
          attributes.set(name, value);
        },
        removeAttribute(name: string) {
          attributes.delete(name);
        },
      },
    },
  });
  return attributes.get("data-theme") ?? null;
}

function localSolarCoords(): SunCoords {
  const offsetHours = -new Date().getTimezoneOffset() / 60;
  return { latitude: 0, longitude: Math.max(-180, Math.min(180, offsetHours * 15)) };
}

describe("color scheme choice", () => {
  it("offers System, Light, Dark, and Sunset to sunrise", () => {
    assert.deepEqual(
      COLOR_SCHEME_OPTIONS.map((option) => option.label),
      ["System", "Light", "Dark", "Sunset to sunrise"],
    );
  });

  it("keeps an unknown saved value on System", () => {
    assert.equal(parseColorScheme(null), "system");
    assert.equal(parseColorScheme("sepia"), "system");
    assert.equal(parseColorScheme("dark"), "dark");
  });

  it("rejects a location that is not a coordinate pair", () => {
    assert.equal(parseSunCoords(null), null);
    assert.equal(parseSunCoords("{"), null);
    assert.equal(parseSunCoords(JSON.stringify({ latitude: 91, longitude: 0 })), null);
    assert.deepEqual(parseSunCoords(JSON.stringify({ latitude: 59.9, longitude: 10.7 })), {
      latitude: 59.9,
      longitude: 10.7,
    });
  });
});

describe("sunset to sunrise", () => {
  const noon = new Date(2024, 5, 21, 12, 0, 0);
  const night = new Date(2024, 5, 21, 1, 0, 0);

  it("uses 7:00 and 19:00 when location is missing", () => {
    assert.equal(SUN_FALLBACK_NOTE.includes("7:00"), true);
    assert.equal(SUN_FALLBACK_NOTE.includes("19:00"), true);
    assert.equal(
      isDarkAt({ scheme: "sunset", at: new Date(2024, 5, 21, 8, 0), coords: null, prefersDark: true }),
      false,
    );
    assert.equal(
      isDarkAt({ scheme: "sunset", at: new Date(2024, 5, 21, 6, 59), coords: null, prefersDark: false }),
      true,
    );
    assert.equal(
      isDarkAt({ scheme: "sunset", at: new Date(2024, 5, 21, 19, 0), coords: null, prefersDark: false }),
      true,
    );
  });

  it("is light at local noon and dark at local midnight near the equator", () => {
    const coords = localSolarCoords();
    assert.equal(isDarkAt({ scheme: "sunset", at: noon, coords, prefersDark: true }), false);
    assert.equal(isDarkAt({ scheme: "sunset", at: night, coords, prefersDark: false }), true);
  });

  it("stays light through a polar day and dark through a polar night", () => {
    const summer = { latitude: 89, longitude: 0 };
    const winter = { latitude: -89, longitude: 0 };
    assert.equal(solarDay(noon, summer).kind, "always-up");
    assert.equal(solarDay(noon, winter).kind, "always-down");
    assert.equal(isDarkAt({ scheme: "sunset", at: night, coords: summer, prefersDark: false }), false);
    assert.equal(isDarkAt({ scheme: "sunset", at: noon, coords: winter, prefersDark: false }), true);
  });

  it("schedules the next fallback boundary after the current minute", () => {
    const morning = new Date(2024, 5, 21, 6, 30, 0);
    const next = nextSunsetChange(morning, null);
    assert.equal(next.getHours(), 7);
    assert.equal(next.getMinutes(), 0);
    assert.ok(next.getTime() > morning.getTime());
  });
});

describe("color scheme boot script", () => {
  const at = new Date(2024, 5, 21, 12, 0, 0);
  const coords = localSolarCoords();

  it("matches the saved choice before paint", () => {
    const cases: Array<{ storage: Record<string, string>; prefersDark: boolean; dark: boolean }> = [
      { storage: {}, prefersDark: false, dark: false },
      { storage: {}, prefersDark: true, dark: true },
      { storage: { [COLOR_SCHEME_STORAGE_KEY]: "light" }, prefersDark: true, dark: false },
      { storage: { [COLOR_SCHEME_STORAGE_KEY]: "dark" }, prefersDark: false, dark: true },
      { storage: { [COLOR_SCHEME_STORAGE_KEY]: "sunset" }, prefersDark: true, dark: false },
      {
        storage: {
          [COLOR_SCHEME_STORAGE_KEY]: "sunset",
          [SUN_COORDS_STORAGE_KEY]: JSON.stringify(coords),
        },
        prefersDark: true,
        dark: isDarkAt({ scheme: "sunset", at, coords, prefersDark: true }),
      },
    ];

    for (const sample of cases) {
      const theme = bootTheme(sample.storage, sample.prefersDark, at);
      assert.equal(theme, sample.dark ? "dark" : null);
    }
  });
});

describe("dark surfaces", () => {
  const css = readFileSync(join(appDir, "app", "globals.css"), "utf8");
  const dark = css.match(/\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/);

  function token(name: string): string {
    assert.ok(dark);
    const match = dark[1].match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
    assert.ok(match, name);
    return match[1];
  }

  it("keeps text at 4.5:1 and borders at 3:1", () => {
    const page = token("--background");
    const card = token("--color-white");
    const text = token("--color-zinc-900");
    const muted = token("--color-zinc-600");
    const border = token("--color-zinc-300");
    const accent = token("--accent");
    assert.ok(contrast(text, page) >= 4.5);
    assert.ok(contrast(text, card) >= 4.5);
    assert.ok(contrast(muted, page) >= 4.5);
    assert.ok(contrast(muted, card) >= 4.5);
    assert.ok(contrast(card, accent) >= 4.5);
    assert.ok(contrast(border, card) >= 3);
    assert.ok(contrast(accent, page) >= 3);
    assert.ok(contrast(token("--color-emerald-800"), token("--color-emerald-50")) >= 4.5);
    assert.ok(contrast(token("--color-amber-800"), token("--color-amber-50")) >= 4.5);
    assert.ok(contrast(token("--color-red-700"), token("--color-red-50")) >= 4.5);
    assert.ok(contrast(token("--color-emerald-800"), page) >= 4.5);
    assert.ok(contrast(token("--color-amber-900"), page) >= 4.5);
    assert.ok(contrast(token("--color-red-600"), page) >= 4.5);
    assert.ok(contrast(token("--color-emerald-200"), token("--color-emerald-50")) >= 3);
    assert.ok(contrast(token("--color-amber-200"), token("--color-amber-50")) >= 3);
    assert.ok(contrast(token("--color-red-300"), token("--color-red-50")) >= 3);
  });

  it("keeps surfaces dark, stripes quiet, and control borders at 3:1", () => {
    const page = token("--background");
    const inset = token("--color-zinc-50");
    const card = token("--color-white");
    const row = token("--color-zinc-100");
    const hairline = token("--color-zinc-200");
    const controlEdge = token("--color-zinc-300");
    const surfaces = [page, inset, card, row];
    const textTokens = [
      "--color-zinc-500",
      "--color-zinc-600",
      "--color-zinc-700",
      "--color-zinc-800",
      "--color-zinc-900",
      "--color-zinc-950",
    ];

    assert.ok(luminance(page) <= luminance(inset));
    assert.ok(luminance(inset) <= luminance(card));
    assert.ok(luminance(card) < luminance(row));
    assert.ok(luminance(row) < 0.06);
    assert.ok(contrast(card, inset) < 1.4);
    assert.ok(contrast(row, card) >= 1.15);
    assert.ok(contrast(row, card) < 1.6);
    assert.ok(contrast(hairline, card) < contrast(controlEdge, card));
    assert.ok(contrast(hairline, inset) >= 1.6);
    assert.ok(contrast(controlEdge, card) >= 3);
    assert.ok(contrast(controlEdge, inset) >= 3);
    assert.ok(contrast(token("--accent"), card) >= 3);
    assert.ok(contrast(token("--accent-strong"), card) >= 3);
    assert.ok(contrast(token("--color-red-50"), card) < 1.25);
    for (const name of textTokens) {
      for (const surface of surfaces) {
        assert.ok(contrast(token(name), surface) >= 4.5, `${name} on ${surface}`);
      }
    }

    const neutral = channel(card);
    const tint = channel(token("--color-sky-50"));
    assert.ok(tint[2] - tint[0] > neutral[2] - neutral[0] + 0.08);
    assert.ok(contrast(token("--color-sky-50"), page) < 1.8);
    assert.ok(luminance(token("--color-sky-100")) > luminance(token("--color-sky-50")));
    assert.ok(luminance(token("--color-sky-700")) > luminance(token("--color-sky-600")));
    assert.ok(contrast(token("--color-sky-900"), token("--color-sky-100")) >= 4.5);
    assert.ok(contrast(token("--color-sky-800"), token("--color-sky-50")) >= 4.5);
    assert.ok(contrast(token("--color-sky-300"), token("--color-sky-50")) >= 2);
    assert.ok(contrast(token("--color-sky-300"), card) >= 3);
    assert.ok(contrast(token("--color-zinc-500"), token("--color-sky-100")) >= 4.5);

    const panel = css.match(/\[data-theme="dark"\] \.panel\s*\{([^}]+)\}/);
    assert.ok(panel);
    assert.match(panel[1], /border-color:\s*var\(--color-zinc-200\)/);
    assert.doesNotMatch(panel[1], /background-color/);
  });

  it("keeps success, warning, and danger off the steel highlight", () => {
    const accent = channel(token("--accent"));
    const success = channel(token("--color-emerald-700"));
    const warning = channel(token("--color-amber-700"));
    const danger = channel(token("--color-red-700"));
    assert.ok(accent[2] > accent[0]);
    assert.ok(success[1] > success[0] && success[1] > success[2]);
    assert.ok(warning[0] > warning[2] && warning[1] > warning[2]);
    assert.ok(danger[0] > danger[1] && danger[0] > danger[2]);
  });
});
