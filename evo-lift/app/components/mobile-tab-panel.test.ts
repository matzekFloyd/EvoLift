import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { mobileTabPanelClassName } from "./mobile-tab-panel";

describe("mobile tab panel", () => {
  it("shows the active section and hides the others below md", () => {
    assert.equal(mobileTabPanelClassName(true), "");
    assert.equal(mobileTabPanelClassName(false), "max-md:hidden");
  });

  it("keeps extra layout classes on both states", () => {
    assert.equal(mobileTabPanelClassName(true, "space-y-3"), "space-y-3");
    assert.equal(mobileTabPanelClassName(false, "space-y-3"), "max-md:hidden space-y-3");
  });
});
