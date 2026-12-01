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

export const CHART_PRIMARY = STEEL_BLUE[600];
export const CHART_PRIMARY_EMPHASIS = STEEL_BLUE[700];
export const CHART_PRIMARY_MUTED = STEEL_BLUE[300];
export const CHART_PRIMARY_STROKE = STEEL_BLUE[800];
