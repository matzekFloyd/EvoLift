export function initialCollapsibleSectionOpen(input: {
  alwaysOpen?: boolean;
  defaultOpen?: boolean;
}): boolean {
  if (input.alwaysOpen) {
    return true;
  }
  return input.defaultOpen === true;
}

export function collapsibleSectionCanToggle(alwaysOpen: boolean): boolean {
  return !alwaysOpen;
}

/**
 * Closed sections leave their body unmounted. Insights charts sit in those
 * bodies, and Recharts reads layout as soon as a chart mounts.
 */
export function shouldRenderCollapsibleBody(isOpen: boolean): boolean {
  return isOpen;
}

/**
 * A phone tab already chooses the section, so the body stays visible below `md`
 * even when the desktop disclosure is closed. `md:hidden` hides that copy from
 * `md` up without fighting the `flex` display on the section itself.
 */
export function collapsibleUnfoldedBodyClassName(input: {
  open: boolean;
  unfoldBelowMd: boolean;
}): string | undefined {
  if (!input.unfoldBelowMd || input.open) {
    return undefined;
  }
  return "md:hidden";
}

export function shouldRenderUnfoldedBody(input: { open: boolean; unfoldBelowMd: boolean }): boolean {
  return input.open || input.unfoldBelowMd;
}
