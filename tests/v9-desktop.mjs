import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const url=process.env.TEST_URL || "http://127.0.0.1:3089";
const baseline=JSON.parse(await readFile("qa/v9/v8-baseline.json","utf8"));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",
  args:["--no-sandbox","--enable-unsafe-swiftshader"]});
const output=[];
try {
  for(const reference of baseline) {
    const {width,height}=reference;
    const page=await browser.newPage({viewport:{width,height}});
    await page.goto(url);
    await page.locator("canvas[data-flight]").waitFor();
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(!(await page.locator("main").evaluate(el=>el.classList.contains("mobile-flight"))));
    await page.screenshot({path:`qa/v9/v9-cover-${width}.jpg`,quality:90});
    await page.getByRole("button",{name:"Explore muted",exact:true}).click();
    await page.locator("input[aria-label='Story progress']").evaluate(el=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"18");
      el.dispatchEvent(new Event("input",{bubbles:true}));
    });
    await page.waitForFunction(()=>{
      const {story}=JSON.parse(document.querySelector("canvas").dataset.flight);
      return story.id==="crew-0"&&story.fullyReadable;
    },null,{timeout:30000});
    await page.screenshot({path:`qa/v9/v9-leader-${width}.jpg`,quality:90});
    const result=await page.evaluate(()=>{
      const d=JSON.parse(document.querySelector("canvas").dataset.flight);
      const head=document.querySelector(".flight-head").getBoundingClientRect();
      const crew=document.getElementById("crew-0").getBoundingClientRect();
      return {width:innerWidth,height:innerHeight,story:d.story,model:d.model,
        head:{left:head.left,right:head.right,height:head.height},
        crew:{width:crew.width},roles:[...document.querySelectorAll("#crew-0 [data-role]")].map(el=>el.textContent.trim())};
    });
    assert.equal(result.model,"A350");
    assert.equal(result.story.required,5);
    assert.equal(result.story.total,25);
    assert.deepEqual(result.roles,reference.roles);
    assert.ok(Math.abs(result.head.height-reference.head.height)<0.1);
    assert.ok(Math.abs(result.head.left-reference.head.left)<1);
    assert.ok(Math.abs(result.head.right-reference.head.right)<1);
    assert.ok(Math.abs(result.crew.width-reference.crew.width)<1);
    output.push(result);
    console.log(`${width}x${height}: desktop cover, header and crew composition match V8 baseline`);
    await page.close();
  }
  await writeFile("qa/v9/v9-desktop.json",JSON.stringify(output,null,2));
} finally { await browser.close(); }
