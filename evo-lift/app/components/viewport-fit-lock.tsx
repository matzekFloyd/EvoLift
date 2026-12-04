"use client";

import { useLayoutEffect } from "react";
import { VIEWPORT_FIT_VALUE } from "@/app/components/viewport-list-layout";

/** Pins the document to the dynamic viewport for the current list page. */
export function ViewportFitLock() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.viewportFit = VIEWPORT_FIT_VALUE;
    return () => {
      delete root.dataset.viewportFit;
    };
  }, []);

  return null;
}
