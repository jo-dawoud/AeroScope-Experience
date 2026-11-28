import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { readingMinimums } from "../components/v3/journey.ts";

const width = Number(process.env.QA_WIDTH || 1366);
const height = ({ 1920: 1080, 1536: 864, 1280: 720 })[width] ?? 768;
const fast = process.env.QA_DRIVE === "fast";
const name = `${width}-${fast ? "fast" : "idle"}`;
const out = "qa/v8";
await mkdir(out, { recursive: true });
const expected = Object.keys(readingMinimums).filter((id) => id !== "landing");
expected.push(...Array.from({ length: 6 }, (_, i) => `crew-${i}`), "landing");
let browser;
let frames, details, errors = [];
try {
  if (process.env.QA_REUSE === "1") {
    frames = JSON.parse(await readFile(`${out}/${name}-frames.json`, "utf8"));
    ({ details, errors } = JSON.parse(await readFile(`${out}/${name}-reveal.json`, "utf8")));
  } else {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
      args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
    });
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(process.env.TEST_URL || "http://127.0.0.1:3000", { waitUntil: "domcontentloaded" });
    await page.locator("canvas[data-flight]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate((accelerate) => {
      const canvas = document.querySelector("canvas");
      const root = document.querySelector("main");
      const traced = window.flightTrace = [];
      const details = window.revealed = {};
      let previous;
      const gap = (a, b) => Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
      function capture() {
        const raw = canvas.dataset.flight;
        if (raw && raw !== previous) {
          previous = raw;
          const { story, aircraftBounds, distance, velocity, alignment, chase, frameTime, storm, finish, length } = JSON.parse(raw);
          const el = document.getElementById(story.id);
          const opacity = getComputedStyle(root.querySelector(".world-typography")).visibility === "hidden"
            ? 0 : Number(getComputedStyle(el).opacity);
          let separation = null;
          let fits = true;
          if (opacity > 0.014 && aircraftBounds) {
            const groups = el.classList.contains("crew-v3") ? [...el.querySelectorAll("[data-compose]")] : [el];
            for (const group of groups) {
              const box = group.getBoundingClientRect();
              separation = Math.min(separation ?? Infinity, gap(box, aircraftBounds));
              fits &&= box.left >= -1 && box.top >= 0 && box.right <= innerWidth + 1 && box.bottom <= innerHeight;
            }
          }
          if (story.phase === "hold" && opacity >= 0.9 && !details[story.id]) {
            const reveal = [...el.querySelectorAll("[data-word] > *, [data-code-line], [data-role], [data-detail], [data-portrait], [data-chart-label], [data-pin]")];
            details[story.id] = {
              revealed: reveal.every((node) => {
                const style = getComputedStyle(node);
                return Number(style.opacity) >= 0.99 && !/\b[1-9][\d.]*%/.test(style.clipPath);
              }),
              numbersFinal: [...el.querySelectorAll("[data-number]")].every((node) => {
                const expected = Number(Number(node.dataset.number).toFixed(Number(node.dataset.decimal)));
                return Number(node.textContent.replaceAll(",", "")) === expected;
              }),
              barsFinal: [...el.querySelectorAll("[data-bar]")].every((node) => {
                const matrix = getComputedStyle(node).transform;
                return matrix === "none" || new DOMMatrixReadOnly(matrix).a >= 0.99;
              }),
              trend: el.querySelector("[data-trend]")?.getAttribute("stroke-dasharray") ?? null,
              arc: el.querySelector("[data-arc]")?.getAttribute("stroke-dasharray") ?? null,
              images: [...el.querySelectorAll("img")].every((image) => image.complete && image.naturalWidth > 0),
            };
          }
          traced.push({ t: performance.now(), story, opacity, separation, fits, distance, velocity, alignment, chase, frameTime, storm, finish, length, hull: Boolean(aircraftBounds) });
        }
        requestAnimationFrame(capture);
      }
      requestAnimationFrame(capture);
      if (accelerate) {
        function start() {
          const timer = setInterval(() => root.dispatchEvent(new WheelEvent("wheel", { deltaY: 210, cancelable: true, bubbles: true })), 140);
          setTimeout(() => clearInterval(timer), 58000);
        }
        root.querySelector(".silent-v3").addEventListener("click", start, { once: true });
      }
    }, fast);
    await page.getByRole("button", { name: "Explore muted", exact: true }).click();
    for (const id of ["departure", "normalize", "months", "crew-0", "crew-3", "landing"]) {
      await page.waitForFunction((id) => {
        const state = JSON.parse(document.querySelector("canvas").dataset.flight).story;
        return state.id === id && state.fullyReadable && state.readable >= (id === "landing" ? 2.5 : 0.65);
      }, id, { timeout: 220000, polling: 150 });
      if (process.env.QA_NO_SCREENSHOTS !== "1")
        await page.screenshot({ path: `${out}/${name}-${id}.jpg`, quality: 90 });
    }
    ({ frames, details } = await page.evaluate(() => ({ frames: window.flightTrace, details: window.revealed })));
    await writeFile(`${out}/${name}-frames.json`, JSON.stringify(frames));
    await writeFile(`${out}/${name}-reveal.json`, JSON.stringify({ details, errors }, null, 2));
  }
  assert.deepEqual([...new Set(frames.filter((frame) => frame.opacity > 0.014).map((frame) => frame.story.id))], expected);
  assert.deepEqual(errors, []);
  const result = { width, height, drive: fast ? "fast" : "idle", sampleCount: frames.length, maximumSpeed: 0, endDistance: frames.at(-1).distance, details, scenes: {} };
  let highestDistance = 0;
  for (const [i, current] of frames.entries()) {
    const { story, opacity, separation, fits, velocity, distance, hull } = current;
    highestDistance = Math.max(highestDistance, distance);
    result.maximumSpeed = Math.max(result.maximumSpeed, velocity);
    if (story.id !== "landing") assert.ok(current.finish < 0.005, "Arrival light waits for its own cue");
    if (opacity <= 0.014) continue;
    assert.ok(hull && separation > 0 && fits, `${name} geometry ${story.id} ${JSON.stringify({ separation, fits, phase: story.phase, opacity })}`);
    assert.ok(current.alignment > 0.98 && current.chase < 0, "Rear camera and tangent orient the licensed A350");
    const minimum = story.id.startsWith("crew-") ? [5, 4, 4, 4, 3.5, 3.5][Number(story.id.slice(5))] : readingMinimums[story.id];
    assert.equal(story.required, minimum);
    const row = (result.scenes[story.id] ??= { minimum, credited: 0, actual: 0, clearance: Infinity, visibleDistance: 0, reveal: false });
    row.credited = Math.max(row.credited, story.readable);
    row.clearance = Math.min(row.clearance, separation);
    const exitBoundary = story.phase === "exit" && story.exit === 0;
    if ((story.phase === "hold" || exitBoundary) && opacity >= 0.9 && story.complete && story.fits && story.mediaReady) {
      row.reveal = true;
      // The last held render stays on screen until the zero-progress exit frame.
      // Include that interval before the exit starts changing opacity or geometry.
      const previous = frames[i - 1];
      if (previous?.story.id === story.id && previous.story.phase === "hold" && previous.opacity >= 0.9 && previous.story.complete && previous.story.fits && previous.story.mediaReady && previous.separation > 0) {
        row.actual += (current.t - previous.t) / 1000;
        row.visibleDistance += Math.abs(distance - previous.distance);
      }
    }
  }
  for (const id of expected) {
    const row = result.scenes[id];
    const detail = details[id];
    assert.ok(detail?.revealed && detail.numbersFinal && detail.barsFinal && detail.images, `${id}: ${JSON.stringify(detail)}`);
    if (id === "months") assert.equal(detail.trend, "1 1");
    if (id === "punctuality") assert.equal(detail.arc, "81.39 100");
    assert.ok(row?.reveal && row.visibleDistance > 10, `${id} reads while the aircraft moves`);
    if (row.minimum !== null) {
      assert.ok(row.credited >= row.minimum, `${id} credited ${row.credited} (${name})`);
      assert.ok(row.actual + 0.04 >= row.minimum, `${id} measured ${row.actual} (${name})`);
    }
  }
  assert.ok(frames.some((f) => f.story.id === "audit" && f.storm > 0.85), "Storm tracks the raw-data scene");
  assert.ok(frames.some((f) => f.story.id === "processed" && f.storm < 0.05), "The sky clears as the processed data appears");
  if (fast) {
    assert.ok(result.maximumSpeed > 152 && highestDistance > frames[0].length, "Sustained input flies through the original route into the continuous extension");
    assert.ok(Math.abs(frames.at(-1).velocity - 23) < 0.2, "Releasing input returns the aircraft to idle");
  } else assert.equal(result.maximumSpeed, 23);
  result.totalSeconds = (frames.at(-1).t - frames[0].t) / 1000;
  result.arrivalSeconds = (frames.find((frame) => frame.story.id === "landing").t - frames[0].t) / 1000;
  result.longestBlankSeconds = (() => {
    let start = null, longest = 0;
    let hasShownContent = false;
    for (const frame of frames) {
      if (frame.opacity < 0.05) {
        if (hasShownContent) start ??= frame.t;
      } else {
        hasShownContent = true;
        if (start !== null) { longest = Math.max(longest, (frame.t - start) / 1000); start = null; }
      }
    }
    return longest;
  })();
  assert.ok(result.longestBlankSeconds < 1.5, `Long blank flight ${result.longestBlankSeconds.toFixed(2)}s`);
  await writeFile(`${out}/${name}.json`, JSON.stringify(result, null, 2));
  console.log(`${name}: ${expected.length} scenes, ${frames.length} samples, ${result.totalSeconds.toFixed(1)}s, end distance ${result.endDistance.toFixed(1)}, peak speed ${result.maximumSpeed.toFixed(1)}`);
} finally {
  await browser?.close();
}
