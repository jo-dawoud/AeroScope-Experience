# AeroScope V6

The continuous flight retains the Airbus A350, chase camera, wheel clock, Explore entrance, and original 34-point spline. The airframe keeps its signed speed even while a scene is reading. If sustained wheel input takes it beyond either end of the spline, a tangent-matched curved continuation and a fixed-size pool of cloud sprites extend the flight. There is no scene queue or hard gate in the flight path. The final approach follows the last crew scene and can occur at different physical points in the route. The plane continues behind the credits until the visitor navigates or replays.

The reading clock advances through one ordered scene at a time. Its 1.05-second entrance drives all GSAP masks, numbers, chart shapes and portrait reveals. The hold can earn time only after that reveal has finished and two consecutive renders confirm opaque, in-viewport, aircraft-clear content with fonts and images ready. Pause, evidence, and hidden tabs interrupt that interval. The independent 0.82-second exit moves the panel back toward its original side. Reading floors are set per scene in `journey.ts` and by the number of crew roles. Ordinary wheel input, including reverse, never changes the narrative cursor. The story slider, Flight Plan, Home and End explicitly select a cue and start its full dwell. A chapter seek uses the existing smoothly braked flight controls for at most 1,200 world units, so it can be used immediately even after a long period in the continuation. Replay resets flight, narrative, camera and ambience state.

The composition projects the normalized A350's cached convex hull through the current bank and camera matrices. It compares the screen-space result to the transformed bounds of each active panel, including separately measured portrait and text columns. Cached layout measurements update on resize and when fonts settle. Panels keep their assigned side and gain vertical clearance before a wing enters the layout. Cover, crew, and arrival have their own camera framing within the same flight.

The journey retains the supplied Python, EDA and SQL excerpts, analytical figures, and evidence links. Storm, clear skies, crew framing, and arrival lighting follow the narrative cursor as it eases between cues. The original cloud, audio and speed effects continue to respond to physical flight. Light air accents fire once at selected presentation phases and are suppressed during an explicit seek.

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

Build once with `NEXT_PUBLIC_FLIGHT_DIAGNOSTICS=1 npm run build` and start that build before running `npm test`, `node tests/v4-refinement.mjs`, and `node tests/v6-pacing.mjs`. The pacing test takes `QA_WIDTH=1366` or `1920` and `QA_DRIVE=idle` or `fast`. Each run flies from Explore through arrival while sampling rendered opacity, completed chart and text reveals, actual DOM bounds, projected aircraft bounds, and readable time. Browser tests use `TEST_URL` (defaults to `http://127.0.0.1:3000`) and `CHROMIUM_PATH` (defaults to `/usr/bin/chromium`). Local captures and traces are under `qa/v6/`. The standard production build omits diagnostic telemetry.

See the [V6 visual QA report](spec/V6_QA_REPORT.md) and [asset credits](public/ASSET_CREDITS.md). V6 is for preview on `redesign/v6`, with production promotion after owner review.
