import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { profileActiveMobileTab, profileMobileTabOptions } from "./profile-mobile-layout";

describe("profile mobile layout", () => {
  it("offers history only when the evolution chart is available", () => {
    assert.deepEqual(
      profileMobileTabOptions(true).map((tab) => tab.label),
      ["Summary", "History", "Records"],
    );
    assert.deepEqual(
      profileMobileTabOptions(false).map((tab) => tab.value),
      ["summary", "records"],
    );
  });

  it("keeps the selected tab and leaves history when that section is gone", () => {
    const withHistory = profileMobileTabOptions(true);
    assert.equal(profileActiveMobileTab("records", withHistory), "records");
    assert.equal(profileActiveMobileTab("history", profileMobileTabOptions(false)), "summary");
  });
});
