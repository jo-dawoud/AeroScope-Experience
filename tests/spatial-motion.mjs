import assert from "node:assert/strict";
import {RouteClock} from "../components/v3/spatial.ts";
import {checkpoints, crewPositions} from "../components/v3/journey.ts";
const stops=[...Object.values(checkpoints),...crewPositions].sort((a,b)=>a-b);
assert.equal(stops[1],crewPositions[0]);
assert.equal(stops[6],crewPositions[5]);
assert.equal(stops[7],checkpoints["q-a"]);
assert.equal(stops.length,25);
for(const hz of [15,30,60,120]){
 const c=new RouteClock(8597,stops,1);
 const seen=new Set();
 let readable = 0;
 for(let i=0;i<105*hz;i++){
   seen.add(c.index);
   const offset = c.offset(stops.indexOf(crewPositions[0]));
   if(offset >= -0.31 && offset < 0.32) readable += 1/hz;
   c.advance(1/hz);
 }
 console.log(hz, readable);
 assert.ok(Math.abs(readable - 5.5) < 0.2);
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
const visibleClock=new RouteClock(8597,stops,1);
visibleClock.seek(7);
visibleClock.distance+=50;
visibleClock.wheel(-120,8);
for(let i=0;i<120;i++) visibleClock.advance(1/60);
assert.equal(visibleClock.index,7);
assert.equal(visibleClock.distance,visibleClock.stations[7]);
console.log("25 stops, cruise, reverse, seek, visible-wall navigation and direction changes passed");
