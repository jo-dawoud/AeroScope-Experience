import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { readingMinimums } from "../components/v3/journey.ts";

const [width, height] = (process.env.QA_VIEWPORT || "390x844").split("x").map(Number);
const fast = process.env.QA_DRIVE === "fast";
const url = process.env.TEST_URL || "http://127.0.0.1:3083";
const tag = `${width}x${height}-${fast ? "swipe" : "idle"}`;
const out = "qa/v9";
await mkdir(out, { recursive: true });
const expected = [...Object.keys(readingMinimums).filter(id => id !== "landing"),
  ...Array.from({ length: 6 }, (_, i) => `crew-${i}`), "landing"];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
});
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
try {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.locator("canvas[data-flight]").waitFor({ timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.locator("main").evaluate(el => el.classList.contains("mobile-flight")));
  await page.screenshot({ path: `${out}/${tag}-cover.jpg`, quality: 85 });
  await page.evaluate((fastDrive) => {
    const canvas = document.querySelector("canvas");
    const root = document.querySelector("main");
    window.v9Trace = [];
    window.v9Reveals = {};
    let prior;
    const gap = (a, b) => Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
    function sample() {
      const raw = canvas.dataset.flight;
      if (raw && raw !== prior) {
        prior = raw;
        const { story, aircraftBounds, distance, velocity, frameTime, visibleClouds } = JSON.parse(raw);
        const scene = document.getElementById(story.id);
        const opacity = Number(getComputedStyle(scene).opacity);
        const groups = scene.classList.contains("crew-v3") ? [...scene.querySelectorAll("[data-compose]")] : [scene];
        const rectangles = groups.map(node => node.getBoundingClientRect());
        const clearance = aircraftBounds ? Math.min(...rectangles.map(rect => gap(rect, aircraftBounds))) : null;
        const fits = rectangles.every(rect => rect.left >= -1 && rect.top >= -1 && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1);
        const footerGap = document.querySelector(".flight-foot")?.getBoundingClientRect().top -
          Math.max(...rectangles.map(rect => rect.bottom));
        if (story.phase === "hold" && story.fullyReadable && !window.v9Reveals[story.id]) {
          const reveal = [...scene.querySelectorAll("[data-word] > *, [data-code-line], [data-role], [data-detail], [data-portrait], [data-chart-label], [data-pin]")];
          window.v9Reveals[story.id] = {
            children: reveal.every(node => Number(getComputedStyle(node).opacity) >= 0.99),
            images: [...scene.querySelectorAll("img")].every(image => image.complete && image.naturalWidth > 0),
            numbers: [...scene.querySelectorAll("[data-number]")].every(node =>
              Number(node.textContent.replaceAll(",", "")) === Number(Number(node.dataset.number).toFixed(Number(node.dataset.decimal)))),
          };
        }
        window.v9Trace.push({ t: performance.now(), id: story.id, story, opacity, clearance, fits,
          hull: aircraftBounds, distance, velocity, frameTime, visibleClouds, footerGap,
          overflow: document.documentElement.scrollWidth - innerWidth });
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
    if (fastDrive) {
      const swipe = () => {
        const start = new Touch({ identifier: 1, target: root, clientX: innerWidth * 0.5, clientY: innerHeight * 0.68 });
        const end = new Touch({ identifier: 1, target: root, clientX: innerWidth * 0.5, clientY: innerHeight * 0.45 });
        root.dispatchEvent(new TouchEvent("touchstart", { touches: [start], changedTouches: [start], bubbles: true }));
        root.dispatchEvent(new TouchEvent("touchmove", { touches: [end], changedTouches: [end], bubbles: true, cancelable: true }));
        root.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: [end], bubbles: true }));
      };
      window.v9SwipeTimer = setInterval(swipe, 190);
      setTimeout(() => clearInterval(window.v9SwipeTimer), 50000);
    }
  }, fast);
  await page.getByRole("button", { name: "Explore muted", exact: true }).click();
  for (const id of ["departure", "normalize", "months", "crew-0", "landing"]) {
    await page.waitForFunction(id => {
      const { story } = JSON.parse(document.querySelector("canvas").dataset.flight);
      return story.id === id && story.fullyReadable && story.readable >= (id === "landing" ? 1.5 : 0.5);
    }, id, { timeout: 195000, polling: 150 });
    await page.screenshot({ path: `${out}/${tag}-${id}.jpg`, quality: 85 });
  }
  await page.screenshot({ path: `${out}/${tag}-final.jpg`, quality: 85 });
  const { frames, reveals } = await page.evaluate(() => ({ frames: window.v9Trace, reveals: window.v9Reveals }));
  const visible = [...new Set(frames.filter(f => f.opacity > 0.014).map(f => f.id))];
  assert.deepEqual(visible, expected);
  assert.deepEqual(errors, []);
  const result = { viewport: `${width}x${height}`, drive: fast ? "swipe" : "idle",
    totalSeconds: (frames.at(-1).t - frames[0].t) / 1000,
    peakSpeed: Math.max(...frames.map(f => f.velocity)),
    frameTimeP95Ms: 1000 * frames.map(f => f.frameTime).filter(Number.isFinite).sort((a,b) => a-b)[Math.floor(frames.length * .95)],
    peakOverflow: Math.max(...frames.map(f => f.overflow)),
    sceneCount: visible.length, scenes: {}, errors };
  const footerFailures = new Map();
  for (const [i, f] of frames.entries()) {
    if (f.opacity <= 0.014) continue;
    assert.ok(f.hull && f.clearance > 0, `${tag} ${f.id} ${f.story.phase}: clearance=${f.clearance}`);
    if (f.story.fullyReadable) assert.ok(f.fits, `${tag} ${f.id} readable content exceeds the viewport`);
    if (f.story.fullyReadable && f.footerGap <= 4)
      footerFailures.set(f.id, Math.min(footerFailures.get(f.id) ?? Infinity, f.footerGap));
    const minimum = f.id.startsWith("crew-") ? [5, 4, 4, 4, 3.5, 3.5][Number(f.id.slice(5))] : readingMinimums[f.id];
    const row = result.scenes[f.id] ??= { minimum, actual: 0, credited: 0, minimumClearance: Infinity, minimumFooterGap: Infinity, distanceWhileReadable: 0 };
    row.minimumClearance = Math.min(row.minimumClearance, f.clearance);
    if (f.story.fullyReadable) row.minimumFooterGap = Math.min(row.minimumFooterGap, f.footerGap);
    row.credited = Math.max(row.credited, f.story.readable);
    const prior = frames[i-1];
    if (prior?.id === f.id && prior.story.phase === "hold" && f.story.phase === "hold" &&
      prior.story.fullyReadable && f.story.fullyReadable) {
      row.actual += (f.t - prior.t) / 1000;
      row.distanceWhileReadable += Math.abs(f.distance - prior.distance);
    }
  }
  for (const id of expected) {
    const row = result.scenes[id];
    assert.ok(row && reveals[id]?.children && reveals[id]?.images && reveals[id]?.numbers, `${id} reveal ${JSON.stringify(reveals[id])}`);
    assert.ok(row.distanceWhileReadable > 0, `${id} aircraft kept moving`);
    if (row.minimum !== null) {
      assert.ok(row.credited >= row.minimum, `${id} credited ${row.credited} < ${row.minimum}`);
      assert.ok(row.actual + 0.12 >= row.minimum, `${id} measured ${row.actual} < ${row.minimum}`);
    }
  }
  assert.ok(result.peakOverflow <= 1, `Horizontal overflow ${result.peakOverflow}`);
  assert.ok(fast ? result.peakSpeed > 100 : result.peakSpeed <= 24, `Speed ${result.peakSpeed}`);
  let blankStart = null, longestBlank = 0, shown = false;
  for (const frame of frames) {
    if (frame.opacity < 0.05) {
      if (shown) blankStart ??= frame.t;
    } else {
      shown = true;
      if (blankStart !== null) longestBlank = Math.max(longestBlank, (frame.t-blankStart)/1000);
      blankStart = null;
    }
  }
  result.longestBlankSeconds = longestBlank;
  assert.ok(longestBlank < 1.5, `Blank flight ${longestBlank}s`);
  result.footerFailures = Object.fromEntries(footerFailures);
  await writeFile(`${out}/${tag}.json`, JSON.stringify(result, null, 2));
  assert.equal(footerFailures.size, 0, `Footer overlap: ${JSON.stringify(result.footerFailures)}`);
  console.log(`${tag}: ${result.sceneCount} scenes, ${result.totalSeconds.toFixed(1)}s, peak speed ${result.peakSpeed.toFixed(1)}, p95 frame ${result.frameTimeP95Ms?.toFixed(1)}ms`);
} finally {
  await browser.close();
}
