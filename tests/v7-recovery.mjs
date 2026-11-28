import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(process.env.TEST_URL || "http://127.0.0.1:3000", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Explore muted", exact: true }).click();
  await page.evaluate(() => Object.defineProperty(document.fonts, "status", { configurable: true, get: () => "loading" }));
  await page.getByRole("slider", { name: "Story progress" }).fill("18");
  await page.waitForFunction(() => {
    const { story } = JSON.parse(document.querySelector("canvas").dataset.flight);
    return story.id === "crew-0" && story.recovered && story.fullyReadable && story.readable > 0.2;
  }, null, { timeout: 90000 }).catch(async (error) => {
    const state = await page.evaluate(() => {
      const flight = JSON.parse(document.querySelector("canvas").dataset.flight);
      const image = document.querySelector("#crew-0 img");
      return { story: flight.story, aircraft: flight.aircraftBounds, placement: flight.landmarks[0], image: [image.complete, image.naturalWidth, image.currentSrc] };
    });
    throw new Error(`Recovery did not complete: ${JSON.stringify(state)}`, { cause: error });
  });
  const result = await page.evaluate(() => {
    const state = JSON.parse(document.querySelector("canvas").dataset.flight);
    const scene = document.querySelector("#crew-0");
    const photo = scene.querySelector("img");
    return {
      story: state.story,
      clearance: state.landmarks[0].clearance,
      photo: [photo.naturalWidth, photo.naturalHeight],
      roles: [...scene.querySelectorAll("[data-role]")].map((role) => role.textContent),
      detail: scene.querySelector(".crew-detail").textContent,
    };
  });
  assert.equal(result.story.required, 2);
  assert.ok(result.story.recovered && result.story.fullyReadable && result.clearance > 0);
  assert.deepEqual(result.photo, [900, 1200]);
  assert.deepEqual(result.roles, [
    "Project Leader & Project Manager",
    "SQL Contributor",
    "Documentation & Presentation Lead",
  ]);
  assert.ok(result.detail.includes("Project coordination"));
  console.log("Forced font readiness failure recovered with the full leader scene visible and clear of the aircraft.");
} finally {
  await browser.close();
}
