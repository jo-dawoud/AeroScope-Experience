import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true,deviceScaleFactor:Number(process.env.TEST_DPR||1)});
 page.on('pageerror',err=>console.error(err));
 await page.goto(process.env.TEST_URL||'http://localhost:3000');
 await page.getByText('Explore muted',{exact:true}).click({timeout:60000});
 await page.waitForSelector('.is-open canvas[data-flight]');
 const read=()=>page.evaluate(()=>JSON.parse(document.querySelector('canvas[data-flight]').dataset.flight));
 const jump=async i=>{
  await page.locator('input[type=range]').evaluate((el,i)=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(i));
    el.dispatchEvent(new Event('input',{bubbles:true}));
  },i);
  await page.waitForFunction(i=>JSON.parse(document.querySelector('canvas[data-flight]').dataset.flight).story.index===i,i,{timeout:25000});
 };
 for(const [width,height] of [[1366,768],[390,844],[844,390],[1920,1080]]){
  await page.setViewportSize({width,height});
  for(const i of [5,7,12,18,24]){
   await jump(i);
   const f=await read();
   const box=await page.locator('#'+f.story.id).boundingBox();
   console.log(width,i,JSON.stringify(box),f.aircraftBounds?.top);
   assert.ok(box.x>=-1 && box.y>=-1 && box.x+box.width<=width+1 && box.y+box.height<=height+1);
   if(process.env.CAPTURE) await page.screenshot({scale:'css',path:'/tmp/qa-'+width+'-'+i+'.jpg'});
  }
  await jump(8);
  if(width===390){
    await page.evaluate(()=>{
      const root=document.querySelector('main');
      for(const [type,clientY] of [['touchstart',140],['touchmove',280]])
        root.dispatchEvent(new TouchEvent(type,{touches:[new Touch({identifier:0,target:root,clientY})],cancelable:true}));
    });
  }else { await page.mouse.move(width/2,height/2); await page.mouse.wheel(0,-140); }
  await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.flight).story.index===7,null,{timeout:25000});
  assert.equal((await read()).story.id,'normalize');
 }
} finally {await browser.close()}
