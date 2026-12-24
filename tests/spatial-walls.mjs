import assert from "node:assert/strict";
import * as T from "three";
import {placeWall,projectWall} from "../components/v3/walls.ts";

function cssPoint(matrix,x,y) {
 const m=matrix.slice(9,-1).split(",").map(Number);
 const w=m[3]*x+m[7]*y+m[15];
 return [(m[0]*x+m[4]*y+m[12])/w,(m[1]*x+m[5]*y+m[13])/w];
}
for(const viewport of [{width:1366,height:768},{width:1920,height:1080},{width:390,height:844},{width:844,height:390}]){
 const camera=new T.PerspectiveCamera(42,viewport.width/viewport.height,.17,1040);
 const layout={width:viewport.width*.65,height:viewport.height*.42};
 const header=viewport.width<900?50:77;
 camera.position.set(0,0,0);
 camera.lookAt(0,0,-1); camera.updateMatrixWorld();
 const wall=placeWall(camera,layout,viewport,header,1,true,215);
 const fixedMatrix=wall.matrix.elements.slice();
 const sample=distance=>{
   camera.position.set(0,0,-distance); camera.lookAt(0,0,-distance-1); camera.updateMatrixWorld();
   return projectWall(wall,camera,viewport);
 };
 const far=sample(-260), veryFar=sample(-2200), center=sample(0), near=sample(50);
 assert.ok(far && veryFar && center && near);
 const width=pose=>Math.abs(cssPoint(pose.transform,layout.width,0)[0]-cssPoint(pose.transform,0,0)[0]);
 assert.ok(width(veryFar)<width(far) && width(far)<width(center) && width(center)<width(near));
 const tl=cssPoint(center.transform,0,0), br=cssPoint(center.transform,layout.width,layout.height);
 assert.ok(tl[0]>=0 && tl[1]>=header && br[0]<=viewport.width && br[1]<=viewport.height);
 assert.equal(sample(220),null);
 assert.equal(sample(-260).transform,far.transform);
 assert.deepEqual(wall.matrix.elements,fixedMatrix);
 console.log(viewport, "grows, passes view, reverses to identical pose");
}
