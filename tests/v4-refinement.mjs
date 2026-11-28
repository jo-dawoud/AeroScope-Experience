import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import {
  checkpoints as stops,
  crewPositions,
} from "../components/v3/journey.ts";

const base = process.env.TEST_URL || "http://127.0.0.1:3000";
const folder = "qa/v5";
const team = JSON.parse(await readFile("data/team.json", "utf8"));
const assignments = team.scenes.flatMap(({ leader, contributors }) => [leader, ...contributors]);
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const frames = [],
  errors = [],
  sweeps = [];
const read = (page) =>
  page
    .locator("canvas[data-flight]")
    .evaluate((el) => JSON.parse(el.dataset.flight));
const scrub = (page, position) =>
  page.locator("input[type=range]").evaluate((slider, point) => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(slider, String(Math.round(point * 1000)));
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  }, position);

async function wheelTo(page, position, direction) {
  await page.evaluate((sign) => {
    const main = document.querySelector("main");
    window.wheelFlight = window.setInterval(() => {
      main.dispatchEvent(new WheelEvent("wheel", {
        deltaY: sign * 210, cancelable: true, bubbles: true,
      }));
    }, 160);
  }, direction);
  try {
    await page.waitForFunction(({ position, direction }) => {
      const flight = JSON.parse(document.querySelector("canvas").dataset.flight);
      return (flight.progress - position) * direction > 0;
    }, { position, direction }, { timeout: 180000 });
  } finally {
    await page.evaluate(() => clearInterval(window.wheelFlight));
  }
}

async function settleAt(page, position) {
  await scrub(page, position);
  await page.waitForFunction((target) => {
    const flight = JSON.parse(document.querySelector("canvas").dataset.flight);
    return Math.abs(flight.progress - target) < 0.0024 && Math.abs(flight.velocity) < 42;
  }, position, { timeout: 45000 });
}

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
    await page.locator("canvas[data-flight]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const coverGap = await page.locator(".intro-inner h1").evaluate((el) => {
      const context = document.createElement("canvas").getContext("2d");
      const [first, second] = Array.from(el.children, (line) => {
        const font = getComputedStyle(line);
        context.font = `${font.fontStyle} ${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
        const metrics = context.measureText(line.textContent);
        const probe = document.createElement("span");
        probe.style.cssText = "display:inline-block;width:0;height:0";
        line.append(probe);
        const baseline = probe.getBoundingClientRect().top;
        probe.remove();
        return { top: baseline - metrics.actualBoundingBoxAscent, bottom: baseline + metrics.actualBoundingBoxDescent };
      });
      return second.top - first.bottom;
    });
    assert.ok(coverGap >= 9, `Opening glyph clearance: ${coverGap}px at ${width}`);
    assert.ok((await read(page)).coverBounds.clearance >= 24);
    await page.screenshot({ path: `${folder}/${width}-cover.jpg`, quality: 92 });
    await page.evaluate(() => {
      window.approachSamples = [];
      let previous;
      const receive = () => {
        const raw = document.querySelector("canvas").dataset.flight;
        if (raw && raw !== previous && window.approachSamples.length < 4000) {
          previous = raw;
          const { aircraftBounds, coverBounds, progress, frameTime, compositionTime, velocity, landmarks } = JSON.parse(raw);
          const rects = [];
          for (const { id, opacity, clearance, bounds } of landmarks) {
            if (opacity < 0.015) continue;
            const article = document.getElementById(id);
            const elements = article.classList.contains("crew-v3")
              ? [...article.querySelectorAll("[data-compose]")]
              : [article];
            rects.push({ id, opacity, clearance, bounds, actual: elements.map((el) => {
              const { left, top, right, bottom } = el.getBoundingClientRect();
              return { left, top, right, bottom };
            }) });
          }
          window.approachSamples.push({ progress, frameTime, compositionTime, velocity, aircraftBounds, coverBounds, rects });
        }
        requestAnimationFrame(receive);
      };
      requestAnimationFrame(receive);
    });
    await page.getByRole("button", { name: "Explore muted", exact: true }).click();
    await page.locator(".cover-v3").waitFor({ state: "detached" });
    const intervals = [
      [0.016, "departure", "departure"],
      [0.029, "departure-exit", "departure"],
      [stops["q-a"] - 0.014, "right-approach", "q-a"],
      [stops["q-a"] + 0.012, "right-exit", "q-a"],
      [(stops["q-a"] + stops["q-b"]) / 2, "two-landmarks", "q-a"],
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
      const overlap = name === "two-landmarks";
      const transition = /approach|exit/.test(name) || overlap;
      await scrub(page, position);
      await page.waitForFunction(
        ({ id, position, overlap, transition }) => {
          const flight = JSON.parse(
            document.querySelector("canvas").dataset.flight,
          );
          const cue = flight.landmarks.find((candidate) => candidate.id === id);
          return (
            Math.abs(flight.progress - position) < 0.0024 &&
            Math.abs(flight.velocity) < 45 &&
            cue?.weight > (transition ? 0.03 : 0.9) &&
            (!overlap || (
              cue.weight >= 0.07 &&
              flight.landmarks.some((candidate) => candidate.id === "q-b" && candidate.weight >= 0.07)
            ))
          );
        },
        { id, position, overlap, transition },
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
        const person = await article.locator("[data-person]").getAttribute("data-person");
        assert.deepEqual(await article.locator(".crew-role").allTextContents(), assignments.filter((role) => role.person === person).map(({ role }) => role));
        const type = await article.evaluate((el) => {
          const matrix = new DOMMatrixReadOnly(getComputedStyle(el).transform);
          const scale = Math.hypot(matrix.m11, matrix.m13);
          const role = getComputedStyle(el.querySelector(".crew-role"));
          const detail = getComputedStyle(el.querySelector(".crew-detail"));
          const photo = el.querySelector(".portrait-frame").getBoundingClientRect();
          const copy = el.querySelector(".portrait-type").getBoundingClientRect();
          const header = document.querySelector(".flight-head").getBoundingClientRect();
          const footer = document.querySelector(".flight-foot").getBoundingClientRect();
          return {
            role: parseFloat(role.fontSize) * scale,
            detail: parseFloat(detail.fontSize) * scale,
            lineRatio: parseFloat(detail.lineHeight) / parseFloat(detail.fontSize),
            photoGap: Math.max(photo.left - copy.right, copy.left - photo.right),
            hudGap: Math.min(copy.top, photo.top) - header.bottom,
            footerGap: footer.top - Math.max(copy.bottom, photo.bottom),
          };
        });
        assert.ok(type.role >= 22 && type.role <= 28.1 && type.detail >= 20 && type.detail <= 24.1, JSON.stringify(type));
        assert.ok(type.lineRatio >= 1.35 && Math.min(type.photoGap, type.hudGap, type.footerGap) >= 10, JSON.stringify(type));
      }
      if (id === "disruptions")
        assert.deepEqual(
          await article.locator("[data-number]").allTextContents(),
          ["24.96", "20.17", "14.34"],
        );
      if (overlap) await page.evaluate(() => {
        const pause = [...document.querySelectorAll(".controls-v3 button")].find((button) => button.textContent === "PAUSE");
        pause.click();
      });
      await page.screenshot({
        path: `${folder}/${width}-${name}.jpg`,
        quality: 90,
      });
      if (overlap) await page.getByRole("button", { name: "RESUME", exact: true }).click();
      frames.push({ width, name, sample });
      count++;
    }
    // Wheel across the whole spline with the normal opacity envelopes, then
    // revisit the bends that put the most pressure on the reverse chase camera.
    await settleAt(page, 0.009);
    await wheelTo(page, 0.995, 1);
    for (const [start, end] of [[0.108, 0.075], [0.471, 0.44], [0.82, 0.788]]) {
      await settleAt(page, start);
      await wheelTo(page, end, -1);
    }
    const continuous = await page.evaluate(() => window.approachSamples);
    await writeFile(
      `${folder}/${width}-continuity.json`,
      JSON.stringify(continuous),
    );
    const minimum = { actual: Infinity, model: Infinity };
    const coverage = new Set();
    let overlaps = 0;
    let smallest;
    const separate = (a, b) => Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
    for (const sample of continuous) {
      assert.ok(sample.aircraftBounds, `A350 projects at ${sample.progress}`);
      if (sample.velocity < -45 && sample.velocity > -90)
        assert.ok(sample.aircraftBounds.bottom < height, `Reverse wheel keeps the aircraft in view at ${sample.progress}`);
      coverage.add(Math.min(19, Math.floor(sample.progress * 20)));
      if (sample.coverBounds?.opacity > 0.025) assert.ok(sample.coverBounds.clearance >= 20, JSON.stringify(sample.coverBounds));
      if (sample.rects.length === 2 && sample.rects.every((entry) => entry.opacity > 0.045)) overlaps++;
      for (const part of sample.rects) {
        const distance = Math.min(...part.actual.map((rect) => separate(rect, sample.aircraftBounds)));
        assert.ok(part.clearance > 0 && distance >= 2, `${width}px, progress ${sample.progress}: ${JSON.stringify({ distance, plane: sample.aircraftBounds, part })}`);
        if (distance < minimum.actual) {
          minimum.actual = distance;
          smallest = { width, progress: sample.progress, id: part.id, distance };
        }
        minimum.model = Math.min(minimum.model, part.clearance);
      }
    }
    assert.equal(coverage.size, 20, "Continuous samples cover the entire route");
    assert.ok(overlaps > 0, "Left and right landmarks can share the screen");
    assert.ok(continuous.some((sample) => sample.velocity > 115 && sample.velocity < 170), "Forward sweep reaches wheel speed");
    assert.ok(continuous.some((sample) => sample.velocity < -45), "Backward sweep reaches wheel speed");
    sweeps.push({ width, coverGap, minimum, smallest, overlaps, sampled: continuous.length });
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    `${count} final rendered landmarks matched expected geometry, captions and media across both desktop sizes.`,
  );
} finally {
  await writeFile(
    folder + "/refinement.json",
    JSON.stringify({ count, frames, sweeps, errors }, null, 2),
  );
  await browser.close();
}
