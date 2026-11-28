import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.TEST_URL || "http://127.0.0.1:3000";
const folder = "qa/v7";
const team = JSON.parse(await readFile("data/team.json", "utf8"));
const assignments = team.scenes.flatMap(({ leader, contributors }) => [leader, ...contributors]);
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const errors = [], observations = [];
const read = (page) => page.locator("canvas[data-flight]").evaluate((el) => JSON.parse(el.dataset.flight));
const select = (page, id) => page.getByRole("slider", { name: "Story progress" }).evaluate((rail, id) => {
  const index = [...document.querySelectorAll(".world-typography article")].findIndex((article) => article.id === id);
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  const move = (value) => { set.call(rail, String(value)); rail.dispatchEvent(new Event("input", { bubbles: true })); };
  if (Number(rail.value) === index) move(index === 0 ? 1 : index - 1);
  move(index);
}, id);

try {
  for (const [width, height] of [[1366, 768], [1920, 1080]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.locator("canvas[data-flight]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const coverGap = await page.locator(".intro-inner h1").evaluate((el) => {
      const context = document.createElement("canvas").getContext("2d");
      const [first, second] = [...el.children].map((line) => {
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
    assert.ok(coverGap >= 9);
    assert.ok((await read(page)).coverBounds.clearance >= 24);
    await page.getByRole("button", { name: "Explore muted", exact: true }).click();
    await page.locator(".cover-v3").waitFor({ state: "detached" });
    for (const id of ["sql-rate", "disruptions", ...Array.from({ length: 6 }, (_, i) => `crew-${i}`), "landing"]) {
      await select(page, id);
      await page.waitForFunction((id) => {
        const { story } = JSON.parse(document.querySelector("canvas").dataset.flight);
        return story.id === id && story.fullyReadable;
      }, id, { timeout: 42000 }).catch(async (error) => {
        throw new Error(`Could not display ${id}: ${JSON.stringify((await read(page)).story)}`, { cause: error });
      });
      const sample = await read(page);
      assert.equal(sample.audio, null, "Silent entry never unlocks sound");
      assert.ok(sample.aircraftBounds && sample.alignment > 0.98 && sample.chase < 0);
      assert.ok(sample.landmarks[0].clearance >= 12);
      const article = page.locator(`#${id}`);
      if (id === "sql-rate") {
        assert.deepEqual(await article.locator(".kpi-excerpt b").evaluate((el) => [
          el.textContent, getComputedStyle(el).fontSize === getComputedStyle(el.querySelector("[data-number]")).fontSize,
        ]), ["18.61%", true]);
      }
      if (id === "disruptions") assert.deepEqual(await article.locator("[data-number]").allTextContents(), ["24.96", "20.17", "14.34"]);
      if (id.startsWith("crew")) {
        const person = await article.locator("[data-person]").getAttribute("data-person");
        assert.deepEqual(await article.locator(".crew-role").allTextContents(), assignments.filter((role) => role.person === person).map(({ role }) => role));
        const type = await article.evaluate((el) => {
          const role = getComputedStyle(el.querySelector(".crew-role"));
          const detail = getComputedStyle(el.querySelector(".crew-detail"));
          const photo = el.querySelector(".portrait-frame").getBoundingClientRect();
          const copy = el.querySelector(".portrait-type").getBoundingClientRect();
          const header = document.querySelector(".flight-head").getBoundingClientRect();
          const footer = document.querySelector(".flight-foot").getBoundingClientRect();
          return {
            role: parseFloat(role.fontSize), detail: parseFloat(detail.fontSize),
            lineRatio: parseFloat(detail.lineHeight) / parseFloat(detail.fontSize),
            photoWidth: photo.width, photoHeight: photo.height,
            photoGap: Math.max(photo.left - copy.right, copy.left - photo.right),
            hudGap: Math.min(copy.top, photo.top) - header.bottom,
            footerGap: footer.top - Math.max(copy.bottom, photo.bottom),
          };
        });
        assert.ok(type.role >= 22 && type.role <= 28 && type.detail >= 20 && type.detail <= 24, JSON.stringify(type));
        assert.ok(type.lineRatio >= 1.35 && Math.min(type.photoGap, type.hudGap, type.footerGap) >= 10, JSON.stringify(type));
        const portrait = await article.locator("img").evaluate(async (image) => {
          await image.decode();
          return [image.getAttribute("src"), image.naturalWidth, image.naturalHeight];
        });
        assert.deepEqual(portrait, [team.people.find((entry) => entry.id === person).image, 900, 1200]);
        observations.push({ width, id, type, clearance: sample.landmarks[0].clearance });
      }
    }
    await select(page, "crew-0");
    await page.waitForFunction(() => {
      const { story } = JSON.parse(document.querySelector("canvas").dataset.flight);
      return story.id === "crew-0" && story.fullyReadable;
    });
    for (const direction of [-1, 1, -1, 1]) {
      await page.locator("main").evaluate((main, direction) => {
        main.dispatchEvent(new WheelEvent("wheel", { deltaY: direction * 210, bubbles: true, cancelable: true }));
      }, direction);
      await page.waitForFunction((direction) => JSON.parse(document.querySelector("canvas").dataset.flight).velocity * direction > 5, direction);
    }
    const reversed = await read(page);
    assert.ok(Math.abs(reversed.velocity) > 5, "Wheel reversal still controls aircraft speed");
    await select(page, "crew-0");
    await page.waitForFunction(() => JSON.parse(document.querySelector("canvas").dataset.flight).story.fullyReadable);
    await page.getByRole("button", { name: "PAUSE", exact: true }).click();
    const before = await read(page);
    await page.setViewportSize({ width: width - 30, height });
    await page.waitForFunction((edge) => JSON.parse(document.querySelector("canvas").dataset.flight).aircraftBounds.left !== edge, before.aircraftBounds.left);
    const after = await read(page);
    assert.equal(after.distance, before.distance);
    assert.equal(after.story.readable, before.story.readable);
    assert.ok(after.story.fullyReadable && after.landmarks[0].clearance > 12);
    observations.push({ width, coverGap, resizedClearance: after.landmarks[0].clearance });
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(`Cover typography, exact data, ${observations.length} crew/resize observations and aircraft clearance passed at both desktop sizes.`);
} finally {
  await writeFile(`${folder}/refinement.json`, JSON.stringify({ observations, errors }, null, 2));
  await browser.close();
}
