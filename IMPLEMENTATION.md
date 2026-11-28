# AeroScope V4

V4 extends the approved V3 flight on the same Airbus A350, chase camera, wheel flight clock, and Explore entrance. The 34-point spline extends the actual flown route by approximately a quarter. Eleven chapters use stable story IDs and spatial camera-relative cues. Wheel flight stays live at idle. Seek braking is separate from wheel acceleration.

Landmarks stay on their assigned side and move outward as they depart. World anchors supply subtle, damped depth cues. The camera-space check rejects unsafe projections before perspective division, and their influence reaches zero before the near plane. Window lengths use adjacent landmark spacing, with extra separation for full-width crew beats. CSS compositor transforms replace geometry writes, inactive cues are skipped, and only chapter changes update React state.

The journey introduces source excerpts from Python cleaning, Python EDA, and SQL. The base data visualizations are joined by a proportional cancellation-reason strip and reported-delay-minute bars. The charts use the supplied reference results. The engineering sequence builds storm clouds and filtered storm ambience, then clears throughout normalization, validation, and the processed-data milestone. Light synthesized air cues respond to a small set of continuous landmark transitions and are suppressed during seeks.

The six owner-approved 900 × 1200 portrait files are stored as supplied. All eight crew beats reuse those files by person ID and retain the roles in `data/team.json`. The browser fetches portraits early at low priority and reserves their dimensions.

## Verification

Use Node 24 and Chromium.

```sh
npm ci
npm run lint
npm run typecheck
npm run build
npm run test:motion
```

Build once with `NEXT_PUBLIC_FLIGHT_DIAGNOSTICS=1 npm run build` and start that build before running `npm test`. The browser test uses `TEST_URL` (defaults to `http://127.0.0.1:3000`) and `CHROMIUM_PATH` (defaults to `/usr/bin/chromium`). Local captures and measured frame times are saved under `qa/v4/`. The production build omits diagnostic telemetry.

See [reference research](qa/reference-notes.md) and [asset credits](public/ASSET_CREDITS.md). The V4 work is for preview on `redesign/v4`, with production promotion after owner review.
