import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "vitest";
import {
  cardPaddingClassName,
  pageInsetXClassName,
  pageInsetYClassName,
  pageStackClassName,
  pageTitleClassName,
} from "./page-density";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

function readRepo(...parts: string[]): string {
  return readFileSync(path.join(repoRoot, ...parts), "utf8").replace(/\r\n/g, "\n");
}

describe("mobile page density", () => {
  it("keeps desktop title size, page inset, section gap, and card padding", () => {
    assert.match(pageTitleClassName, /text-xl/);
    assert.match(pageTitleClassName, /sm:text-2xl/);
    assert.match(pageInsetXClassName, /px-3/);
    assert.match(pageInsetXClassName, /sm:px-6/);
    assert.match(pageInsetYClassName, /pt-4/);
    assert.match(pageInsetYClassName, /sm:pt-8/);
    assert.match(pageInsetYClassName, /sm:pb-16/);
    assert.match(pageStackClassName, /gap-3/);
    assert.match(pageStackClassName, /sm:gap-4/);
    assert.match(cardPaddingClassName, /p-3/);
    assert.match(cardPaddingClassName, /sm:p-5/);
  });

  it("tightens panel padding only below the sm breakpoint", () => {
    const css = readRepo("evo-lift", "app", "globals.css");
    assert.match(css, /@media \(width < 40rem\)[\s\S]*\.panel \{[\s\S]*padding: 0\.75rem;/);
  });

  it("puts long list intros in the phone info button and keeps the paragraph on wider screens", () => {
    const plans = readRepo("evo-lift", "app", "(shell)", "app", "plans", "page.tsx");
    const templates = readRepo("evo-lift", "app", "(shell)", "app", "templates", "page.tsx");
    const goals = readRepo("evo-lift", "app", "(shell)", "app", "goals", "page.tsx");
    for (const page of [plans, templates, goals]) {
      assert.match(page, /<InfoPopover[\s\S]*stretch/);
      assert.match(page, /sm:hidden/);
      assert.match(page, /hidden text-sm leading-snug text-zinc-600 sm:block/);
      assert.equal(page.includes("Show more"), false);
    }
    assert.match(plans, /PLAN_LIST_SUMMARY/);
    assert.match(plans, /PLAN_LIST_INTRO/);
    assert.match(templates, /TEMPLATE_LIST_SUMMARY/);
    assert.match(goals, /Set a strength goal for one exercise\./);
  });
});
