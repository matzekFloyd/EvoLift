export type ProfileMobileTab = "summary" | "history" | "records";

export function profileMobileTabOptions(showHistory: boolean): { value: ProfileMobileTab; label: string }[] {
  const tabs: { value: ProfileMobileTab; label: string }[] = [{ value: "summary", label: "Summary" }];
  if (showHistory) {
    tabs.push({ value: "history", label: "History" });
  }
  tabs.push({ value: "records", label: "Records" });
  return tabs;
}

/** Fall back when history disappears while that tab is selected. */
export function profileActiveMobileTab(
  selected: ProfileMobileTab,
  options: readonly { value: ProfileMobileTab }[],
): ProfileMobileTab {
  if (options.some((option) => option.value === selected)) {
    return selected;
  }
  return options[0]?.value ?? "summary";
}
