import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "vitest";
import { STEEL_BLUE, STEEL_BLUE_DARK, STEEL_BLUE_HUE } from "./steel-blue";

const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");

function channel(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

function linear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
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

/** Approximate OKLCH hue from sRGB, enough to keep the steel blue on hue 255. */
function okHue(hex: string): number {
  const [red, green, blue] = channel(hex).map((value) => {
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const hue = (Math.atan2(b, a) * 180) / Math.PI;
  return hue < 0 ? hue + 360 : hue;
}

describe("steel blue highlights", () => {
  it("keeps hue about 255 and makes the filled step darker than the old sky", () => {
    assert.equal(STEEL_BLUE_HUE, 255);
    assert.ok(Math.abs(okHue(STEEL_BLUE[700]) - STEEL_BLUE_HUE) < 8);
    assert.ok(Math.abs(okHue(STEEL_BLUE_DARK.accent) - STEEL_BLUE_HUE) < 8);
    assert.ok(luminance(STEEL_BLUE[700]) < luminance("#0369a1"));
    assert.ok(luminance(STEEL_BLUE[600]) < luminance("#0284c7"));
  });

  it("keeps text contrast in light and on a dark surface", () => {
    assert.ok(contrast("#ffffff", STEEL_BLUE[700]) >= 4.5);
    assert.ok(contrast(STEEL_BLUE[950], "#ffffff") >= 4.5);
    assert.ok(contrast(STEEL_BLUE[700], "#ffffff") >= 3);
    assert.ok(contrast(STEEL_BLUE_DARK.accentFg, STEEL_BLUE_DARK.accent) >= 4.5);
    assert.ok(contrast(STEEL_BLUE_DARK.accent, STEEL_BLUE_DARK.surface) >= 3);
    assert.ok(luminance(STEEL_BLUE_DARK.accent) > luminance(STEEL_BLUE[700]));
  });

  it("points the sky scale and the dark surface at those values", () => {
    const css = readFileSync(join(appDir, "app", "globals.css"), "utf8");
    for (const hex of Object.values(STEEL_BLUE)) {
      assert.match(css, new RegExp(hex, "i"));
    }
    assert.match(css, new RegExp(`--sky-700:\\s*${STEEL_BLUE[700]}`));
    assert.match(css, /--color-sky-700:\s*var\(--sky-700\)/);
    assert.match(css, new RegExp(`--accent:\\s*${STEEL_BLUE[600]}`));
    const dark = css.match(/\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/);
    assert.ok(dark);
    assert.match(dark[1], new RegExp(STEEL_BLUE_DARK.accent));
    assert.match(dark[1], new RegExp(STEEL_BLUE_DARK.surface));
    assert.doesNotMatch(css, /#0284c7|#0369a1|#7dd3fc/);
  });
});
