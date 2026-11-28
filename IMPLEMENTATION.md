# AeroScope V5

The continuous flight retains the Airbus A350, chase camera, wheel clock, Explore entrance, and 34-point spline. Eleven chapters use stable story IDs and spatial camera-relative cues. Wheel flight stays live at idle. Seek braking is separate from wheel acceleration.

Landmarks stay on their assigned side and move outward as they depart. World anchors supply subtle, damped depth cues. The camera-space check rejects unsafe projections before perspective division, and their influence reaches zero before the near plane. Window lengths use adjacent landmark spacing, with extra separation for full-width crew beats. CSS compositor transforms replace geometry writes, inactive cues are skipped, and only chapter changes update React state.

The composition projects the normalized A350's cached convex hull through the current bank and camera matrices. It compares the screen-space result to the transformed bounds of each active panel, including separately measured portrait and text columns. Cached layout measurements update on resize and when fonts settle. Panels keep their assigned side and gain vertical clearance before a wing enters the layout. Cover, crew, and arrival have their own camera framing within the same flight.

The journey introduces source excerpts from Python cleaning, Python EDA, and SQL. The base data visualizations are joined by a proportional cancellation-reason strip and reported-delay-minute bars. The charts use the supplied reference results. The engineering sequence builds storm clouds and filtered storm ambience, then clears throughout normalization, validation, and the processed-data milestone. Light synthesized air cues respond to a small set of continuous landmark transitions and are suppressed during seeks.

The six owner-approved 900 × 1200 portrait files from `AeroScope_Final_Team.zip` are stored as supplied. The six crew scenes follow first appearance in the original stage list. All eight role assignments are collected by person ID from `data/team.json`, with the project lead's three roles staggered in one scene. The browser fetches portraits early at low priority and reserves their dimensions.

## Verification

Use Node 24 and Chromium.

```sh
npm ci
npm run lint
npm run typecheck
npm run build
npm run test:motion
```

Build once with `NEXT_PUBLIC_FLIGHT_DIAGNOSTICS=1 npm run build` and start that build before running `npm test` and `node tests/v4-refinement.mjs`. The browser tests use `TEST_URL` (defaults to `http://127.0.0.1:3000`) and `CHROMIUM_PATH` (defaults to `/usr/bin/chromium`). Local captures and frame samples are saved under `qa/v5/`. The continuous geometry pass compares the projected aircraft with actual DOM rectangles through the full route, including sustained reverse checks around three bends. The production build omits diagnostic telemetry.

See [reference research](qa/reference-notes.md) and [asset credits](public/ASSET_CREDITS.md). V5 is for preview on `redesign/v5`, with production promotion after owner review.
