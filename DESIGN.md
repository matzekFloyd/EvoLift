# DESIGN.md - EvoLift

Committed visual system for the next EvoLift UI. The shipping app still follows `evo-lift/BRAND_GUIDELINES.md` until a screen is migrated. `docs/DESIGN.md` is the 2026-10-26 audit of the public home page. This file wins on visual decisions for any screen built after 2026-12-01.

## Context (from discovery)

- Artifact type: mobile-first SaaS application (session logging). Insights is a secondary analytical region. The public home is a later region.
- Positioning: utilitarian
- Audience: a lifter logging between sets on a phone | Primary action: log the next set
- Adjectives: focused, calm, practical, quiet
- Visual word translations: focused -> one filled action, everything else recedes; calm -> low-chroma cool surfaces, almost no motion; practical -> compact rows, tabular figures, visible edges; quiet -> color only for the next set, focus, and real status
- Aesthetic essence (3 words): quiet, exact, spare
- Single-minded proposition: the next set is the only thing asking for attention
- Archetype: Everyman
- References: admire a paper lab notebook (ruled rows, one pen line under the line being written); avoid generic gym-app card grids and the indigo SaaS default
- Mode: light and dark, each designed | Density: balanced, tighter on the log
- Constraints: Next.js 16, Tailwind v4, WCAG 2.2 AA. IBM Plex may stay. The sky gradient header does not. Do not mix this system with zinc/sky screens on the same view.

## Aesthetic

- Direction: Ruled log. A bespoke sheet, taken from a lab notebook's ruled table and fitted to a calm logger.
- Defining trait: a session is one sheet of rows. Grouping comes from proximity and hairlines. Cards are not the structure.
- Signature move: the pen rule. The set being written has a 2px horizontal rule in the accent, full width of the sheet, on its baseline. Every other row has a 1px rule in `--color-rule`. The rule is horizontal on a flat row (radius 0). It is not a thick accent border on the side of a rounded card.

## Typography

- Display: IBM Plex Serif | source: Google Fonts | license: OFL. Page titles only (h1, display). Roman, weight 500. No italic.
- Body: IBM Plex Sans | source: Google Fonts | license: OFL. All logging UI, labels, buttons, and user-named text.
- Mono: IBM Plex Mono | source: Google Fonts | license: OFL. Secrets and codes on Settings only. Loaded (kg), Target weight (kg), and reps stay in Plex Sans with `font-variant-numeric: tabular-nums` so a row does not change font mid-line.
- Scale: ratio 1.2 (minor third), base 16px. The tight ratio is a choice for a dense log.

| step | size | line-height | use |
| --- | --- | --- | --- |
| display | 33px | 1.2 | rare offer line, public home later |
| h1 | 28px | 1.25 | page title, Plex Serif |
| h2 | 23px | 1.3 | section |
| h3 | 19px | 1.35 | exercise name |
| body | 16px | 1.5 | set labels, inputs, primary button |
| small | 13px | 1.45 | meta, units. Floor is 13px. |

- Weights: 400, 500, 600. User-named text stays 500 and Plex Sans. Weight does not change on hover or selected. Measure: 65ch for prose. Tracking: 0 on body, no tighter than -0.02em on display.

## Color

- Strategy: a cool gray sheet and one deep blue-green pen ink (OKLCH hue 200, chroma about 0.065). Hue 200 sits outside the indigo/violet band (250 to 320) and outside bright sky. Calm comes from low chroma, not from a second brand hue.
- Distribution: 60 cool sheet and desk / 30 ink text and hairlines / 10 pen accent on the active rule, the one filled button, and the focus ring.
- Palette (role -> OKLCH | hex). Hex is the sRGB fallback of the light value unless noted.

Light:

- bg (desk): oklch(0.94 0.012 205) | #e2eeef
- surface (sheet): oklch(0.985 0.006 200) | #f6fbfc
- fg: oklch(0.27 0.028 215) | #152a2f
- muted: oklch(0.46 0.03 215) | #455d63
- rule (row hairline, not a control edge): oklch(0.82 0.016 205) | #b9c7c9
- border (input and control edge, 3:1 on surface): oklch(0.64 0.025 210) | #7b9195
- accent: oklch(0.40 0.065 200) | #095255
- accent-fg: oklch(0.975 0.008 200) | #f1f8f9
- success: oklch(0.46 0.10 155) | #1b683e
- warning: oklch(0.52 0.11 70) | #915c08
- error: oklch(0.50 0.15 25) | #a83634

Dark (sibling palette, not an inversion):

- bg: oklch(0.18 0.016 215) | #091316
- surface: oklch(0.23 0.018 215) | #131f22
- overlay (dialog, menu): oklch(0.28 0.018 215) | #1f2b2e
- fg: oklch(0.92 0.012 200) | #dce7e8
- muted: oklch(0.74 0.02 205) | #9dafb1
- rule: oklch(0.36 0.02 210) | #314043
- border: oklch(0.52 0.025 205) | #596d70
- accent: oklch(0.78 0.055 195) | #8ec3c2
- accent-fg: oklch(0.22 0.03 215) | #071e23
- success: oklch(0.74 0.08 155) | #82ba95
- warning: oklch(0.80 0.09 80) | #dcb87a
- error: oklch(0.72 0.12 25) | #e6857e

Checked pairs, all text at or above 4.5:1: fg on surface 14.3 light / 13.4 dark; muted on surface 6.7 / 7.4; accent-fg on accent 8.3 / 8.8; success, warning, and error text on surface all at or above 5.3. Control border on surface is 3.2 light / 3.1 dark. The row rule is quieter on purpose and is not the boundary of a control.

Charts, light. Dark series raise L, lower C, and keep H.

| Role | Use | Light |
| --- | --- | --- |
| Series | default line, Total, counts, estimated 1RM | oklch(0.45 0.07 200) \| #156165 |
| Series emphasis | selected period | oklch(0.38 0.07 200) \| #004d51 |
| Series muted | unselected | oklch(0.72 0.04 200) \| #88adae |
| Companion | second load metric | oklch(0.40 0.05 230) \| #294d5e |
| Volume | tonnage | oklch(0.46 0.10 155) \| #1b683e |
| Volume emphasis | selected volume | oklch(0.38 0.10 155) \| #005129 |
| Volume muted | unselected volume | oklch(0.74 0.06 155) \| #8db79a |

Grid lines use `--color-rule`. Axis labels use `--color-muted`. Companion hue 230 stays out of the brand pen and out of the indigo band.

## Spacing, radius, shadow

- Spacing base: 4px. Scale: 4, 8, 12, 16, 24, 32, 48, 64.
- Rhythm: 8px inside a set row. 0 between sets (the rule is the separator). 24px between exercises. 48px between page sections. A heading has more space above it than below it.
- Radius: 0 on the sheet and on rows. 2px on controls. No pill shapes. No radius above 2px.
- Shadow approach: defined edge only. Panels, dialogs, and sticky bars use a 1px border. No drop shadow, including on dark. Dark elevation is a lightness step: bg, then surface, then overlay.

## Layout and composition

- Grid: one column sheet. Set tables are two zones: labels left, figures right. Gutters: 16px sheet inset.
- Signature layout move: below 64rem the sheet is the viewport. At 64rem and wider the desk (`--color-bg`) shows around a sheet capped at 64rem. The log is rows on that sheet, not a card grid and not a centered marketing stack.
- Density: balanced. The log is the dense region. Settings and the public home may use the 48px section gap.
- Scanning: F pattern. Figures stay in one right-hand column with tabular numerals.
- Responsive: mobile-first. Breakpoint 64rem matches the current page width. Primary log action sits in the thumb zone, at the bottom of the sheet.

## Components and states

Button rank is importance. One filled accent button per view. Secondary is a 1px `--color-border` outline with fg text. Tertiary is fg text. Delete stays tertiary until the confirm dialog, where the confirm button uses the error fill. Weight stays 500 in every state.

| State | Primary | Secondary | Tertiary |
| --- | --- | --- | --- |
| default | accent fill, accent-fg text, radius 2px, min-height 44px | 1px border, fg text, radius 2px, min-height 44px | fg text, at least 14px |
| hover | accent L minus 0.04 | desk bg behind the outline | underline |
| active | scale 0.98 | scale 0.98 | underline |
| focus | 2px accent ring, 2px offset, via box-shadow | same ring | same ring |
| disabled | opacity 0.45, no pointer | same | same |
| loading | label becomes the status text, button disabled | same | n/a |

Focus ring: `box-shadow: 0 0 0 2px var(--color-surface), 0 0 0 4px var(--color-accent)`. Accent against surface is above 8:1, so the ring clears 3:1 against the unfocused control.

Inputs: visible label above the field, tied with `for`/`id`. Text is 16px. Padding 8px 12px. 1px `--color-border`, radius 2px. Units sit inside the field. Validate on blur or submit. Error keeps the typed value, sets the border to `--color-error`, and puts the corrective sentence under the field in error text plus an icon. Focus moves the border to accent and adds the ring.

Tables: text left, numbers right, headers aligned with their column. Row separator is `--color-rule` only. Touch rows are at least 44px. The active set uses the pen rule instead of a filled row.

Navigation: top bar, flat surface, 1px rule under it. No gradient. Current destination is accent text and an accent underline. The compact menu is a sheet; the current item gets the pen rule and accent text, not a filled tile. Escape closes the sheet and returns focus to the menu button.

Overlays: dialogs and the nav sheet use `--color-overlay` in dark and `--color-surface` in light, with a 1px border. Focus moves inside and returns to the opener. Popovers scale from the trigger (transform-origin), from about 0.96, never from 0.

Empty: the ruled sheet stays, with one sentence and one action. Loading: rules stay, values read as text ("Loading"), no pulsing block. Error: section-local notice, icon plus the corrective sentence, using success, warning, or error text. Session lifecycle (planned, in progress, completed) stays ink and rules. Outcome feedback uses the status colors.

## Motion

- Duration: instant 100ms, fast 150ms, normal 200ms, slow 300ms, sheet 500ms.
- Easing: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` for enter. `--ease-sheet: cubic-bezier(0.32, 0.72, 0, 1)` for the nav sheet. `--ease-exit: cubic-bezier(0.4, 0, 1, 1)` for leave.
- What animates: transform and opacity on the nav sheet and on popovers only. Logging a set does not animate. The pen rule does not animate. Theme switch does not fade colors.
- Reduced motion: those overlays fade in 150ms. No other motion.

## Iconography

- Set: Lucide, customized. Grid 24px. Stroke 1.75px. Round caps and joins so the stroke radius agrees with the 2px control radius. One style. Decorative icons are `aria-hidden`. An icon-only button has a visible accessible name.

## Imagery and illustration

- Mode: none. The product visual is the sheet and the figures.
- Rules: do not add photography, stock scenes, gradient blobs, or a drawn mascot. Empty states use the blank rules plus one sentence.
- Text-over-image: not used.

## Dark mode

- Base bg: L 0.18, tinted toward hue 215. Fg is off-white L 0.92. Pure black and pure white are not used.
- Elevation ramp: bg L 0.18, surface L 0.23, overlay L 0.28. No shadow.
- Accent: lighter and less saturated than the light pen (L 0.78, C 0.055, hue 195) with dark accent-fg. Borders and rules are lighter than the surface they sit on.

## Accessibility

- Contrast: AA text pairs listed in Color. Large text is not required for those pairs. Control borders and the focus ring meet 3:1. The row rule does not, and it does not mark a control by itself.
- Focus: visible 2px ring, not removed. Dialog focus is trapped and returned. Focus must not sit under the sticky log action (keep at least the ring clear).
- Keyboard: native buttons, links, and inputs. Escape closes dialogs and the nav sheet.
- Targets: 44px minimum on the log and on primary actions. 24px is the floor elsewhere.
- Color independence: status uses icon plus text. The active set uses the pen rule plus its place in the row, and the filled button still carries a verb. Charts ship with the numbers, not color alone.
- Reduced motion: yes.

## Tokens (source of truth)

```css
:root {
  --font-display: "IBM Plex Serif", Georgia, serif;
  --font-body: "IBM Plex Sans", sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, monospace;

  --text-small: 0.8125rem;
  --text-body: 1rem;
  --text-h3: 1.1875rem;
  --text-h2: 1.4375rem;
  --text-h1: 1.75rem;
  --text-display: 2.0625rem;

  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-6: 1.5rem;
  --space-8: 2rem;
  --space-12: 3rem;
  --space-16: 4rem;

  --radius-control: 2px;
  --radius-sheet: 0;

  --color-bg: oklch(0.94 0.012 205);
  --color-surface: oklch(0.985 0.006 200);
  --color-overlay: oklch(0.985 0.006 200);
  --color-fg: oklch(0.27 0.028 215);
  --color-muted: oklch(0.46 0.03 215);
  --color-rule: oklch(0.82 0.016 205);
  --color-border: oklch(0.64 0.025 210);
  --color-accent: oklch(0.40 0.065 200);
  --color-accent-fg: oklch(0.975 0.008 200);
  --color-success: oklch(0.46 0.10 155);
  --color-warning: oklch(0.52 0.11 70);
  --color-error: oklch(0.50 0.15 25);

  --border: 1px solid var(--color-border);
  --rule: 1px solid var(--color-rule);
  --pen: 2px solid var(--color-accent);

  --duration-instant: 100ms;
  --duration-fast: 150ms;
  --duration-normal: 200ms;
  --duration-slow: 300ms;
  --duration-sheet: 500ms;
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-sheet: cubic-bezier(0.32, 0.72, 0, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);

  --focus-ring: 0 0 0 2px var(--color-surface), 0 0 0 4px var(--color-accent);
}

[data-theme="dark"] {
  --color-bg: oklch(0.18 0.016 215);
  --color-surface: oklch(0.23 0.018 215);
  --color-overlay: oklch(0.28 0.018 215);
  --color-fg: oklch(0.92 0.012 200);
  --color-muted: oklch(0.74 0.02 205);
  --color-rule: oklch(0.36 0.02 210);
  --color-border: oklch(0.52 0.025 205);
  --color-accent: oklch(0.78 0.055 195);
  --color-accent-fg: oklch(0.22 0.03 215);
  --color-success: oklch(0.74 0.08 155);
  --color-warning: oklch(0.80 0.09 80);
  --color-error: oklch(0.72 0.12 25);
}
```

- Adapter: Tailwind v4 `@theme`, mapping these names to utilities when a screen is migrated. Until then, components keep the shipping zinc/sky classes.

## Cards and surfaces

- The sheet is the surface. Radius 0. Separation from the desk is the change in lightness, plus a 1px border at 64rem where the desk is visible.
- Rows are not cards. Nested cards are not used.
- Floating chrome (dialog, sticky bar, nav sheet) uses the same 1px edge and the overlay lightness step.

## System governance

- Constant: Plex Serif / Plex Sans / Plex Mono, pen hue near 200, 4px spacing, radius 0 and 2, hairline edge, the horizontal pen rule.
- Variable: section density, whether the desk shows (only at 64rem and up), accent as fill versus as the pen rule.
- Strongest first on the session log: the active row, the one filled action, and the figure column.

## Slop audit

- Date: 2026-12-01 | Result: spec pass. No screen has been built from this file, so layout defects and build correctness are not scored.
- Notes: Accent hue 200, chroma 0.065, not indigo and not bright sky. Sheet is cool gray, chosen, not a cream default. Display and body are Plex Serif and Plex Sans. Scale ratio 1.2 is stated for a dense log. Structure is a ruled sheet, not a card grid. Shadow is absent. Radius is 0 or 2. The pen rule is a horizontal baseline, after a left-edge accent was rejected because it matches the side-tab card tell. Motion is limited to low-frequency overlays. Lucide is pinned to one stroke and one radius. Dark mode uses its own lightness ramp. Text and control-border contrast were computed. Render audit remains open until a screen is migrated.

## Changelog

- 2026-12-01: First committed system. Ruled log, light and dark, pen rule, Plex pairing. Replaces the sky-gradient direction for new visual work. Shipping UI unchanged. Work is tracked in GitHub issues 643 through 647.
