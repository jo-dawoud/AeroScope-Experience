# AeroScope — implementation handoff (v1.0)

This is the production design/content handoff, not a functioning website. Target: a NEW repository `AeroScope-Experience`, separate from the official analytics repo https://github.com/jo-dawoud/Depi_Final_Project. Preserve the original repository. English-only public site; no backend, no voice-over, no Power BI embed. Desktop first, responsive mobile. This package supersedes earlier chat designs.

## Start here
1. Copy the contents of this package to the root of the new repository. Do not copy any multi-million-row CSV, PBIX, credentials, or source archive into it.
2. In Codex, select the new repository and send the entire text of `CODEX_PROMPT.md` as a single prompt. `AGENTS.md` is persistent guidance. All other spec and data files are authoritative inputs. No additional data export or extraction is required.
3. Codex runs build/tests and generates a preview. Connect the new repo to Vercel, with the project root as the app root and Next.js framework preset. Set production branch to main. Verify public access using a signed-out window. Do not assume deployment access or publish before validation.

## What is supplied
- `spec/`: frozen design system, storyboard/copy, motion, dashboard layout and data contracts, testing, release scope, source notes.
- `data/`: reference result snapshot, original questions, team assignments, design tokens. Reference values are recorded project outputs, not a fresh run.
- `public/`: ready-to-use original vector aircraft/atmosphere assets, QR code, intentional portrait placeholder, optional synthesized sound effects.
- `references/`: real report screenshots for visual comparison ONLY, and genuine code excerpts. Do not serve screenshots as charts.

## Remaining optional visual inputs
Team portraits and official logo are not supplied. Use wordmark and identical portrait placeholders until received. No further data is required for this presentation-first showcase. Detailed missing metrics are outside release scope. Never publish invented values or imply completeness; use the supported coverage in `spec/DATA_CONTRACT.md`. Original vector art is a ready fallback, not photographic imagery. No real website, build, browser test or Vercel deployment has been done as part of preparing this handoff.

## Implemented website

The complete frontend is now in `app/` and `components/`. See [IMPLEMENTATION.md](IMPLEMENTATION.md) for run commands, validated coverage, QA and Vercel release instructions. Install with `npm ci`, run `npm run dev`, or validate with `npm run lint`, `npm run typecheck` and `npm run build`.
