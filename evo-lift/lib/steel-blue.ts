/**
 * Highlight color for marks that used to be sky.
 * OKLCH hue 255, darker than the previous sky-600 and sky-700.
 * Tailwind utilities stay `sky-*`; `globals.css` points that scale here.
 */
export const STEEL_BLUE_HUE = 255;

export const STEEL_BLUE = {
  50: "#f0f6fd",
  100: "#e6effc",
  200: "#d1dff2",
  300: "#a0badb",
  400: "#6795cf",
  500: "#487cbd",
  600: "#2e64a6",
  700: "#1d4d87",
  800: "#183d6b",
  900: "#153358",
  950: "#0e2440",
} as const;

/** Same hue on a dark surface: a lighter steel, with dark text on the filled control. */
export const STEEL_BLUE_DARK = {
  surface: "#10171f",
  foreground: "#e1e9f2",
  accent: "#95baea",
  accentStrong: "#b1cdf2",
  accentFg: "#0d1b2d",
} as const;

/** Follow the sky scale, so a dark surface uses the lighter steel. */
export const CHART_PRIMARY = "var(--color-sky-600)";
export const CHART_PRIMARY_EMPHASIS = "var(--color-sky-700)";
/** Mid steel, so a muted series stays visible when sky-300 is a quiet border. */
export const CHART_PRIMARY_MUTED = "var(--color-sky-400)";
export const CHART_PRIMARY_STROKE = "var(--color-sky-800)";
export const CHART_GRID = "var(--color-zinc-200)";
export const CHART_TICK = "var(--color-zinc-600)";
export const CHART_HALO = "var(--color-white)";
export const CHART_VOLUME = "var(--color-emerald-600)";
export const CHART_VOLUME_EMPHASIS = "var(--color-emerald-700)";
export const CHART_VOLUME_MUTED = "var(--color-emerald-300)";
export const CHART_VOLUME_STROKE = "var(--color-emerald-800)";
export const CHART_ASSIST = "var(--color-teal-700)";
