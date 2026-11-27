import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const base = process.env.TEST_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const dir = "qa/v2";
await mkdir(dir, { recursive: true });
let assertions = 0;
function check(ok, message) {
  assert.ok(ok, message);
  assertions++;
}
const problems = [];
try {
  for (const [width, height] of [
    [1366, 768],
    [1920, 1080],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400 && r.url().startsWith(base))
        problems.push(r.status() + " " + r.url());
    });
    await page.addInitScript(() => {
      const NativeAudio = window.Audio;
      window.testAudio = [];
      window.Audio = function (...args) {
        const track = new NativeAudio(...args);
        window.testAudio.push(track);
        return track;
      };
    });
    await page.goto(base);
    await page.waitForFunction(
      () => document.querySelector("canvas")?.dataset.camera,
      {},
      { timeout: 15000 },
    );
    await page.screenshot({ path: `${dir}/${width}-cover.jpg` });
    check(
      await page
        .getByRole("button", { name: "Explore muted", exact: true })
        .isVisible(),
      "Stand-alone cover",
    );
    check(
      await page.evaluate(() => window.testAudio.length === 0),
      "No audio before gesture",
    );
    await page.getByRole("button", { name: "Explore", exact: true }).click();
    await page.locator(".cover").waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Mute sound" }).waitFor();
    check(
      (await page
        .getByRole("button", { name: "Mute sound" })
        .getAttribute("aria-pressed")) === "true",
      "Explore unlocks ambience",
    );
    await page.waitForFunction(
      () =>
        window.testAudio[0]?.currentTime > 0 &&
        window.testAudio[0].volume > 0.05,
    );
    check(
      await page.evaluate(() =>
        window.testAudio.every((track) => track.volume <= 0.18),
      ),
      "Ambient tracks respect volume ceiling",
    );
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    check(
      await page.evaluate(() =>
        window.testAudio.every((track) => track.paused),
      ),
      "Visibility event pauses ambience",
    );
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForFunction(() =>
      window.testAudio.some((track) => !track.paused),
    );
    await page.getByRole("button", { name: "Mute sound" }).click();
    check(
      (await page
        .getByRole("button", { name: "Enable sound" })
        .getAttribute("aria-pressed")) === "false",
      "Mute immediately",
    );
    const sample = async (i, phase) => {
      return page.evaluate(
        async ([b, p]) => {
          const max = document.documentElement.scrollHeight - innerHeight;
          scrollTo({
            top: Math.round((max * (b + p)) / 14),
            behavior: "instant",
          });
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
          const canvas = document.querySelector("canvas");
          const read = (s, a) =>
            document.querySelector(".current " + s)?.getAttribute(a) ?? null;
          return {
            camera: canvas.dataset.camera,
            plane: canvas.dataset.plane,
            beat: document.querySelector("main").dataset.beat,
            arc: read("[data-arc]", "stroke-dasharray"),
            line: read("[data-line]", "stroke-dasharray"),
            bar: read("[data-bar]", "style"),
          };
        },
        [i, phase],
      );
    };
    for (const [i, phase, label] of [
      [0, 0.34, "flight"],
      [1, 0.1, "question-left"],
      [1, 0.36, "question-right"],
      [2, 0.63, "scale"],
      [3, 0.5, "storm"],
      [4, 0.62, "ring"],
      [5, 0.39, "line"],
      [5, 0.84, "bars"],
      [6, 0.64, "disruptions"],
      [7, 0.5, "clarity"],
      [8, 0.48, "leader"],
      [10, 0.73, "contributor"],
      [13, 0.65, "credits"],
    ]) {
      const state = await sample(i, phase);
      check(state.beat === String(i), label + " reached expected beat");
      await page.screenshot({ path: `${dir}/${width}-${label}.jpg` });
    }
    if (width === 1366) {
      for (const i of [0, 4, 5]) {
        const phases = [0.001, 0.25, 0.5, 0.75, 0.999];
        const forward = [];
        for (const phase of phases) {
          forward.push(await sample(i, phase));
          await page.screenshot({ path: `${dir}/sequence-${i}-${phase}.jpg` });
        }
        check(
          new Set(forward.map((f) => f.camera)).size === 5,
          "Camera traverses space at all five samples",
        );
        for (let j = phases.length - 1; j >= 0; j--)
          assert.deepEqual(
            await sample(i, phases[j]),
            forward[j],
            "Reversing restores the exact camera, aircraft and chart geometry",
          );
        assertions += 5;
      }
    }
    await page.getByRole("button", { name: "Index" }).click();
    await page.getByRole("button", { name: /04.*Turbulence/ }).click();
    await page.waitForFunction(
      () => document.querySelector("main").dataset.beat === "3",
    );
    await page.getByRole("button", { name: "Evidence & sources" }).click();
    check(
      (await page.locator("dialog details").count()) === 8,
      "All eight evidence entries",
    );
    await page.keyboard.press("Escape");
    check(
      !(await page.locator("dialog").isVisible()),
      "Keyboard closes drawer",
    );
    await page.getByRole("button", { name: "Auto flight" }).click();
    check(
      await page.getByRole("button", { name: "Pause" }).isVisible(),
      "Guided mode active",
    );
    await page.mouse.wheel(0, 60);
    await page.getByRole("button", { name: "Auto flight" }).waitFor();
    await page.setViewportSize({ width: 1440, height: 900 });
    check(
      await page.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
      "No document overflow after resize",
    );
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
  await simple.locator(".cover").waitFor({ state: "detached" });
  check(
    await simple
      .locator("main")
      .evaluate((el) => el.classList.contains("fallback")),
    "Reduced motion renders fallback",
  );
  check(
    await simple.getByRole("button", { name: "Enable sound" }).isVisible(),
    "Muted entrance stays silent",
  );
  check(
    (await simple.locator("[data-count]").first().textContent()) ===
      "5,819,079",
    "Fallback final count",
  );
  check(
    await simple.evaluate(
      () => document.documentElement.scrollWidth === innerWidth,
    ),
    "Fallback no overflow",
  );
  const noWebGL = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  await noWebGL.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      return type.startsWith("webgl")
        ? null
        : original.call(this, type, ...options);
    };
  });
  await noWebGL.goto(base);
  await noWebGL
    .getByRole("button", { name: "Explore muted", exact: true })
    .click();
  check(
    (await noWebGL.locator("main.fallback.opened").count()) === 1,
    "Desktop without WebGL uses readable fallback",
  );
  check(problems.length === 0, problems.join("\n"));
  console.log(`${assertions} checks passed; desktop captures in ${dir}.`);
} finally {
  await browser.close();
}
