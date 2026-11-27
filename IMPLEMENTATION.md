# AeroScope — release notes

Implemented the seven-chapter presentation in Next.js App Router, TypeScript and GSAP, with local fonts, original editable artwork, native HTML/SVG charts and no backend. Source analytics repository remains untouched.

## Run

Use Node.js 22 or 24 (validated with 24.22.3).

```sh
npm ci --cache /workspace/.npm-cache
npm run dev
```

Production validation:

```sh
npm run lint
npm run typecheck
npm run build
npm start
# In another shell, with Chromium installed:
npm test
node tests/visual-qa.mjs
```

Tests use `/usr/bin/chromium`. Set `TEST_URL` to test another running origin. Screenshots and machine-readable results are saved in ignored `qa/`, never served publicly.

## Coverage

1. Departure: layered aircraft/cloud parallax, original identity and historical scope.
2. Questions: all eight verbatim questions in accessible natural flow.
3. Scale: reversible flight counter, real source shapes and shared-key illustration.
4. Engineering: audit, Python cleaning, EDA and SQL; genuine code excerpts with scroll-linked highlights.
5. Intelligence: seven keyboard-operated native report pages. Executive Overview has all six KPIs, monthly dual-axis chart, punctuality donut, airline delay ranking and insights. Other pages use supported airline/monthly tables, scatter, signed means, cancellation rankings, causes and methodology.
6. Clarity: all eight exact answers, proposed actions, source links and individual coverage disclosures.
7. People: leadership, Python, SQL, Power BI, delivery and final credits/QR. Equal portrait frames, leader-first reveal, runtime and build-time image fallback.

Native scrolling, deterministic scrubbed charts/counters, reverse motion, anchor index, Escape, resize, reduced-motion final state and sound opt-in are implemented. Mobile uses natural flow; desktop also favors natural flow over extended viewport pins so lengthy code and report panels remain readable. Audio crossfades at 0.12 volume and stops on mute, hidden tab or final chapter.

Quantitative values come exclusively from the supplied aggregate snapshot. BQ-01–06 are explicitly partial; BQ-07–08 are supported. Airport geography/delay ranks, route-level rankings, hourly/weekday values, final detailed departure means and cross-filter products are intentionally unavailable. No fake filters or screenshots used as charts. Missing team photos use the supplied neutral portrait placeholder. Add supplied photos at the paths in `data/team.json`, then rebuild; no layout changes are needed.

## Vercel release

Use the existing **AeroScope-Experience** project only. Framework: Next.js; root: repository root; install: `npm ci`; build: `npm run build`; output: framework default; Node: 24.x. No application environment variables or secrets are needed.

Create a preview from the implementation branch through the existing Git integration. Verify its public URL and mobile rendering, then promote that tested deployment to production (or merge the tested branch to configured production branch `main`). Keep original analytics project and deployment protections unchanged. Finally verify signed-out access, all tabs, console/network, QR and opt-in audio on the actual deployed URL.

Deployment verification requires access to the existing Vercel project or its deployment status. No linked `.vercel` project or Vercel credential is present in this machine; GitHub deployment API access returned Forbidden. Local success does not establish a published or publicly accessible site.

## QA

`tests/browser.mjs`: 217 checks over 1920×1080, 1366×768, 768×1024, 390×844 and 360×800, plus reduced motion, audio controls and actual QR pixel decoding. `tests/visual-qa.mjs`: 11 additional checks covering reverse aircraft/chart geometry, exact bar baseline, live viewport resizing, actual failed-image decoding fallback and console inspection. Representative desktop/mobile screenshots cover hero, engineering, dashboard, answers, team and final credits.

During QA, fixed a React SVG-title hydration mismatch, corrected SVG bar baseline animation, added the favicon and local arrow-symbol fallback, and adjusted desktop hero/HUD clearance. Code is formatted and lint/typecheck/production build pass.

The tested release is pushed to `codex/aeroscope-experience`. Preview/production publication remains unverified: both GitHub deployment and commit-status API reads were denied. Use the existing Vercel project to open that branch’s preview, verify it, then promote it. No production branch push was made before preview validation.
