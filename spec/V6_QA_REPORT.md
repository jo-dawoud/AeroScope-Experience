# AeroScope V6 reading-pace QA

Browser checks ran on Chromium with software WebGL. [Rendered review sheet](v6-review.jpg)

## V5 reproduction

On the approved V5 build, the departure title was fully readable for 3.02 seconds at 1366 × 768 and 2.90 seconds at 1920 × 1080 at idle. Sustained wheel input reduced those intervals to 0.38 and 0.41 seconds. The first question pair was readable for 0.44 and 0.28 seconds during the fast runs. The V5 counter measured only intervals with complete reveals, at least 90% opacity, usable geometry and an unobstructed aircraft exclusion area.

## V6 fully readable time

All four uninterrupted journeys ran from Explore through arrival in the same 25-scene order. Fast tests repeated maximum wheel impulses for 80 seconds and then released them. Measurements come from consecutive browser renders that confirmed completed animation, final displayed values and chart geometry, at least 90% opacity, in-viewport panels, and no projected aircraft intersection. The measurement stops before the exit changes the held render. The credits stayed available after the sample ended. Durations are in seconds.

| Scene | Minimum | 1366 idle | 1366 fast | 1920 idle | 1920 fast |
| --- | ---: | ---: | ---: | ---: | ---: |
| Departure | 5 s | 5.18 | 5.43 | 5.39 | 5.43 |
| Carriers and airports | 5 s | 5.17 | 5.31 | 5.50 | 6.37 |
| Calendar and clock | 5 s | 5.12 | 5.21 | 5.43 | 7.23 |
| Routes and cancellations | 5 s | 5.13 | 5.40 | 5.58 | 5.60 |
| Reasons and minutes | 5 s | 5.22 | 5.25 | 5.32 | 5.72 |
| Dataset scale | 8 s | 8.36 | 8.26 | 8.73 | 8.90 |
| Raw data anomaly | 7 s | 7.48 | 7.20 | 7.29 | 8.96 |
| Python normalization | 12 s | 12.64 | 12.28 | 12.87 | 13.54 |
| Validation | 7 s | 7.32 | 7.12 | 7.81 | 7.25 |
| Processed data and EDA | 11 s | 11.52 | 11.30 | 11.75 | 11.19 |
| SQL eligible flights | 10 s | 10.55 | 10.35 | 10.98 | 10.31 |
| SQL arrival delay rate | 10 s | 11.46 | 10.30 | 12.52 | 10.32 |
| Punctuality | 9 s | 9.53 | 9.20 | 17.11 | 9.43 |
| Monthly arrivals | 10 s | 10.12 | 10.35 | 18.19 | 10.33 |
| Carrier ranking | 8 s | 8.20 | 8.22 | 9.82 | 8.18 |
| Cancellation reasons | 9 s | 9.18 | 9.12 | 9.25 | 9.30 |
| Reported delay minutes | 9 s | 9.25 | 9.14 | 9.30 | 9.31 |
| Findings | 8 s | 8.28 | 8.39 | 8.75 | 8.27 |
| Youssef Abdelrahman | 14 s | 14.36 | 14.19 | 14.30 | 14.19 |
| Ahmed Farag | 9 s | 9.45 | 9.10 | 9.32 | 9.22 |
| Abdelaziz Keshk | 9 s | 9.36 | 9.15 | 9.33 | 9.26 |
| Youssef Ghoniem | 9 s | 9.20 | 9.18 | 9.25 | 9.23 |
| Khaled Kenawy | 9 s | 9.19 | 9.10 | 9.38 | 9.38 |
| Ahmed Hany | 9 s | 9.29 | 9.06 | 9.38 | 9.20 |
| Arrival and QR | Indefinite | 3.34+ | 3.18+ | 3.98+ | 4.14+ |

| Run | Render samples | Time to sampled credits | Peak speed (units/s) | Distance at sample end (units) | Minimum panel clearance |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1366 × 768 idle | 1,585 | 274.9 s | 23.0 | 5,775 | 12.7 px |
| 1366 × 768 fast | 2,449 | 328.7 s | 166.0 | 17,892 | 14.7 px |
| 1920 × 1080 idle | 1,170 | 302.8 s | 23.0 | 5,158 | 40.4 px |
| 1920 × 1080 fast | 1,539 | 289.3 s | 166.0 | 12,749 | 45.3 px |

During fully readable holds, the closest measured panel stayed 28.8 px from the projected aircraft. Both fast runs passed the original 8,597-unit spline and continued through the tangent-matched extension. Clouds are drawn from a fixed-size pool there. Story cues remain ordered and the final approach starts after the final crew hold and exit. The credits remain on screen while the aircraft continues. Browser stalls can extend the measured wall-clock duration because the controller credits only a bounded interval between confirmed readable renders.

## Regression checks

- Lint, typecheck, the standard production build and the motion tests passed. Motion checks cover the signed flight clock, tangent joins and independence of timed holds from speed.
- The browser regression suite covers audible and silent entry, speed response and decay, reverse during a hold, explicit chapter and chart replay, pause and resume, simulated visibility changes, the evidence pause, final credits, full replay, fallback modes, exact chart values and the original QR destination.
- Focused checks preserved cover glyph spacing, the exact six photos and eight assignments, desktop role readability, and clear composition during alternating direction and after resize. The standard build loaded the A350 and served all six portraits byte for byte at both desktop sizes with zero browser errors.
- The A350 assets, sound files, portraits, analytical data and source references match the approved V5 files byte for byte.
