/**
 * Hide a section below the `md` breakpoint unless it is the active mobile tab.
 * From `md` up, every section stays in the page. The class only sets `display`
 * when hiding, so a panel that uses `flex` or `grid` keeps that display when shown.
 */
export function mobileTabPanelClassName(isActive: boolean, extra?: string): string {
  return [isActive ? "" : "max-md:hidden", extra].filter(Boolean).join(" ");
}
