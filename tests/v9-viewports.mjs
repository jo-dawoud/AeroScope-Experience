import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const url = process.env.TEST_URL || "http://127.0.0.1:3084";
const out = "qa/v9";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });
const cases = [[360,800],[430,932],[844,390],[768,1024]];
const results = [];
try {
  for (const [width,height] of cases) {
    const page = await browser.newPage({ viewport: { width,height }, deviceScaleFactor: 2,
      isMobile: true, hasTouch: true });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.locator("canvas[data-flight]").waitFor({ timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${out}/${width}x${height}-cover.jpg`, quality: 85 });
    await page.getByRole("button", { name: "Explore muted", exact: true }).click();
    const scenes = [];
    for (const [index,id] of [[0,"departure"],[13,"months"],[18,"crew-0"],[24,"landing"]]) {
      if (index) await page.locator("input[aria-label='Story progress']").evaluate((el,value) => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,String(value));
        el.dispatchEvent(new Event("input",{bubbles:true}));
      }, index);
      await page.waitForFunction(id => {
        const { story } = JSON.parse(document.querySelector("canvas").dataset.flight);
        return story.id === id && story.fullyReadable && story.readable >= 0.25;
      }, id, { timeout: 30000, polling: 100 });
      await page.screenshot({ path: `${out}/${width}x${height}-${id}.jpg`, quality: 85 });
      const row = await page.evaluate(id => {
        const d = JSON.parse(document.querySelector("canvas").dataset.flight);
        const scene = document.getElementById(id);
        const rect = scene.getBoundingClientRect();
        return { id, story: d.story, aircraft: d.aircraftBounds, pose: d.landmarks[0],
          overflow: document.documentElement.scrollWidth-innerWidth,
          content: {left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom},
          footerTop: document.querySelector(".flight-foot").getBoundingClientRect().top,
          imageReady: [...scene.querySelectorAll("img")].every(img => img.complete && img.naturalWidth>0),
          mobile: document.querySelector("main").classList.contains("mobile-flight"),
          static: document.querySelector("main").classList.contains("static-flight"),
        };
      }, id);
      assert.ok(row.mobile && !row.static && row.imageReady && row.overflow<=1, `${width}x${height} ${id}: ${JSON.stringify(row)}`);
      assert.ok(row.aircraft && row.aircraft.right>0 && row.aircraft.left<width && row.aircraft.bottom>0 && row.aircraft.top<height);
      assert.ok(row.pose.clearance>0 && row.content.top>=0 && row.content.bottom<=height);
      assert.ok(row.content.bottom < row.footerTop - 4, `${width}x${height} ${id} covers the footer`);
      scenes.push(row);
    }
    assert.deepEqual(errors, []);
    results.push({width,height,scenes,errors});
    await page.close();
    console.log(`${width}x${height}: cover, departure, chart, leader, final rendered`);
  }
  await writeFile(`${out}/viewports.json`,JSON.stringify(results,null,2));
} finally { await browser.close(); }
