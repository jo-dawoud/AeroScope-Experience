import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import jsQR from "jsqr";
const base = process.env.TEST_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox"],
});
fs.mkdirSync("qa", { recursive: true });
const errors = [],
  failed = [];
let checks = 0;
const check = (condition, message) => {
  assert.ok(condition, message);
  checks++;
};
const chapters = [
  "intro",
  "questions",
  "dataset",
  "engineering",
  "dashboard",
  "answers",
  "team",
];
async function land(page, id, offset = 0) {
  await page.evaluate(
    ({ id, offset }) => {
      const el = document.getElementById(id);
      scrollTo({
        top: el.getBoundingClientRect().top + scrollY - 85 + offset,
        behavior: "instant",
      });
    },
    { id, offset },
  );
  await page.waitForTimeout(150);
}
for (const [width, height] of [
  [1920, 1080],
  [1366, 768],
  [768, 1024],
  [390, 844],
  [360, 800],
]) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  check(
    (await page.locator("h1").innerText()) === "BEYOND\nTHE DELAY.",
    "hero title",
  );
  check(
    (await page.locator(".question").count()) === 8,
    "eight exact questions",
  );
  check((await page.locator(".answer").count()) === 8, "eight answers");
  check(
    (await page.locator(".team-scene").count()) === 5,
    "all five team stages",
  );
  check(
    (await page.locator(".contributor").count()) === 3,
    "three contributors",
  );
  check((await page.locator("audio[autoplay]").count()) === 0, "no autoplay");
  if ([1366, 390].includes(width))
    await page.screenshot({ path: `qa/hero-${width}.png` });
  await page.getByRole("button", { name: "INDEX +", exact: true }).click();
  check(
    (await page.locator("#chapter-index a").count()) === 7,
    "all index anchors",
  );
  await page.keyboard.press("Escape");
  check(
    (await page.locator("#chapter-index").count()) === 0,
    "escape closes index",
  );
  for (const id of chapters) {
    await land(page, id);
    check(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `${width}: no horizontal overflow at ${id}`,
    );
    if (
      [1366, 390].includes(width) &&
      ["engineering", "dashboard", "answers", "team"].includes(id)
    )
      await page.screenshot({ path: `qa/${id}-${width}.png` });
  }
  await land(page, "dashboard", 150);
  for (let i = 0; i < 7; i++) {
    await page.locator(`#tab-${i}`).click();
    check(
      (await page.locator(`#tab-${i}`).getAttribute("aria-selected")) ===
        "true",
      `tab ${i} selected`,
    );
    check(
      (await page.locator("#report-panel").innerText()).length > 100,
      `tab ${i} content`,
    );
    check(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `tab ${i} overflow`,
    );
  }
  await page.locator("#tab-6").focus();
  await page.keyboard.press("ArrowDown");
  check(
    (await page.locator("#tab-0").getAttribute("aria-selected")) === "true",
    "keyboard tab wrap",
  );
  const bounds = await page.evaluate(() => {
    const el = document.querySelector("#dataset");
    return el.getBoundingClientRect().top + scrollY;
  });
  const target = bounds - height * 0.5;
  await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), target);
  await page.waitForTimeout(150);
  const count = await page.locator(".flight-count").innerText();
  await page.evaluate(
    (y) => scrollTo({ top: y, behavior: "instant" }),
    target + height,
  );
  await page.waitForTimeout(100);
  await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), target);
  await page.waitForTimeout(150);
  check(
    count === (await page.locator(".flight-count").innerText()),
    "counter reverses deterministically",
  );
  await land(page, "dataset", height * 0.3);
  check(
    (await page.locator(".flight-count").innerText()) === "5,819,079",
    "final count exact",
  );
  await land(page, "team-sql", 200);
  const sizes = await page
    .locator("#team-sql .portrait")
    .evaluateAll((es) => es.map((e) => [e.clientWidth, e.clientHeight]));
  check(
    JSON.stringify(sizes[0]) === JSON.stringify(sizes[1]),
    "equal portrait dimensions",
  );
  check(
    (await page.locator(".qr-block>a").getAttribute("href")) ===
      "https://github.com/jo-dawoud/Depi_Final_Project",
    "QR anchor exact",
  );
  await page.evaluate(() =>
    Promise.all(
      [...document.images].map((i) => {
        i.loading = "eager";
        return i.decode().catch(() => null);
      }),
    ),
  );
  check(
    await page
      .locator("img")
      .evaluateAll((images) =>
        images.every((i) => i.complete && i.naturalWidth > 0),
      ),
    "all images loaded",
  );
  await page.close();
}
const page = await browser.newPage({
  viewport: { width: 1366, height: 768 },
  reducedMotion: "reduce",
});
await page.goto(base);
await page.waitForTimeout(200);
check(
  (await page.locator(".flight-count").innerText()) === "5,819,079",
  "reduced motion final count",
);
check(
  await page
    .locator(".reveal")
    .evaluateAll((es) => es.every((e) => getComputedStyle(e).opacity === "1")),
  "reduced motion final content",
);
await page.getByRole("button", { name: "Enable ambience" }).click();
await page.waitForTimeout(200);
check(
  (await page
    .getByRole("button", { name: "Mute ambience" })
    .getAttribute("aria-pressed")) === "true",
  "sound opt-in",
);
await page.getByRole("button", { name: "Mute ambience" }).click();
check(
  (await page
    .getByRole("button", { name: "Enable ambience" })
    .getAttribute("aria-pressed")) === "false",
  "mute immediate",
);
const pixels = await page.locator(".qr-block img").evaluate((img) => {
  const c = document.createElement("canvas");
  c.width = 400;
  c.height = 400;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0, 400, 400);
  return Array.from(ctx.getImageData(0, 0, 400, 400).data);
});
check(
  jsQR(new Uint8ClampedArray(pixels), 400, 400)?.data ===
    "https://github.com/jo-dawoud/Depi_Final_Project",
  "actual QR decoded",
);
check(errors.length === 0, `console errors: ${errors.join("; ")}`);
check(failed.length === 0, `asset errors: ${failed.join("; ")}`);
await browser.close();
fs.writeFileSync(
  "qa/results.json",
  JSON.stringify({ checks, viewports: 5, errors, failed }, null, 2),
);
console.log(
  `${checks} checks passed across five viewports, plus reduced motion and audio.`,
);
