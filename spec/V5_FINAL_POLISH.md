# V5 final polish
Baseline: redesign/v4 at 6415d9ce65def53226b4b5e1e59764ab7d68d513. Owner approved V4 overall. No redesign or unnecessary changes.

## Cover typography
Screenshot shows Beyond's y descender overlapping the D of the Delay. Current .intro-inner h1 uses 0.77 line height with tight tracking, and second line is a block span. Use explicit two-line markup or CSS grid/stack with independent line boxes and sufficient gap. Start with line-height around 0.95–1.05 and adjust actual glyph spacing; no overlap of descenders and ascenders. Preserve mixed Space Grotesk/italic Georgia typography, colors, strong display scale and opening animations. Rebalance cover vertical position or slightly adjust scale if necessary, ensuring subtitle, Explore, muted entry and aircraft remain visible. Inspect actual loaded-font screenshots at 1366x768 and 1920x1080; also check departure and arrival headings for similar collisions. Avoid just adding arbitrary padding without checking pixels.

## Crew: one scene per person
Keep data/team.json original stage assignment data authoritative. Derive a unique-person presentation collection from stage assignments (do not delete or rewrite historical roles). Order:
1. Youssef Abdelrahman — Project Leader & Project Manager; SQL Contributor; Documentation & Presentation Lead. All three roles in one portrait scene, with independently staggered role labels. Short responsibility: Project coordination, SQL implementation support, documentation and final delivery.
2. Ahmed Farag — Python Stage Leader. Data preparation, cleaning and EDA.
3. Abdelaziz Keshk — SQL Stage Leader. Database, analytical queries and KPIs.
4. Youssef Ghoniem — Power BI Stage Leader. Reporting and dashboard design.
5. Khaled Kenawy — Power BI Contributor. Dashboard and visualization development support.
6. Ahmed Hany — Documentation & Presentation Contributor. Documentation and presentation support.

Exactly six crew landmarks, one per person, no repeat portrait/name, no missing contribution. Keep stage leader vs contributor explicit, don't promote contributors. Keep equal portrait scale, alternating layout, independent photo/name/roles/detail animation, succinct labels, no paragraph wall. For multi-role leader use three compact staggered role rows, no cards. Derive test expectations by person ID and collected roles rather than old flattened stage index. Recompute crewPositions to six evenly spaced readable stops over the existing crew segment (e.g. 0.758, 0.794, 0.830, 0.866, 0.902, 0.938); maintain smooth entrance/exit, camera rails, audio, arrival and chapter navigation. Preserve entire prior analytical journey. Verify all six unique portraits and all eight role assignments (3+1+1+1+1+1).

## Latest owner portraits
Replace six existing public/images/team/*.webp with the latest attached AeroScope_Final_Team.zip, not the old V4 archive, if provided to Codex. Locate nested paths and retain exact lowercase filenames from data/team.json. Already cropped and optimized 900x1200, 3:4. No retouching, recoloring, clothing, background, or facial edits. Validate image dimensions, decode, mapping and hashes; if attachment unavailable, report and leave old photos untouched rather than claiming replacement. 

## QA/release
Update tests/v3-browser.mjs, tests/v4-refinement.mjs and any index-dependent assertions to unique-person order and role sets. Confirm six crew scenes, eight assignments, no missing role, no duplicate portrait scenes. Capture cover and all crew scenes at both desktop sizes, inspect actual typography and spacing with fonts loaded. Verify no regression to continuous flight, text motion, weather, audio, charts and arrival. Run lint/typecheck/build/motion/browser tests. Report actual results, visual evidence, exact commit and preview. Do not merge main or publish production without explicit owner approval. Original analytics repo read-only.