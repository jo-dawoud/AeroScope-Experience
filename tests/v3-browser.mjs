import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.TEST_URL || "http://127.0.0.1:3000";
const out = "qa/v3";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const errors = [],
  report = { viewports: [], motion: {}, frames: [] };
const selectors = {
  flight: "canvas[data-flight]",
  rail: "input[aria-label='Flight progress']",
};
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let passed = 0;
function check(value, message) {
  assert.ok(value, message);
  passed++;
}
const read = (page) =>
  page
    .locator(selectors.flight)
    .evaluate((el) => JSON.parse(el.dataset.flight));
const wait = async (page, condition, arg, timeout = 24000) =>
  page.waitForFunction(condition, arg, { timeout });
async function seek(page, u) {
  const current = await read(page);
  if (Math.abs(current.progress - u) < 0.004 && Math.abs(current.velocity) < 70)
    return;
  const rail = page.locator(selectors.rail);
  await rail.evaluate((el, target) => {
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set;
    setValue.call(el, String(Math.round(target * 1000)));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, u);
  try {
    await wait(
      page,
      (target) => {
        const sample = JSON.parse(
          document.querySelector("canvas").dataset.flight,
        );
        return (
          Math.abs(sample.progress - target) < 0.004 &&
          Math.abs(sample.velocity) < 70
        );
      },
      u,
    );
  } catch (error) {
    throw new Error(
      "Could not reach " +
        u +
        " from " +
        current.progress +
        "; current " +
        (await read(page)).progress,
      { cause: error },
    );
  }
}
async function capture(page, name) {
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
    await page.goto(base);
    await page.getByRole("button", { name: "Explore", exact: true }).waitFor();
    await page.locator(selectors.flight).waitFor();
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
      const prior = await read(page);
      for (let i = 0; i < 5; i++) {
        await page.mouse.wheel(0, -180);
        await delay(72);
      }
      await delay(650);
      report.motion.reverse = await read(page);
      check(
        report.motion.reverse.distance < prior.distance,
        "Negative wheel travels backward along the route",
      );
    }
    check(
      start.alignment > 0.98 && start.chase < 0,
      "Nose is tangent-aligned and camera follows behind",
    );
    const scenes = [
      [0.017, "departure"],
      [0.067, "right"],
      [0.115, "left"],
      [0.273, "scale"],
      [0.347, "storm"],
      [0.391, "cloud"],
      [0.41, "pipeline"],
      [0.478, "ring"],
      [0.531, "line"],
      [0.583, "bars"],
      [0.637, "disruptions"],
      [0.743, "leadership"],
      [0.833, "team"],
      [0.999, "arrival"],
    ];
    const headings = [];
    // Exercise the real slider with keyboard as well as deterministic value events below.
    await page.locator(selectors.rail).focus();
    await page.keyboard.press("ArrowRight");
    await page.locator(selectors.rail).blur();
    for (const [u, name] of scenes) {
      await seek(page, u);
      const state = await read(page);
      headings.push(state.heading);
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
        weights: state.weights,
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
      Math.min(...headings) < -0.12 && Math.max(...headings) > 0.12,
      "Heading changes in both directions",
    );
    check(
      (await page.locator("a.arrival-qr").getAttribute("href")) ===
        "https://github.com/jo-dawoud/Depi_Final_Project",
      "Final source link matches QR",
    );
    await seek(page, 0.559);
    const partial = await page
      .locator("#carriers [data-bar='0']")
      .evaluate((el) => getComputedStyle(el).transform);
    await seek(page, 0.585);
    const full = await page
      .locator("#carriers [data-bar='0']")
      .evaluate((el) => getComputedStyle(el).transform);
    await seek(page, 0.559);
    const restored = await page
      .locator("#carriers [data-bar='0']")
      .evaluate((el) => getComputedStyle(el).transform);
    check(
      partial !== full && restored !== full,
      "Carrier bars increase and restore partial geometry on reverse",
    );
    await page.getByRole("button", { name: "PAUSE", exact: true }).click();
    const stopped = await read(page);
    await delay(400);
    check(
      (await read(page)).distance === stopped.distance,
      "Pause freezes travel",
    );
    await page.getByRole("button", { name: "RESUME", exact: true }).click();
    await page.getByRole("button", { name: "EVIDENCE & SOURCES" }).click();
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
    await wait(
      page,
      () =>
        JSON.parse(document.querySelector("canvas").dataset.flight).progress <
        0.035,
    );
    await page.setViewportSize({ width: width - 30, height });
    check(
      await page.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
      "No horizontal overflow after resize",
    );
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
