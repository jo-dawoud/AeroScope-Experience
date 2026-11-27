import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const errors = [];
let count = 0;
for (const width of [1366, 390]) {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 768 },
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(process.env.TEST_URL || "http://127.0.0.1:3002");
  await page.evaluate(() => document.fonts.ready);
  for (const [name, selector] of [
    ["engineering-code", ".engineering-scene"],
    ["report", ".report"],
    ["answers-detail", ".answer"],
    ["crew", "#team-sql"],
    ["closing", ".credits"],
  ]) {
    await page
      .locator(selector)
      .first()
      .evaluate((el) =>
        scrollTo({
          top: el.getBoundingClientRect().top + scrollY - 100,
          behavior: "instant",
        }),
      );
    await page.waitForTimeout(250);
    await page.screenshot({ path: `qa/${name}-${width}.png` });
  }
  await page.evaluate(() => scrollTo({ top: 200, behavior: "instant" }));
  await page.waitForTimeout(100);
  const before = await page
    .locator(".aircraft")
    .evaluate((el) => getComputedStyle(el).transform);
  await page.evaluate(() => scrollTo({ top: 500, behavior: "instant" }));
  await page.waitForTimeout(100);
  await page.evaluate(() => scrollTo({ top: 200, behavior: "instant" }));
  await page.waitForTimeout(100);
  assert.equal(
    await page
      .locator(".aircraft")
      .evaluate((el) => getComputedStyle(el).transform),
    before,
  );
  count++;
  await page.setViewportSize({
    width: width === 390 ? 768 : 1000,
    height: 900,
  });
  await page.waitForTimeout(200);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  count++;
  await page.evaluate(() => {
    const image = document.querySelector(".portrait img");
    image.dispatchEvent(new Event("error"));
  });
  assert.ok(
    (await page.locator(".portrait img").first().getAttribute("src")).endsWith(
      "placeholder.svg",
    ),
  );
  count++;
  await page.close();
}
assert.equal(errors.length, 0, errors.join("\n"));
count++;
await browser.close();
fs.writeFileSync(
  "qa/visual-results.json",
  JSON.stringify({ checks: count, consoleErrors: errors }, null, 2),
);
console.log(
  `${count} supplemental checks passed; detailed screenshots captured.`,
);
