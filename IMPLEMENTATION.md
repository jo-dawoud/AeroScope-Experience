# AeroScope V2

AeroScope is a 14-beat atmospheric flight with seven chapters. The aircraft, camera, clouds, particles, titles, and native chart geometry share a normalized scroll position. Three.js renders the world and GSAP ScrollTrigger drives the timeline. The rotating camera follows the jet along a Catmull–Rom spline. The source drawer contains the eight original questions with evidence and coverage notes.

The aircraft geometry, cloud meshes, and soft cloud textures are authored in `components/v2/flight.ts`. The flight uses the supplied ambience, portrait placeholder, aggregate data, and QR. Small screens, reduced-motion preferences, and unavailable WebGL use a readable static sequence. Explore starts the ambient mix when allowed. Explore muted provides a silent entrance. Guided flight pauses on wheel or navigation keys and when the tab is hidden. There is no narration track. Crew credits use the supplied placeholder until portraits are supplied.

## Run and verify

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm run build
npm start
TEST_URL=http://127.0.0.1:3000 npm test
```

The browser suite uses system Chromium by default. Set `CHROMIUM_PATH` to override it. It captures both required desktop viewport sizes and samples five positions in three sequences forward and reverse. Captures are under `qa/v2/`.

The managed network denied access to ATMOS and its technical case study. Visual review used the written V2 reference and screenshots from the running AeroScope site.

The existing Vercel Git integration is configured for deployments. The V2 branch is intended for preview approval. No environment variables or backend services are needed.
