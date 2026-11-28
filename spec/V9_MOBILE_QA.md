# AeroScope V9 mobile QA

Baseline: approved V8 `7bc4bfa15718218e2c4e9efd2fe5f4e733748480`. Implementation branch: `redesign/v9-mobile`, based on V9 specification commit `2d657689e57e44f51f290f327d9742b824d5512d`.

## Result

The mobile experience runs the existing A350, clouds, audio, animations and 25-scene narrative on capable touch screens. Portrait content stays above a dedicated aircraft region; landscape moves content to the left and keeps the aircraft on the right. Scroll velocity and narrative holds remain independent. Reduced motion, missing WebGL, lost context, and the Readable button expose the complete static story.

Playwright Chromium emulation used DPR 2 and software WebGL rendering. Full journeys were measured from rendered frame snapshots, including DOM reveal, image readiness, viewport bounds, projected aircraft bounds, and actual fully readable hold time. The final QR scene stays indefinitely; its measured interval ends when the test captures the final frame.

| Journey | Scenes | Duration | Peak velocity | Longest blank | Minimum aircraft clearance | P95 frame interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 390×844 idle | 25 | 116.99s | 23 | 0.16s | 137.7px | 50.0ms |
| 360×800 sustained swipes | 25 | 116.62s | 166 | 0.20s | 124.3px | 33.4ms |
| 844×390 idle | 25 | 113.46s | 23 | 0.68s | 38.1px | 50.0ms |

Landscape content stayed above the footer on every fully readable frame; the minimum gap was 9.1px. No horizontal overflow or stalled scene was detected. All six crew portraits loaded, and the approved eight responsibilities remained visible. The original source link is a tap target beside the final QR.

## Actual fully readable holds

Seconds measured from frame timestamps while all scene elements were revealed, unobstructed and within the viewport. The flight moved during every hold. `∞` means the arrival scene has no exit timer.

| Scene | Required | 390 idle | 360 swipe | 844 landscape |
| --- | ---: | ---: | ---: | ---: |
| departure | 3 | 3.02 | 3.02 | 3.02 |
| q-a | 3 | 3.03 | 3.03 | 3.02 |
| q-b | 3 | 3.03 | 3.04 | 3.03 |
| q-c | 3 | 3.02 | 3.02 | 3.03 |
| q-d | 3 | 3.00 | 3.02 | 3.03 |
| scale | 3.5 | 3.52 | 3.51 | 3.52 |
| audit | 3.5 | 3.52 | 3.52 | 3.53 |
| normalize | 4 | 4.04 | 4.03 | 4.01 |
| validate | 4 | 4.02 | 4.02 | 4.01 |
| processed | 4 | 4.01 | 4.01 | 4.02 |
| sql | 4 | 4.03 | 4.02 | 4.03 |
| sql-rate | 4 | 4.01 | 4.00 | 4.04 |
| punctuality | 4 | 4.03 | 4.02 | 4.02 |
| months | 4 | 4.02 | 4.02 | 4.03 |
| carriers | 4 | 4.03 | 4.04 | 4.03 |
| cancellations | 4 | 4.02 | 4.04 | 4.02 |
| disruptions | 4 | 4.03 | 4.03 | 4.03 |
| clarity | 3.5 | 3.51 | 3.53 | 3.53 |
| crew-0 | 5 | 5.05 | 5.02 | 5.01 |
| crew-1 | 4 | 4.03 | 4.02 | 4.02 |
| crew-2 | 4 | 4.04 | 4.02 | 4.03 |
| crew-3 | 4 | 4.02 | 4.02 | 4.02 |
| crew-4 | 3.5 | 3.53 | 3.52 | 3.51 |
| crew-5 | 3.5 | 3.53 | 3.54 | 3.51 |
| landing | ∞ | 2.33 captured | 2.24 captured | 2.31 captured |

## Other checks

- 360×800, 430×932, 844×390 and 768×1024 render checks captured the cover, departure, chart, leader, and final frame. All inspected scenes were readable, inside the viewport, clear of the aircraft, and above the footer.
- CDP touch events verified upward acceleration, downward deceleration, release to idle, and preservation of the active scene. Pause/resume, chapter seeking, route drawer opening and dismissal, rotation to landscape and back, Readable mode, reduced motion, denied WebGL, and WebGL context loss passed. The drawer retains native touch handling. A 4× CPU throttle kept the story visible and lowered render quality to 0.59 automatically.
- The existing motion suite and browser regression passed 286 checks, including data, charts, audio and team assignments. ESLint, TypeScript and production build passed.
- Desktop cover screenshots and crew geometry at 1366×768 and 1920×1080 match the V8 baseline. The desktop media branch, aircraft camera, cloud generation and timing retain their V8 behavior.

The browser scripts in `tests/v9-mobile.mjs`, `tests/v9-viewports.mjs`, `tests/v9-interaction.mjs`, and `tests/v9-desktop.mjs` use `TEST_URL` to select a running diagnostic production build (`NEXT_PUBLIC_FLIGHT_DIAGNOSTICS=1 npm run build`). The complete journey script accepts `QA_VIEWPORT=390x844` and `QA_DRIVE=fast`. The ordinary production build omits diagnostic frame data and passed a separate 390×844 mobile and 1366×768 desktop smoke check.

## Captured evidence

- [V8 desktop cover](v9-evidence/v8-cover-1366.jpg) and [V9 desktop cover](v9-evidence/v9-cover-1366.jpg)
- [390 phone cover](v9-evidence/390x844-idle-cover.jpg), [chart](v9-evidence/390x844-idle-months.jpg), [project leader](v9-evidence/390x844-idle-crew-0.jpg), [arrival](v9-evidence/390x844-idle-landing.jpg)
- [844 landscape chart](v9-evidence/844x390-idle-months.jpg), [project leader](v9-evidence/844x390-idle-crew-0.jpg), [arrival](v9-evidence/844x390-idle-landing.jpg)
- [360 swipe project leader](v9-evidence/360x800-swipe-crew-0.jpg)
- [Idle frame metrics](v9-evidence/390x844-idle.json), [swipe frame metrics](v9-evidence/360x800-swipe.json), [landscape frame metrics](v9-evidence/844x390-idle.json), [viewport samples](v9-evidence/viewports.json), and [desktop comparison](v9-evidence/v9-desktop.json)

## Verification limits

Chromium emulation is the available browser here. WebKit and physical Android/iOS devices were unavailable, so iOS Safari, Android Chrome on hardware, and LinkedIn's in-app browser remain untested. The recorded frame intervals include software WebGL overhead and do not represent phone GPU performance. Production remains on V8 until the V9 preview receives visual approval.
