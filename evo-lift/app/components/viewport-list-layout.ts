import { cardPaddingClassName } from "@/app/components/page-density";

/**
 * Exercises, Plans, and Templates fill the viewport under the header.
 * The list is the only scroller. A short window can still scroll the page
 * so the footer and controls stay reachable.
 */

/** Document flag set while a viewport-fitted list page is mounted. */
export const VIEWPORT_FIT_ATTR = "data-viewport-fit";
export const VIEWPORT_FIT_VALUE = "list";

/** Page column under the header. Fills leftover height and scrolls only when the chrome does not fit. */
export const viewportFitFrameClassName =
  "min-h-0 flex-1 overflow-y-auto overscroll-y-contain pt-4 pb-3 sm:pt-8 sm:pb-5";

/** Panel that keeps the intro and filters fixed and gives the rest to the list. */
export const viewportListPanelClassName = `panel flex min-h-0 flex-1 flex-col ${cardPaddingClassName}`;

/**
 * List scroller. `min-h-32` keeps a usable list on a short window (landscape phone
 * or the keyboard) and lets the page scroll instead of clipping the footer.
 * Taller windows grow this region so it is the only scroller.
 */
export const viewportListScrollClassName =
  "min-h-32 min-w-0 flex-1 overflow-y-auto overscroll-y-contain";
