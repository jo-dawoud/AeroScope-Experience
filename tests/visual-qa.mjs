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
  await page.goto(process.env.TEST_URL || "http://127.0.0.1:3000");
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
    if (name === "report") {
      const rect = page.locator(".report .chart-bar").first();
      assert.ok(
        Math.abs(Number(await rect.getAttribute("y")) - (225 - 469968 / 3000)) <
          0.001,
        "January bar uses correct baseline",
      );
      count++;
      const absolute = await page
        .locator(".report")
        .evaluate((el) => el.getBoundingClientRect().top + scrollY);
      const middle = absolute - (width === 390 ? 844 : 768) * 0.5;
      await page.evaluate(
        (y) => scrollTo({ top: y, behavior: "instant" }),
        middle,
      );
      await page.waitForTimeout(100);
      const geometry = await rect.evaluate((el) => [
        el.getAttribute("y"),
        el.getAttribute("height"),
      ]);
      await page.evaluate(
        (y) => scrollTo({ top: y, behavior: "instant" }),
        middle + 500,
      );
      await page.waitForTimeout(100);
      await page.evaluate(
        (y) => scrollTo({ top: y, behavior: "instant" }),
        middle,
      );
      await page.waitForTimeout(100);
      assert.deepEqual(
        await rect.evaluate((el) => [
          el.getAttribute("y"),
          el.getAttribute("height"),
        ]),
        geometry,
        "Chart reverses exactly",
      );
      count++;
    }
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
  await page.route("**/portrait-fallback-test.webp", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/webp",
      body: "invalid image used only to exercise onError",
    }),
  );
  await page.evaluate(() => {
    const image = document.querySelector(".portrait img");
    image.loading = "eager";
    image.src = "/portrait-fallback-test.webp";
  });
  await page.waitForFunction(() => {
    const image = document.querySelector(".portrait img");
    return (
      image.src.endsWith("placeholder.svg") &&
      image.complete &&
      image.naturalWidth > 0
    );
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
