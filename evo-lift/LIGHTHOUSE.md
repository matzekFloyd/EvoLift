# Lighthouse checks

Catches load and runtime cost regressions on the surfaces lifters use most, and search-metadata regressions on public pages.

## Surfaces

| URL | Auth | Categories | Why |
| --- | --- | --- | --- |
| `/` | Logged out | SEO | Public marketing page |
| `/login` | Logged out | Performance, SEO | First paint for new and returning lifters |
| `/privacy` | Logged out | SEO | Privacy policy |
| `/terms` | Logged out | SEO | Terms of use |
| `/legal` | Logged out | SEO | Legal notice |
| `/glossary` | Logged out | SEO | Glossary |
| `/app` (Home) | Local demo user | Performance | Main shell after login |
| `/app/insights` | Local demo user | Performance | Heavier charts and insight panels |

Login uses the local demo account from `npm run seed:local` (`demo@example.com` / `demo1234`) unless `LHCI_EMAIL` / `LHCI_PASSWORD` are set.

Home and Insights stay performance-only. This suite does not score SEO on signed-in screens.

## Pass / fail thresholds

Desktop Lighthouse, one run in CI. Raise `LHCI_NUMBER_OF_RUNS` locally if you want median stability.

### Performance

| Surface | Minimum score |
| --- | --- |
| `/login` | **0.70** |
| Home `/app` | **0.55** |
| `/app/insights` | **0.50** |

### SEO

| Surface | Minimum score |
| --- | --- |
| `/`, `/login`, `/privacy`, `/terms`, `/legal`, `/glossary` | **0.90** |

Scores below the minimum fail the command and the GitHub Actions job. Tighten these after a few green CI baselines if the app is consistently higher.

Reports are written under `evo-lift/.lighthouseci/` (gitignored). Public performance reports go in `public/`. Public SEO reports go in `public-seo/`. Authenticated reports go in `app/`.

## Run locally

From the repository root, with local Supabase already running and env set in `evo-lift/.env.local`:

```bash
cd evo-lift
npm ci
npx puppeteer browsers install chrome
npm run seed:local
npm run build
npm run lighthouse
```

`npm ci` does not leave a Chrome binary that Lighthouse CI can launch. The `browsers install` command downloads the Chrome build Puppeteer expects.

`npm run lighthouse` starts `next start` on `http://127.0.0.1:3000`, runs public performance on `/login`, then public SEO on the five pages above, then the authenticated performance suite, then stops the server.

Optional env:

- `LHCI_BASE_URL` — default `http://127.0.0.1:3000`
- `LHCI_NUMBER_OF_RUNS` — default `1`
- `LHCI_EMAIL` / `LHCI_PASSWORD` — override the demo user

`LHCI_PUBLIC_SUITE=seo` selects the SEO pass inside `lighthouserc.public.cjs`. `npm run lighthouse` sets that for the second public run. Leave it unset to collect `/login` performance only.

## CI

The **Lighthouse** workflow (`.github/workflows/lighthouse.yml`) runs on Node 22 (22.12 or newer, which Puppeteer 25 requires), installs Chrome with `npx puppeteer browsers install chrome`, starts local Supabase, seeds the demo user, builds the app, and runs the same `npm run lighthouse` command on pushes to `master`.

The job fails when a score is below the thresholds above. HTML/JSON reports under `.lighthouseci/` are uploaded as the `lighthouse-reports` workflow artifact (including on failure) so you can inspect a run in the Actions UI.

After `npm run build`, the same job runs `npm run check:route-js`. That reads uncompressed First Load JS from `.next/diagnostics/route-bundle-stats.json` and fails when a route below exceeds the measured size plus 32 KiB, or when Recharts shows up outside Home, Insights, and an exercise page, or Swagger UI shows up outside `/app/docs`.

Chrome is launched with `--no-sandbox` so the job works on GitHub-hosted Ubuntu runners.

## Route JavaScript

Turbopack does not print the old Size / First Load JS columns. The bytes below are uncompressed First Load JS from `route-bundle-stats.json` (the same file the budget check reads).

Chrome UX Report has no field data for `https://evolift.at` or `https://www.evolift.at`. A signed-out load of `/app/insights` redirects to `/login` in the proxy (about 90 ms when warm). The login document then spends most of its time on the response, not on chart code. The heavy routes are static shells, so the cut stays on client bytes.

`next analyze` on the build before the split named the largest client modules:

| Route | Largest extra modules |
| --- | --- |
| `/app`, `/app/insights`, `/app/exercises/[slug]` | `recharts` (about 277 kB on Insights, shared as one ~314 kB chunk) plus `d3-scale`, `d3-shape`, and `decimal.js-light` |
| `/app/docs` | `swagger-ui-dist` (about 1.6 MB) and its CSS (about 180 kB), already a separate chunk |

Those modules were not in `/login`, `/`, or a session page. They were still in the first-load entry of every chart route, including Insights sections that stay closed and the exercise Charts tab that starts hidden. Chart screens now load Recharts with `next/dynamic`. API docs loads Swagger UI the same way. The exercise Charts tab mounts the chart sections, including their headings and help text, only after it is opened. Session history stays closed until Open history, so that dialog and its earlier-session readers load then. Compact Set targets, Add exercise, and exercise notes load when they open.

| Route | Before | After the split | Budget on 24 Nov 2026 |
| --- | --- | --- | --- |
| `/` | 455.8 kB | 455.8 kB | 512.3 kB |
| `/login` | 735.8 kB | 735.8 kB | 780.6 kB |
| `/app` (Home) | 1138.7 kB | 802.6 kB | 892.4 kB |
| `/app/insights` | 1230.1 kB | 810.0 kB | 880.7 kB |
| `/app/exercises/[slug]` | 1212.6 kB | 835.0 kB | 916.2 kB |
| `/app/sessions/[id]` | 867.7 kB | 867.7 kB | 954.2 kB |
| `/app/docs` | 748.3 kB | 752.3 kB | 825.3 kB |

The budget column is the 24 Nov 2026 measurement plus 32 kB. Signed-in routes had grown past the October measurement. The check still fails if Recharts or Swagger UI show up on a route that does not render them.

`npm run analyze` opens the Turbopack bundle analyzer for this build. `@next/bundle-analyzer` is wired for a Webpack build (`ANALYZE=true` and `next build --webpack`). The production build uses Turbopack, so the budget uses that graph.
