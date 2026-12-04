import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "vitest";
import {
  viewportFitFrameClassName,
  viewportListPanelClassName,
  viewportListScrollClassName,
} from "./viewport-list-layout";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../");

function readRepo(...parts: string[]): string {
  return readFileSync(path.join(repoRoot, ...parts), "utf8").replace(/\r\n/g, "\n");
}

const listPages = [
  ["evo-lift", "app", "(shell)", "app", "exercises", "page.tsx"],
  ["evo-lift", "app", "(shell)", "app", "plans", "page.tsx"],
  ["evo-lift", "app", "(shell)", "app", "templates", "page.tsx"],
] as const;

describe("viewport list layout", () => {
  it("fills leftover height and scrolls the list, with a floor so a short window can still move", () => {
    assert.match(viewportFitFrameClassName, /min-h-0/);
    assert.match(viewportFitFrameClassName, /flex-1/);
    assert.match(viewportFitFrameClassName, /overflow-y-auto/);
    assert.match(viewportListPanelClassName, /min-h-0/);
    assert.match(viewportListPanelClassName, /flex-1/);
    assert.match(viewportListScrollClassName, /min-h-32/);
    assert.match(viewportListScrollClassName, /flex-1/);
    assert.match(viewportListScrollClassName, /overflow-y-auto/);
    assert.equal(viewportListScrollClassName.includes("75vh"), false);
    assert.equal(viewportListScrollClassName.includes("42rem"), false);
  });

  it("locks the document to the dynamic viewport and the visible height above the keyboard", () => {
    const css = readRepo("evo-lift", "app", "globals.css");
    assert.match(css, /html\[data-viewport-fit="list"\]/);
    assert.match(css, /height:\s*100dvh/);
    assert.match(css, /--visual-viewport-height/);
    assert.match(css, /overflow:\s*hidden/);
  });

  it("scrolls Profile personal records inside the viewport", () => {
    const page = readRepo("evo-lift", "app", "(shell)", "app", "profile", "page.tsx");
    const list = readRepo("evo-lift", "app", "profile", "profile-records-list.tsx");
    assert.match(page, /viewportFit/);
    assert.match(page, /viewportListPanelClassName/);
    assert.match(list, /viewportListScrollClassName/);
  });

  it("fits Exercises, Plans, and Templates, and scrolls each list inside the table", () => {
    const table = readRepo("evo-lift", "app", "components", "named-list-table.tsx");
    assert.match(table, /viewportListScrollClassName/);
    assert.equal(table.includes("75vh"), false);
    for (const parts of listPages) {
      const page = readRepo(...parts);
      assert.match(page, /viewportFit/);
      assert.match(page, /viewportListPanelClassName/);
      assert.match(page, /contained/);
    }
  });
});
