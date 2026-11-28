import assert from "node:assert/strict";
import { chromium } from "playwright";

const url = process.env.TEST_URL || "http://127.0.0.1:3086";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width:390,height:844 }, deviceScaleFactor:2,
  isMobile:true, hasTouch:true });
const page = await context.newPage();
const state = () => page.locator("canvas[data-flight]").evaluate(el => JSON.parse(el.dataset.flight));
const read = async () => (await state()).story;
async function swipe(start,end) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[{x:195,y:start}]});
  for (let i=1;i<=5;i++) {
    await cdp.send("Input.dispatchTouchEvent", {type:"touchMove",touchPoints:[{x:195,y:start+(end-start)*i/5}]});
    await page.waitForTimeout(35);
  }
  await cdp.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
  await cdp.detach();
}
try {
  await page.goto(url);
  await page.locator("canvas[data-flight]").waitFor();
  await page.getByRole("button", {name:"Explore muted",exact:true}).click();
  await page.waitForFunction(() => JSON.parse(document.querySelector("canvas").dataset.flight).story.fullyReadable);
  const before = await state();
  await swipe(650,310);
  await page.waitForTimeout(250);
  const afterUp = await state();
  assert.ok(afterUp.velocity > before.velocity + 10, `Swipe up ${before.velocity} to ${afterUp.velocity}`);
  assert.equal(afterUp.story.id,before.story.id,"Swipe preserves the active story");
  await swipe(310,650);
  await page.waitForTimeout(250);
  const afterDown = await state();
  assert.ok(afterDown.velocity < afterUp.velocity, `Swipe down ${afterUp.velocity} to ${afterDown.velocity}`);
  await page.waitForTimeout(3300);
  assert.ok(Math.abs((await state()).velocity-23)<2,"Release returns to idle");

  await page.locator("[data-action='pause']").click();
  const paused = await state();
  await page.waitForTimeout(450);
  assert.equal((await state()).story.readable,paused.story.readable,"Pause freezes narrative time");
  await page.locator("[data-action='pause']").click();
  await page.waitForTimeout(350);
  assert.ok((await state()).distance>paused.distance,"Flight resumes");

  await page.locator("[data-action='plan']").click();
  assert.ok(await page.locator("dialog").evaluate(el=>el.open));
  assert.equal(await page.locator("dialog").evaluate(el=>getComputedStyle(el).touchAction),"auto");
  await page.locator("dialog .close-v3").count().then(async count => {
    if(count) await page.locator("dialog .close-v3").click();
    else await page.keyboard.press("Escape");
  });
  await page.waitForTimeout(100);

  await page.locator("input[aria-label='Story progress']").evaluate(el => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"18");
    el.dispatchEvent(new Event("input",{bubbles:true}));
  });
  await page.waitForFunction(() => {
    const {story}=JSON.parse(document.querySelector("canvas").dataset.flight);
    return story.id==="crew-0"&&story.fullyReadable;
  },null,{timeout:30000});
  const cue = (await read()).id;
  await page.setViewportSize({width:844,height:390});
  await page.waitForTimeout(350);
  assert.equal((await read()).id,cue,"Rotation preserves cue");
  assert.ok((await state()).aircraftBounds,"3D continues after rotation");
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(350);
  assert.equal((await read()).id,cue,"Portrait return preserves cue");
  await page.getByRole("button",{name:"Readable mode"}).click();
  await page.locator("main.static-flight").waitFor();
  assert.ok(await page.locator("#crew-0 img").evaluate(el=>el.complete&&el.naturalWidth>0));

  const reduced = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    reducedMotion:"reduce"});
  await reduced.goto(url);
  await reduced.locator("main.static-flight").waitFor();
  await reduced.getByRole("button",{name:"Explore muted",exact:true}).click();
  await reduced.locator("main.is-open").waitFor();
  assert.ok(await reduced.locator("#landing").isVisible());
  await reduced.close();

  const denied = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await denied.addInitScript(() => {
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args) {
      if(type==="webgl2") return null;
      return original.call(this,type,...args);
    };
  });
  await denied.goto(url);
  await denied.locator("main.static-flight").waitFor();
  await denied.getByRole("button",{name:"Explore muted",exact:true}).click();
  await denied.locator("main.is-open").waitFor();
  assert.ok(await denied.locator("#crew-0 img").evaluate(el=>el.complete&&el.naturalWidth>0));
  await denied.close();

  const lost = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await lost.goto(url);
  await lost.locator("canvas[data-flight]").waitFor();
  await lost.getByRole("button",{name:"Explore muted",exact:true}).click();
  await lost.waitForFunction(() => JSON.parse(document.querySelector("canvas").dataset.flight).story.fullyReadable);
  const lossSupported = await lost.locator("canvas").evaluate(el => {
    const extension=el.getContext("webgl2")?.getExtension("WEBGL_lose_context");
    extension?.loseContext();
    return Boolean(extension);
  });
  assert.ok(lossSupported,"WebGL loss extension is available for regression");
  await lost.locator("main.static-flight").waitFor();
  await lost.close();
  console.log("Mobile CDP swipe, reverse, release, pause/resume, drawer, rotation, readable, reduced-motion, WebGL denial and context loss passed.");
} finally { await browser.close(); }
