import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import {
  pythonNormalize,
  pythonValidate,
  pythonEda,
  sqlCounts,
  sqlRate,
} from "../components/v3/excerpts.ts";
import jsQR from "jsqr";
const team = JSON.parse(await readFile("data/team.json", "utf8"));
const reference = JSON.parse(
  await readFile("data/reference-results.json", "utf8"),
);

const base = process.env.TEST_URL || "http://127.0.0.1:3000";
const out = "qa/v7";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const errors = [],
  report = { viewports: [], motion: {}, frames: [] };
const selectors = {
  flight: "canvas[data-flight]",
  rail: "input[aria-label='Story progress']",
};
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let passed = 0;
const crewOrder = [
  "youssef-abdelrahman",
  "ahmed-farag",
  "abdelaziz-keshk",
  "youssef-ghoniem",
  "khaled-kenawy",
  "ahmed-hany",
];
const assignments = team.scenes.flatMap(({ leader, contributors }) => [leader, ...contributors]);
function check(value, message) {
  assert.ok(value, message);
  passed++;
}
for (const [file, lines] of [
  ["python-cleaning.py", [...pythonNormalize, ...pythonValidate]],
  ["python-eda.py", pythonEda],
  ["sql-kpi.sql", [...sqlCounts, ...sqlRate]],
]) {
  const source = (await readFile("references/code/" + file, "utf8"))
    .split("\n")
    .map((line) => line.trim());
  check(
    lines.every((line) => source.includes(line)),
    file + " source excerpts are verbatim",
  );
}
const read = (page) =>
  page
    .locator(selectors.flight)
    .evaluate((el) => JSON.parse(el.dataset.flight));
const wait = async (page, condition, arg, timeout = 24000) =>
  page.waitForFunction(condition, arg, { timeout });
async function seek(page, id, phase = "hold", reset = false) {
  const accents = await page.locator(selectors.rail).evaluate((rail, { id, phase, reset }) => {
    const canvas = document.querySelector("canvas");
    const control = (text) => [...document.querySelectorAll(".controls-v3 button")].find((button) => button.textContent === text);
    const current = JSON.parse(canvas.dataset.flight);
    if (window.snapshotPaused) {
      control("RESUME")?.click();
      window.snapshotPaused = false;
    }
    // A browser can pass an entire short transition between automation calls.
    // Park the actual rendered frame with the same Pause control as a visitor.
    if (phase !== "hold") {
      const snapshot = () => {
        const { story } = JSON.parse(canvas.dataset.flight);
        if (story.id === id && story.phase === phase && story.opacity > 0.06) {
          control("PAUSE")?.click();
          window.snapshotPaused = true;
        } else requestAnimationFrame(snapshot);
      };
      requestAnimationFrame(snapshot);
    }
    const select = current.story.id !== id || reset ||
      (phase === "enter" && current.story.phase !== "enter") ||
      (current.story.phase === "exit" && phase !== "exit");
    if (select) {
      const index = [...document.querySelectorAll(".world-typography .landmark")].findIndex((element) => element.id === id);
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      const moveThumb = (scene) => {
        set.call(rail, String(scene));
        rail.dispatchEvent(new Event("input", { bubbles: true }));
      };
      if (Number(rail.value) === index) moveThumb(index === 0 ? 1 : index - 1);
      moveThumb(index);
    }
    return current.audio?.accents;
  }, { id, phase, reset });
  try {
    await wait(page, ({ id, phase }) => {
      const { story } = JSON.parse(document.querySelector("canvas").dataset.flight);
      if (story.id !== id || story.phase !== phase) return false;
      return phase === "hold" ? story.fullyReadable : window.snapshotPaused;
    }, { id, phase }, 42000);
  } catch (error) {
    throw new Error(`Could not capture ${id}/${phase}. Current scene: ${JSON.stringify((await read(page)).story)}`, { cause: error });
  }
  return accents;
}
async function capture(page, name) {
  if (process.env.QA_NO_SCREENSHOTS === "1") return;
  await page.screenshot({
    path: `${out}/${name}.jpg`,
    quality: 90,
    timeout: 30000,
  });
}

try {
  for (const [width, height] of [
    [1366, 768],
    [1920, 1080],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("response", (r) => {
      if (r.url().startsWith(base) && r.status() >= 400)
        errors.push(r.status() + " " + r.url());
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Explore", exact: true }).waitFor();
    await page.locator(selectors.flight).waitFor();
    await page.evaluate(() => document.fonts.ready);
    check((await read(page)).model === "A350", "Licensed aircraft loaded");
    check((await read(page)).audio === null, "No unprompted soundtrack");
    await capture(page, width + "-cover");
    await page.getByRole("button", { name: "Explore", exact: true }).click();
    if (width === 1366) {
      await delay(450);
      await capture(page, width + "-entrance");
    }
    await page.locator(".cover-v3").waitFor({ state: "detached" });
    await wait(
      page,
      () =>
        JSON.parse(document.querySelector("canvas").dataset.flight).audio
          ?.loaded === 3,
    );
    check(
      (await read(page)).audio.running,
      "Explore unlocked AudioContext and decoded all three clips",
    );
    if (width === 1366) {
      await seek(page, "departure");
      const initial = await seek(page, "normalize");
      check(
        (await read(page)).audio.accents === initial,
        "Fast seek suppresses sound accents",
      );
      await page.waitForFunction(
        (initial) => JSON.parse(document.querySelector("canvas").dataset.flight).audio.accents > initial,
        initial,
        { timeout: 30000 },
      );
      check(
        (await read(page)).audio.accents > initial,
        "A natural landmark transition triggers an audio accent",
      );
      await seek(page, "departure");
      await wait(page, () => Math.abs(JSON.parse(document.querySelector("canvas").dataset.flight).velocity - 23) < 0.2);
    }
    await page.getByRole("button", { name: "Mute ambience" }).click();
    check(
      (await page
        .getByRole("button", { name: "Enable ambience" })
        .getAttribute("aria-pressed")) === "false",
      "Mute takes effect immediately",
    );
    const start = await read(page);
    if (width === 1366) {
      const t0 = Date.now();
      for (const seconds of [0, 1, 3, 5]) {
        await delay(Math.max(0, seconds * 1000 - (Date.now() - t0)));
        await capture(page, width + "-idle-" + seconds);
        report.motion["idle" + seconds] = await read(page);
      }
      check(
        report.motion.idle5.distance - report.motion.idle0.distance > 32,
        "Nonzero displacement during untouched flight",
      );
      for (let i = 0; i < 4; i++) {
        await page.mouse.wheel(0, 23);
        await delay(85);
      }
      report.motion.slow = await read(page);
      await delay(1250);
      for (let i = 0; i < 6; i++) {
        await page.mouse.wheel(0, 220);
        await delay(74);
      }
      report.motion.fast = await read(page);
      await capture(page, width + "-fast");
      await delay(1550);
      report.motion.decay = await read(page);
      await capture(page, width + "-decay");
      await delay(1900);
      report.motion.settled = await read(page);
      check(
        report.motion.fast.velocity > report.motion.slow.velocity + 20,
        "Fast scroll adds more speed",
      );
      check(
        report.motion.decay.velocity > 20 &&
          report.motion.decay.velocity < report.motion.fast.velocity,
        "Velocity decays gradually",
      );
      check(
        Math.abs(report.motion.settled.velocity - 23) < 14,
        "Speed returns to forward idle",
      );
      await seek(page, "crew-0");
      for (let i = 0; i < 5; i++) {
        await page.mouse.wheel(0, -180);
        await delay(72);
      }
      await wait(page, () => JSON.parse(document.querySelector("canvas").dataset.flight).velocity < -5);
      const prior = await read(page);
      await wait(page, (distance) => JSON.parse(document.querySelector("canvas").dataset.flight).distance < distance - 1, prior.distance);
      report.motion.reverse = await read(page);
      check(
        report.motion.reverse.distance < prior.distance,
        "Negative wheel travels backward along the route",
      );
      check(prior.velocity < -5, "Reverse keeps signed aircraft velocity independent of the narrative cursor");
    }
    check(
      start.alignment > 0.98 && start.chase < 0,
      "Nose is tangent-aligned and camera follows behind",
    );
    check(
      start.length / 6775.939269880465 > 1.2 &&
        start.length / 6775.939269880465 < 1.3,
      "Actual flight path extends 20–30%",
    );
    const scenes = [
      ["departure", "departure"],
      ["q-a", "right-approach", "enter"],
      ["q-a", "right"],
      ["q-a", "right-exit", "exit"],
      ["q-b", "left-approach", "enter"],
      ["q-b", "left"],
      ["q-b", "left-exit", "exit"],
      ["scale", "scale"],
      ["audit", "storm"],
      ["normalize", "python"],
      ["validate", "validation"],
      ["processed", "clear"],
      ["sql", "sql"],
      ["sql-rate", "sql-rate"],
      ["punctuality", "ring"],
      ["months", "line"],
      ["carriers", "bars"],
      ["cancellations", "cancellations"],
      ["disruptions", "disruptions"],
      ...crewOrder.map((_, i) => [`crew-${i}`, `crew-${i}`]),
      ["landing", "arrival"],
    ];
    const headings = [];
    check(
      JSON.stringify(await page.locator(".crew-v3 [data-person]").evaluateAll((elements) => elements.map((el) => el.dataset.person))) === JSON.stringify(crewOrder),
      "Six unique crew scenes in presentation order",
    );
    check(await page.locator(".crew-role").count() === 8, "All eight roles rendered");
    // Exercise the real slider with keyboard as well as deterministic value events below.
    await page.locator(selectors.rail).focus();
    await page.keyboard.press("ArrowRight");
    await page.locator(selectors.rail).blur();
    for (const [id, name, phase = "hold"] of scenes) {
      await seek(page, id, phase);
      if (name === "storm" || name === "clear") await wait(page, (storm) => {
        const { storm: blend } = JSON.parse(document.querySelector("canvas").dataset.flight);
        return storm ? blend > 0.8 : blend < 0.05;
      }, name === "storm");
      if (name === "storm" || name === "clear") await seek(page, id, phase, true);
      await page.evaluate(() => {
        if (!window.snapshotPaused) {
          [...document.querySelectorAll(".controls-v3 button")].find((button) => button.textContent === "PAUSE")?.click();
          window.snapshotPaused = true;
        }
      });
      const state = await read(page);
      headings.push(state.heading);
      const pose = state.landmarks.find((entry) => entry.id === id);
      check(
        pose && pose.weight > 0.03,
        name + " has visible, initialized pose",
      );
      check(
        state.aircraftBounds && pose.clearance > 0 &&
          Number.isFinite(pose.x) && Number.isFinite(pose.y),
        name + " projection is finite and in front of near plane",
      );
      if (!id.startsWith("crew") && pose.weight > 0.4) {
        const bounds = await page.locator("#" + id).boundingBox();
        const center = (pose.x / 100) * width;
        check(
          bounds.x >= -1 &&
            bounds.x + bounds.width <= width + 1 &&
            (center < width * 0.34 || center > width * 0.66),
          name + " fits its side zone",
        );
      }
      if (name === "storm" || name === "clear") report.motion[name] = state;
      if (id.startsWith("crew")) {
        const person = crewOrder[Number(id.slice(5))];
        const expected = team.people.find(
          (entry) => entry.id === person,
        );
        const portrait = await page
          .locator("#" + id + " img")
          .evaluate(async (el) => {
            await el.decode();
            return {
              src: el.getAttribute("src"),
              w: el.naturalWidth,
              h: el.naturalHeight,
            };
          });
        check(
          portrait.src === expected.image &&
            portrait.w === 900 &&
            portrait.h === 1200,
          id + " owner portrait loaded",
        );
        check(
          JSON.stringify(await page.locator("#" + id + " .crew-role").allTextContents()) ===
            JSON.stringify(assignments.filter((role) => role.person === person).map(({ role }) => role)),
          id + " assignments retained",
        );
      }
      check(
        state.alignment > 0.98 && state.chase < 0,
        name + " orientation and chase camera",
      );
      await capture(page, width + "-" + name);
      report.frames.push({
        width,
        name,
        progress: state.progress,
        heading: state.heading,
        quality: state.quality,
        frameTime: state.frameTime,
        landmarks: state.landmarks,
      });
      if (name === "ring")
        check(
          (await page
            .locator("#punctuality [data-arc]")
            .getAttribute("stroke-dasharray")) === "81.39 100",
          "Ring at exact reference numerator",
        );
      if (name === "line")
        check(
          (await page
            .locator("#months [data-trend]")
            .getAttribute("stroke-dasharray")) === "1 1",
          "Month chart fully drawn at hold",
        );
    }
    check(
      report.motion.storm.storm > 0.8 && report.motion.clear.storm < 0.05,
      "Cloud and sound weather envelope clears by processed data",
    );
    check(
      (await page.locator("#cancellations dd").allTextContents()).every(
        (text, i) =>
          text.includes(reference.cancellation_reasons[i].share_pct.toFixed(2)),
      ),
      "Cancellation shares match the supplied snapshot",
    );
    const qr = await page.locator(".arrival-qr img").evaluate(async (image) => {
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 390;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0, 390, 390);
      return Array.from(ctx.getImageData(0, 0, 390, 390).data);
    });
    check(
      jsQR(new Uint8ClampedArray(qr), 390, 390)?.data ===
        "https://github.com/jo-dawoud/Depi_Final_Project",
      "QR decodes to source repository",
    );
    check(
      Math.min(...headings) < -0.12 && Math.max(...headings) > 0.12,
      "Heading changes in both directions",
    );
    check(
      (await page.locator("a.arrival-qr").getAttribute("href")) ===
        "https://github.com/jo-dawoud/Depi_Final_Project",
      "Final source link matches QR",
    );
    await seek(page, "carriers", "enter", true);
    const partial = await page
      .locator("#carriers [data-bar='0']")
      .evaluate((el) => getComputedStyle(el).transform);
    const firstRevision = (await read(page)).story.revision;
    await seek(page, "carriers");
    const full = await page
      .locator("#carriers [data-bar='0']")
      .evaluate((el) => getComputedStyle(el).transform);
    await seek(page, "carriers", "enter", true);
    const restored = await page
      .locator("#carriers [data-bar='0']")
      .evaluate((el) => getComputedStyle(el).transform);
    const barScale = (transform) => transform === "none" ? 1 : Number(transform.match(/^matrix\(([^,]+)/)?.[1]);
    check(
      barScale(full) >= 0.99 &&
        (await read(page)).story.revision > firstRevision &&
        barScale(partial) <= 1 && barScale(restored) <= 1,
      "Carrier bars finish on hold and explicit selection restarts their cue",
    );
    await seek(page, "crew-0");
    await page.getByRole("button", { name: "PAUSE", exact: true }).click();
    const stopped = await read(page);
    await delay(400);
    check(
      (await read(page)).distance === stopped.distance && (await read(page)).story.readable === stopped.story.readable,
      "Pause freezes travel and readable time",
    );
    await page.getByRole("button", { name: "RESUME", exact: true }).click();
    await wait(page, (elapsed) => JSON.parse(document.querySelector("canvas").dataset.flight).story.readable > elapsed, stopped.story.readable);
    check((await read(page)).distance !== stopped.distance, "Resume advances both clocks");
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const hidden = await read(page);
    await delay(800);
    const stillHidden = await read(page);
    check(stillHidden.distance === hidden.distance && stillHidden.story.readable === hidden.story.readable, "Hidden tab freezes both clocks");
    const firstVisibleCredit = await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      const before = JSON.parse(canvas.dataset.flight).story.readable;
      Reflect.deleteProperty(document, "hidden");
      document.dispatchEvent(new Event("visibilitychange"));
      return new Promise((resolve) => {
        const frame = () => {
          const current = JSON.parse(canvas.dataset.flight).story.readable;
          if (current > before) resolve(current - before);
          else requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
    });
    check(firstVisibleCredit <= 0.30001, "Visibility restoration does not credit hidden time");
    await page.getByRole("button", { name: "EVIDENCE & SOURCES" }).click();
    const modal = await read(page);
    await delay(360);
    check((await read(page)).story.readable === modal.story.readable, "Evidence pauses the reading clock");
    check(
      (await page.locator("dialog details").count()) === 8,
      "All eight questions remain available",
    );
    await page.keyboard.press("Escape");
    check(
      !(await page.locator("dialog").isVisible()),
      "Escape closes evidence",
    );
    await page.getByRole("button", { name: "FLIGHT PLAN" }).click();
    await page.getByRole("button", { name: /01 Departure/ }).click();
    await wait(page, () => {
      const { story } = JSON.parse(document.querySelector("canvas").dataset.flight);
      return story.id === "departure" && story.phase === "hold";
    });
    check((await read(page)).story.readable < 2, "Explicit chapter selection restarts at its selected cue");
    await page.setViewportSize({ width: width - 30, height });
    check(
      await page.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
      "No horizontal overflow after resize",
    );
    await seek(page, "landing");
    const credits = await read(page);
    await delay(1000);
    check((await read(page)).story.id === "landing" && (await read(page)).distance !== credits.distance, "Credits remain while the plane continues in flight");
    await page.getByRole("button", { name: /Replay flight/i }).click();
    await wait(page, () => {
      const { story, distance, audio } = JSON.parse(document.querySelector("canvas").dataset.flight);
      return story.id === "departure" && story.readable === 0 && distance < 80 && audio.accents === 0;
    });
    check(true, "Replay resets flight, reading and ambience state");
    report.viewports.push([width, height]);
    await page.close();
  }
  const simple = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await simple.goto(base);
  await simple
    .getByRole("button", { name: "Explore muted", exact: true })
    .click();
  check(
    (await simple.locator("main.static-flight.is-open").count()) === 1,
    "Readable reduced-motion fallback",
  );
  check(
    (await simple.locator("#scale [data-number]").textContent()) ===
      "5,819,079",
    "Exact data preserved in fallback",
  );
  check(
    await simple.evaluate(
      () => document.documentElement.scrollWidth === innerWidth,
    ),
    "Fallback fits mobile width",
  );
  const noGpu = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  await noGpu.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind.startsWith("webgl") ? null : get.call(this, kind, ...args);
    };
  });
  await noGpu.goto(base);
  await noGpu
    .getByRole("button", { name: "Explore muted", exact: true })
    .click();
  check(
    (await noGpu.locator("main.static-flight.is-open").count()) === 1,
    "WebGL denial presents the readable fallback",
  );
  await noGpu.close();
  check(errors.length === 0, errors.join("\n"));
  console.log(`${passed} checks passed`);
} finally {
  await writeFile(
    out + "/motion.json",
    JSON.stringify({ ...report, passed, errors }, null, 2),
  );
  await browser.close();
}
