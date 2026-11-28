import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import {
  checkpoints as stops,
  crewPositions,
} from "../components/v3/journey.ts";

const base = process.env.TEST_URL || "http://127.0.0.1:3000";
const folder = "qa/v4";
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const frames = [],
  errors = [];
const read = (page) =>
  page
    .locator("canvas[data-flight]")
    .evaluate((el) => JSON.parse(el.dataset.flight));
let count = 0;
try {
  for (const [width, height] of [
    [1366, 768],
    [1920, 1080],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    await page.goto(base);
    await page
      .getByRole("button", { name: "Explore muted", exact: true })
      .click();
    await page.locator(".cover-v3").waitFor({ state: "detached" });
    await page.evaluate(() => {
      window.approachSamples = [];
      const receive = () => {
        const raw = document.querySelector("canvas").dataset.flight;
        if (raw && window.approachSamples.length < 1400) {
          const { progress, frameTime, velocity, landmarks } = JSON.parse(raw);
          const previous = window.approachSamples.at(-1);
          if (previous?.progress !== progress)
            window.approachSamples.push({
              progress,
              frameTime,
              velocity,
              landmarks,
            });
        }
        requestAnimationFrame(receive);
      };
      requestAnimationFrame(receive);
    });
    const intervals = [
      [0.016, "departure", "departure"],
      [0.029, "departure-exit", "departure"],
      [stops["q-a"] - 0.014, "right-approach", "q-a"],
      [stops["q-a"] + 0.012, "right-exit", "q-a"],
      [stops["q-b"] - 0.014, "left-approach", "q-b"],
      [stops["q-b"] + 0.012, "left-exit", "q-b"],
      [stops.normalize, "python", "normalize"],
      [stops.processed, "clear", "processed"],
      [stops.sql, "sql", "sql"],
      [stops["sql-rate"], "sql-rate", "sql-rate"],
      [stops.cancellations, "cancellations", "cancellations"],
      [stops.disruptions + 0.001, "disruptions", "disruptions"],
      ...crewPositions.map((position, index) => [
        position + 0.001,
        "crew-" + index,
        "crew-" + index,
      ]),
      [0.998, "arrival", "landing"],
    ];
    for (const [position, name, id] of intervals) {
      await page.locator("input[type=range]").evaluate((slider, point) => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        ).set.call(slider, String(Math.round(point * 1000)));
        slider.dispatchEvent(new Event("input", { bubbles: true }));
      }, position);
      await page.waitForFunction(
        ({ id, position }) => {
          const flight = JSON.parse(
            document.querySelector("canvas").dataset.flight,
          );
          const cue = flight.landmarks.find((candidate) => candidate.id === id);
          return (
            Math.abs(flight.progress - position) < 0.0024 &&
            Math.abs(flight.velocity) < 45 &&
            cue?.weight > 0.03
          );
        },
        { id, position },
        { timeout: 26000 },
      );
      const sample = await read(page);
      assert.equal(sample.audio, null, "Silent Explore never unlocks sound");
      assert.ok(
        sample.alignment > 0.98 && sample.chase < 0,
        "Aircraft follows the spline from the rear",
      );
      for (const cue of sample.landmarks) {
        if (cue.projected)
          assert.ok(cue.depth > 2.17, "Invalid depth is never projected");
        if (cue.depth <= 3)
          assert.equal(
            cue.weight,
            0,
            "Plane-crossing anchors are faded before reaching the camera",
          );
      }
      const article = page.locator("#" + id);
      if (id === "sql-rate") {
        const metric = await article.locator(".kpi-excerpt b").evaluate((el) => {
          const value = el.querySelector("[data-number]");
          return {
            text: el.textContent,
            numberFont: getComputedStyle(value).fontSize,
            unitFont: getComputedStyle(el).fontSize,
          };
        });
        assert.equal(metric.text, "18.61%");
        assert.equal(metric.numberFont, metric.unitFont);
      }
      if (id.startsWith("crew")) {
        assert.equal(
          await article.locator("img").evaluate(async (el) => {
            await el.decode();
            return el.naturalWidth;
          }),
          900,
        );
        assert.ok(
          (await article.locator(".crew-role").textContent()).length > 8,
        );
      }
      if (id === "disruptions")
        assert.deepEqual(
          await article.locator("[data-number]").allTextContents(),
          ["24.96", "20.17", "14.34"],
        );
      await page.screenshot({
        path: `${folder}/${width}-${name}.jpg`,
        quality: 90,
      });
      frames.push({ width, name, sample });
      count++;
    }
    const continuous = await page.evaluate(() => window.approachSamples);
    await writeFile(
      `${folder}/${width}-continuity.json`,
      JSON.stringify(continuous),
    );
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    `${count} final rendered landmarks matched expected geometry, captions and media across both desktop sizes.`,
  );
} finally {
  await writeFile(
    folder + "/refinement.json",
    JSON.stringify({ count, frames, errors }, null, 2),
  );
  await browser.close();
}
