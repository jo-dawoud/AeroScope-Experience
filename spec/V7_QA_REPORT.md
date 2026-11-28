# AeroScope V7 visual and pacing QA

Measured in Chromium with software WebGL on the final production bundle. Four uninterrupted solo journeys began at Explore and ended after the final QR had stayed visible. Browser probes sampled the actual article opacity, decoded images, completed text and chart animation, viewport bounds, and the projected A350 hull. The readable hold starts only when those checks pass. All 25 scenes appeared in order in each run. The 24 ordinary scenes have a two-second requirement. The final QR stays visible indefinitely.

## Journey summary

| Viewport and input | Explore to QR | Longest blank after cover | Render samples | Peak aircraft speed |
| --- | ---: | ---: | ---: | ---: |
| 1366-idle | 70.57 s | 0.73 s | 1019 | 23.00 |
| 1366-fast | 75.35 s | 0.93 s | 1287 | 166.00 |
| 1920-idle | 75.17 s | 0.33 s | 577 | 23.00 |
| 1920-fast | 74.35 s | 0.30 s | 710 | 166.00 |

Normal flight stayed near 23 world units per second. Sustained fast scrolling reached 166 and later returned to idle without skipping a scene. The two fast runs reached distances 10194.29 and 9674.13 world units, beyond the original 8597-unit spline. Software rendering can lengthen wall time during a dropped frame. It never shortens the two-second readable hold. The 75.35-second fast laptop run is 0.35 seconds above the approximate target.

## Actual fully visible time per scene

| Scene | 1366 idle | 1366 fast | 1920 idle | 1920 fast |
| --- | ---: | ---: | ---: | ---: |
| departure | 2.11 s | 2.16 s | 2.41 s | 2.34 s |
| q-a | 2.10 s | 2.10 s | 2.13 s | 2.17 s |
| q-b | 2.10 s | 2.17 s | 2.15 s | 2.19 s |
| q-c | 2.09 s | 2.17 s | 2.26 s | 2.31 s |
| q-d | 2.11 s | 2.14 s | 2.18 s | 2.60 s |
| scale | 2.16 s | 2.09 s | 2.19 s | 2.09 s |
| audit | 2.11 s | 2.16 s | 2.19 s | 2.26 s |
| normalize | 2.14 s | 2.11 s | 2.23 s | 2.19 s |
| validate | 2.10 s | 2.14 s | 2.16 s | 2.22 s |
| processed | 2.09 s | 2.08 s | 2.16 s | 2.15 s |
| sql | 2.14 s | 2.11 s | 2.12 s | 2.17 s |
| sql-rate | 2.13 s | 2.07 s | 2.24 s | 2.13 s |
| punctuality | 2.10 s | 2.05 s | 2.22 s | 2.14 s |
| months | 2.15 s | 2.11 s | 2.20 s | 2.16 s |
| carriers | 2.15 s | 2.10 s | 2.15 s | 2.30 s |
| cancellations | 2.13 s | 2.09 s | 2.17 s | 2.22 s |
| disruptions | 2.13 s | 2.04 s | 2.18 s | 2.28 s |
| clarity | 2.09 s | 2.06 s | 2.19 s | 2.07 s |
| crew-0 | 2.14 s | 2.10 s | 2.29 s | 2.09 s |
| crew-1 | 2.11 s | 2.07 s | 2.18 s | 2.14 s |
| crew-2 | 2.08 s | 2.07 s | 2.22 s | 2.14 s |
| crew-3 | 2.10 s | 2.11 s | 2.14 s | 2.08 s |
| crew-4 | 2.12 s | 2.13 s | 2.22 s | 2.13 s |
| crew-5 | 2.13 s | 2.07 s | 2.16 s | 2.13 s |
| landing | Persistent | Persistent | Persistent | Persistent |

Each normal scene met its two-second floor in every run. Samples with visible content had positive measured separation from the rendered aircraft and fit inside the viewport. The project leader scene showed the supplied 900×1200 portrait, full name, all three roles, and responsibility text. Its screenshot at 1536×864 with 125% device scaling is [v7-leader.jpg](v7-leader.jpg). The same content was inspected at 1280×720 and 1920×1080. Six unique members and all eight roles were verified.

## Defect and recovery checks

The V6 gate could wait forever if opacity, clearance, font status, or image readiness stayed false. V7 gives each scene a safe placement search after a half-second failure, keeps that recovery active for the scene, and requires full-opacity aircraft clearance before accepting the placement. A forced permanently loading font state was tested at 1280×720. The leader scene recovered with all roles and the original portrait visible and clear of the aircraft. A deliberately unrecoverable image predicate exposed the complete static journey with a visible error after a bounded wait. Portraits now request eagerly. Their six image files and all supplied data, audio, and model assets remain byte-for-byte unchanged.

## Test results

- Lint, TypeScript typecheck, and the optimized production build passed.
- Motion unit tests passed.
- The browser regression suite passed 286 checks at 1366×768 and 1920×1080, including reverse input, pause, resume, hidden tab, chapter seeking, replay, audio, charts, fallback, and final credits.
- The focused cover, crew typography, portrait, and resize suite passed 14 observations across the two desktop widths.
- Four uninterrupted pacing journeys passed, with all 25 scenes, completed reveals, positive screen-space aircraft clearance, and no post-cover blank longer than 0.94 seconds.
- The forced font-readiness failure recovered and displayed the leader scene. A forced permanent image-readiness failure entered the visible static fallback.

Raw browser frame traces and individual screenshots are stored under the ignored local qa/v7 directory. This report and the review screenshot are committed for preview approval. Production promotion remains pending owner approval.
