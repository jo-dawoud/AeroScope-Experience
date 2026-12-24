# AeroScope spatial flight

The aircraft travels along the Catmull–Rom route. Each landmark has a reading point at a fraction of the route length and a world anchor placed ahead of that point along its tangent. The camera projects these fixed anchors to DOM billboards every frame. The panels grow with inverse camera depth, with bounds for legibility, viewport margins and aircraft clearance. The portrait layout uses elevated, centered anchors. Resizing recomputes the anchors.

The route clock is the only source of story progress. At cruise speed the nominal journey is 98 seconds of simulation time. Actual time depends on rendering performance and user input. Downward scrolling accelerates flight. Upward scrolling travels to the preceding stop and briefly pauses there. Repeated input continues back through earlier stops. Drag the story slider or select a Flight Plan chapter for a direct jump. Arrival remains at the end until navigation or replay.

Reduced motion and missing WebGL use the static reading view. The original scene content, references and six crew portraits are preserved.

## Verification

Use Node 24 and Chromium. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build` and `npm run test:motion`. For browser checks build with `NEXT_PUBLIC_FLIGHT_DIAGNOSTICS=1 npm run build`, serve with `npm start`, then run `npm test`. Set TEST_URL and CHROMIUM_PATH if needed. Production does not require diagnostics. The spatial tests replace the old independent-clock regression expectations. Earlier QA reports and timing specifications document previous releases.

[Asset credits](public/ASSET_CREDITS.md)

## Historical V8 notes



The continuous flight retains the Airbus A350, chase camera, wheel clock, Explore entrance, and original 34-point spline. The airframe keeps its signed speed even while a scene is reading. If sustained wheel input takes it beyond either end of the spline, a tangent-matched curved continuation and a fixed-size pool of cloud sprites extend the flight. There is no scene queue or hard gate in the flight path. The final approach follows the last crew scene and can occur at different physical points in the route. The plane continues behind the credits until the visitor navigates or replays.

The reading clock advances through one ordered scene at a time. Its 0.32-second entrance drives the compressed GSAP masks, numbers, chart shapes and portrait reveals. Short titles and questions hold for 3 seconds, data facts and findings for 3.5 seconds, code and charts for 4 seconds. Crew holds are 5 seconds for the project manager, 4 seconds for the other stage leaders, and 3.5 seconds for contributors. Pause, evidence, and hidden tabs interrupt that interval. The independent 0.3-second exit leads immediately to the next scene. The final QR remains visible indefinitely. Ordinary wheel input, including reverse, never changes the narrative cursor. The story slider, Flight Plan, Home and End explicitly select a cue and start its full dwell. A chapter seek uses the existing smoothly braked flight controls for at most 1,200 world units. Replay resets flight, narrative, camera and ambience state.

The composition projects the normalized A350's cached convex hull through the current bank and camera matrices. It compares the screen-space result to the transformed bounds of each active panel, including separately measured portrait and text columns. Cached layout measurements update on resize and when fonts settle. Panels keep their assigned side and gain vertical clearance before a wing enters the layout. If a panel fails its readability checks for half a second, a bounded placement search finds a safe onscreen position and retains the configured full readable hold. A conservative hull stands in if aircraft projection is temporarily unavailable. If an asset or layout still cannot become readable after three seconds, the full static journey appears with a visible error message instead of silent flight. Cover, crew, and arrival have their own camera framing within the same flight.

The journey retains the supplied Python, EDA and SQL excerpts, analytical figures, and evidence links. Storm, clear skies, crew framing, and arrival lighting follow the narrative cursor as it eases between cues. The original cloud, audio and speed effects continue to respond to physical flight. Light air accents fire once at selected presentation phases and are suppressed during an explicit seek.

The six owner-approved 900 × 1200 portrait files from `AeroScope_Final_Team.zip` are stored as supplied. The six crew scenes follow first appearance in the original stage list. All eight role assignments are collected by person ID from `data/team.json`, with the project lead's three roles staggered in one scene. The browser requests the portraits eagerly and reserves their dimensions.

## Verification

Use Node 24 and Chromium.

```sh
npm ci
npm run lint
npm run typecheck
npm run build
npm run test:motion
```

Build once with `NEXT_PUBLIC_FLIGHT_DIAGNOSTICS=1 npm run build` and start that build before running `npm test`, `node tests/v4-refinement.mjs`, and `node tests/v7-pacing.mjs`. The pacing test takes `QA_WIDTH=1366` or `1920` and `QA_DRIVE=idle` or `fast`. Each run flies from Explore through arrival while sampling rendered opacity, completed chart and text reveals, actual DOM bounds, projected aircraft bounds, and readable time. Browser tests use `TEST_URL` (defaults to `http://127.0.0.1:3000`) and `CHROMIUM_PATH` (defaults to `/usr/bin/chromium`). The pacing test saves new captures and traces under `qa/v8/`. The standard production build omits diagnostic telemetry.

See the [V7 baseline visual QA report](spec/V7_QA_REPORT.md), [V8 timing change](spec/V8_FINAL_TIMING.md), and [asset credits](public/ASSET_CREDITS.md). V8 changes timing values only; V7 measurements are historical and are not new V8 test results. The public website is linked from the repository README. The preview/promotion instructions in the historical V8 specification describe the original release workflow; the documentation and metadata update does not change the flight implementation.
