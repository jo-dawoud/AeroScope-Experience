import assert from "node:assert/strict";
import {RouteClock} from "../components/v3/spatial.ts";
import {checkpoints, crewPositions} from "../components/v3/journey.ts";
const stops=[...Object.values(checkpoints).slice(0,-1),...crewPositions,checkpoints.landing];
assert.equal(stops.length,25);
for(const hz of [15,30,60,120]){
 const c=new RouteClock(8597,stops);
 const seen=new Set();
 for(let i=0;i<99*hz;i++){seen.add(c.index);c.advance(1/hz)}
 assert.equal(seen.size,25);
 assert.equal(c.distance,c.length);
 for(let i=23;i>=0;i--){
   c.wheel(-100);
   for(let j=0;j<Math.round(2.7*hz);j++) c.advance(1/hz);
   assert.equal(c.index,i);
 }
 c.restart();
 for(let i=0;i<55*hz;i++){c.wheel(120);c.advance(1/hz)}
 assert.equal(c.distance,c.length);
 c.seek(12);
 assert.equal(c.index,12);
 c.wheel(-70);
 c.advance(.05);
 const at=c.distance;
 c.wheel(90);
 c.advance(.05);
 assert.ok(c.distance>at);
}
console.log("25 stops, cruise, reverse, seek and direction changes passed");
