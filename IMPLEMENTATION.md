# AeroScope V3

The desktop experience follows a locally hosted, licensed A350 along a curved three-dimensional route. An arc-length clock integrates wheel impulses and decays toward 23 world units per second at idle. The camera stays on a damped rear follow rail. Flight plan jumps and the progress control set destinations for the same clock. Pause freezes travel, and reverse input rewinds the route and landmark geometry.

Cloud banks use shaded impostors baked from original volumetric density fields. Their positions, fog, foreground occlusion, and velocity streaks share the WebGL world. The story uses world-projected landmark coordinates and GSAP cue timelines, with native ring, line, and bar graphics. The evidence drawer retains the original question and answer texts and notes the data gaps.

The Explore gesture unlocks three local ambient loops. The audio engine smooths loop seams and blends engine, storm, and clear ambience as position and velocity change. Quiet entry, mute, pause, off-tab suspension, and replay are supported. Narration is omitted. Crew scenes use the supplied neutral portrait where a team photo is missing. Reduced motion, narrow viewports, and WebGL initialization failure present a readable edition.

## Run and verify

Use Node 24 and Chromium.

```sh
npm ci
npm run lint
npm run typecheck
npm run build
npm start
```

Run `npm run test:motion` for the headless flight clock tests. Run `NEXT_PUBLIC_FLIGHT_DIAGNOSTICS=1 npm run build` and start that build before running `npm test`. The browser suite uses `TEST_URL` (default `http://127.0.0.1:3000`) and `CHROMIUM_PATH` (default `/usr/bin/chromium`). Diagnostics are omitted from ordinary production builds. Local captures and measured frame times are saved under `qa/v3/`.

See [reference research](qa/reference-notes.md) and [asset credits](public/ASSET_CREDITS.md). The main ATMOS site and public Wawatmos deployment were blocked from the managed browser. The Wawatmos GitHub source was accessible and was run locally for visual comparison.

## Preview

The Vercel Git integration is enabled for this repository. Push the V3 branch as a preview and confirm the deployed SHA before visual approval. Production remains on its existing branch until owner review. No runtime secrets or external calls are required by the site.
