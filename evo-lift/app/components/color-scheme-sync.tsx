"use client";

import { useLayoutEffect } from "react";
import { watchColorScheme } from "@/lib/color-scheme";

/** Applies the saved color scheme and follows system, day and night, and other tabs. */
export function ColorSchemeSync() {
  useLayoutEffect(() => watchColorScheme(), []);
  return null;
}
