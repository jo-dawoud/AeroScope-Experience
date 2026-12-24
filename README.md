# AeroScope Experience — Beyond the Delay

**An immersive, scroll-driven flight through 5,819,079 U.S. domestic flight records.**

DEPI · Data Analysis Track · Round 5

[![Live experience](https://img.shields.io/badge/Explore-Live%20Experience-1676b8?style=for-the-badge)](https://aeroscope-experience.vercel.app)
[![Analytics project](https://img.shields.io/badge/View-Analytics%20Project-16334c?style=for-the-badge)](https://github.com/jo-dawoud/Depi_Final_Project)

[**Start the flight →**](https://aeroscope-experience.vercel.app)

AeroScope began as a question: what can a year of domestic flight data reveal about punctuality, delays and cancellations? Our team transformed the data using Python, SQL Server and Power BI. This website brings that process to life in a continuous 3D journey through an animated atmosphere, from the first business question to the final findings and the flight crew who made the project possible.

The site is a presentation-first companion to the [official analytics repository](https://github.com/jo-dawoud/Depi_Final_Project), not an embedded Power BI report or a live analytical database.

## What you will experience

The flight takes you through 25 narrative scenes, grouped into 11 chapters:

| Chapter | Story |
|---|---|
| Departure | Beyond the Delay — 2015 U.S. domestic aviation |
| Questions | Airlines, airports, timing, routes, cancellations and causes |
| The scale | 5.8 million flights, 14 airlines, 322 airports, 4,698 directional routes |
| Raw data | October's airport-identifier format switch affecting 486,165 records |
| Python | Standardizing airport codes and validating the dataset |
| Processed data | All 5,819,079 records retained; analysis-ready handoff |
| SQL | Defining eligible flights and calculating a consistent delay rate |
| Visual analysis | Punctuality, seasonality, carrier comparisons and disruption reasons |
| Key findings | From complexity to clarity |
| Flight crew | Six contributors and their project roles |
| Arrival | QR code and link to the original technical project |

The aircraft follows a real-time 3D path while chart panels, code excerpts and narrative scenes explain the project. Use **Explore** or **Explore muted**, pause or replay the journey, change chapters through **Flight Plan**, and inspect **Evidence & Sources** for the underlying references.

### Selected evidence the flight presents

| Finding | Historical project result |
|---|---:|
| On-time arrival rate (eligible completed arrivals) | 81.39% |
| Arrival delay rate (15+ minutes) | 18.61% |
| Cancellation rate (scheduled flights) | 1.54% |
| June arrival delay rate | 23.48% |
| October arrival delay rate | 12.44% |
| Weather share of cancellations | 54.35% |
| Late aircraft reported delay minutes | 24,961,931 |

The website uses saved project outputs from 2015. It shows only supported numerical results; the [original Power BI report and SQL results](https://github.com/jo-dawoud/Depi_Final_Project) contain more detail. These findings are descriptive, not current operational metrics.

## The analytics project behind the experience

![Actual AeroScope Power BI executive overview — reference screenshot](references/powerbi/01-executive-overview.jpg)

The actual Power BI report is part of the separate analytics repository. It includes a home page, executive overview, airline performance, time trends, airport geography, routes and network, delay/cancellation reasons, and findings/methodology in both light and dark mode.

[Power BI gallery and PBIX](https://github.com/jo-dawoud/Depi_Final_Project/tree/main/Power_BI) · [Python notebooks](https://github.com/jo-dawoud/Depi_Final_Project/tree/main/Python) · [SQL results](https://github.com/jo-dawoud/Depi_Final_Project/tree/main/SQL/Results)

## Building the experience

The flight uses an animated, logo-free Airbus A350 model, a custom atmospheric world and an ordered narrative reading clock. Motion and scene layout adapt to the aircraft position; chapter seeking, reverse input, pause, replay and a static fallback provide alternative ways to navigate the story.

| Technology | Role |
|---|---|
| Next.js / React | Frontend and static data-driven scenes |
| TypeScript | Typed scene, motion and layout logic |
| Three.js / WebGL | Aircraft, camera, cloud banks and atmosphere |
| GSAP | Scene transitions and chart/text reveals |
| Vercel | Live website hosting |
| Playwright | Browser regression and pacing checks |

No backend or multi-million-row dataset is bundled. Figures come from [reference-results.json](data/reference-results.json), and [business-questions.json](data/business-questions.json) documents the scope and gaps. The code excerpts and screenshots are genuine project references, not live dashboard embeds.

![Project leader scene — V7 QA capture](spec/v7-leader.jpg)

## The flight crew

| Team member | Roles |
|---|---|
| **Youssef Abdelrahman** | Project Leader & Project Manager · SQL Contributor · Documentation & Presentation Lead |
| **Ahmed Farag** | Python Stage Leader |
| **Abdelaziz Keshk** | SQL Stage Leader |
| **Youssef Ghoniem** | Power BI Stage Leader |
| **Khaled Kenawy** | Power BI Contributor |
| **Ahmed Hany** | Documentation & Presentation Contributor |

[Team assignments](data/team.json)

## Run locally

Use Node.js 24 as documented in the [implementation guide](IMPLEMENTATION.md).

```bash
git clone https://github.com/jo-dawoud/AeroScope-Experience.git
cd AeroScope-Experience
npm ci
npm run dev
```

Open the local URL printed by Next.js (normally `http://localhost:3000`).

```bash
npm run lint
npm run typecheck
npm run build
npm run test:motion
```

For the full Chromium regression and pacing workflow, including the diagnostic build, see [IMPLEMENTATION.md](IMPLEMENTATION.md). The [V7 QA report](spec/V7_QA_REPORT.md) records historical browser checks; [V8](spec/V8_FINAL_TIMING.md) changes the timing configuration and does not itself establish new measured pacing results.

## Repository structure

```text
app/              Next.js entry, layout and styles
components/v3/    Flight engine, scenes, timing and composition
data/             Reference metrics, business questions and team
public/           Aircraft, clouds, ambience, portraits and QR
references/       Report screenshots and real code excerpts
spec/             Design, motion, data contracts and QA history
tests/            Motion and browser regression tests
```

[Implementation guide](IMPLEMENTATION.md) · [Data contract](spec/DATA_CONTRACT.md) · [Asset credits](public/ASSET_CREDITS.md)

The aircraft model is credited to amvlab under CC BY 4.0; see the [bundled license](public/models/LICENSE.txt). The website's other third-party assets retain their respective terms. The original data remains subject to the dataset provider's terms.

---

**Explore the story. Then explore the data.**

[Live website](https://aeroscope-experience.vercel.app) · [Official analytics project](https://github.com/jo-dawoud/Depi_Final_Project)
