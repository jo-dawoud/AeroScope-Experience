import assert from "node:assert/strict";
import * as T from "three";
import {readFileSync} from "node:fs";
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

import {selectWall} from "../components/v3/walls.ts";
import {checkpoints,crewPositions,routePointCount} from "../components/v3/journey.ts";
import {extendRoute} from "../components/v3/route-extension.ts";

// Recreate the production route and chase framing without a graphics driver.
const route = new T.CatmullRomCurve3(Array.from({length:routePointCount},(_,i)=>
  new T.Vector3(137*Math.sin(i*.53),40+35*Math.sin(i*.46)+17*Math.sin(i*.89),-i*255)),false,"centripetal");
route.arcLengthDivisions=9000;
route.updateArcLengths();
const path=extendRoute(route);
const stops=[
 ...Object.values(checkpoints).map((u,i)=>({u,side:i%2?1:-1,crew:false,arrival:u===1})),
 ...crewPositions.map((u,i)=>({u,side:i%2?1:-1,crew:true,arrival:false})),
].sort((a,b)=>a.u-b.u);
const up=new T.Vector3(0,1,0);
// Load actual aircraft positions from the repository's GLB without its texture.
const bytes=readFileSync(new URL("../public/models/a350.glb",import.meta.url));
const jsonBytes=bytes.readUInt32LE(12);
const glb=JSON.parse(bytes.subarray(20,20+jsonBytes).toString());
const node=glb.nodes[0], mesh=glb.meshes[node.mesh], acc=glb.accessors[mesh.primitives[0].attributes.POSITION];
const buf=glb.bufferViews[acc.bufferView], start=28+jsonBytes+(buf.byteOffset??0)+(acc.byteOffset??0);
const transform=new T.Matrix4().compose(new T.Vector3(...node.translation),new T.Quaternion(...node.rotation),new T.Vector3(...node.scale));
const modelVertices=Array.from({length:acc.count},(_,i)=>new T.Vector3(
 bytes.readFloatLE(start+i*12),bytes.readFloatLE(start+i*12+4),bytes.readFloatLE(start+i*12+8)).applyMatrix4(transform));
const modelBounds=new T.Box3().setFromPoints(modelVertices), modelCenter=modelBounds.getCenter(new T.Vector3());
const correction=new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),new T.Vector3(0,0,-1));
const modelScale=20.3/modelBounds.getSize(new T.Vector3()).z;
for(const v of modelVertices)v.sub(modelCenter).applyQuaternion(correction).multiplyScalar(modelScale);
function aircraftBounds(reference,distance,viewport){
  const point=path.point(distance,new T.Vector3()), direction=path.tangent(distance,new T.Vector3());
  const pose=new T.Matrix4().lookAt(new T.Vector3(),direction,up).setPosition(point);
  const box={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
  reference.updateMatrixWorld();
  for(const v of modelVertices){
   const p=v.clone().applyMatrix4(pose).project(reference);
   const x=(1+p.x)*viewport.width/2,y=(1-p.y)*viewport.height/2;
   box.left=Math.min(box.left,x);box.right=Math.max(box.right,x);
   box.top=Math.min(box.top,y);box.bottom=Math.max(box.bottom,y);
  }
  return box;
}
const cruise=path.length/98;
for (const viewport of [{width:1366,height:768},{width:1920,height:1080},{width:390,height:844},{width:844,height:390}]){
 const camera=new T.PerspectiveCamera(42,viewport.width/viewport.height,.17,1040);
 const ref=camera.clone(), portrait=camera.aspect<1, header=viewport.width<900?50:77;
 const stations=stops.map(s=>s.u*path.length);
 function frame(distance,crew,arrival,rail,position,focus,speed=cruise){
   const p=path.point(distance,new T.Vector3()), direction=path.tangent(distance,new T.Vector3());
   const side=new T.Vector3().crossVectors(direction,up).normalize();
   const trailing=(portrait?Math.max(83,40/camera.aspect):43)+arrival*14+crew*(portrait?9:20)+Math.min(12,Math.max(0,speed-32)*.05);
   position.copy(p).addScaledVector(direction,-trailing).addScaledVector(side,portrait?0:6.8*rail*(1-.8*crew)-2.4);
   position.y+=10.2+arrival*8;
   focus.copy(p).addScaledVector(direction,24).addScaledVector(side,portrait?0:5.7*rail*(1-.86*crew)-arrival*5.5);
   focus.y+=portrait?17:2+arrival*6.5;
 }
 const focus=new T.Vector3(), chase=new T.Vector3(), aim=new T.Vector3();
 const walls=stops.map((s,i)=>{
   frame(stations[i],Number(s.crew),Number(s.arrival),s.side*.88,ref.position,focus,s.arrival?0:cruise);
   ref.lookAt(focus);
   const layout={width:viewport.width*(s.crew?.94:portrait?.89:.40),height:viewport.height*(s.crew?.50:.36)};
   const bounds=aircraftBounds(ref,stations[i],viewport);
   if(s.crew&&!portrait){
    layout.width=Math.min(layout.width,1800);
    const gap=viewport.width*.36,col=(layout.width-gap)/2;
    const ph=Math.min(viewport.height*.43,440),pw=Math.min(col,ph*.75),labelHeight=viewport.height*.04;
    const th=viewport.height*(i===1?.46:.34),body=Math.max(ph,th);
    layout.height=body+labelHeight;
    const photo={x:(s.side===1?col+gap:0)+(col-pw)/2,y:labelHeight+(body-ph)/2,width:pw,height:ph};
    const copy={x:s.side===1?0:col+gap,y:labelHeight+(body-th)/2,width:col,height:th};
    layout.regions=[photo,copy,{x:0,y:0,width:Math.min(160,col),height:labelHeight}];
    const [left,right]=[photo,copy].sort((a,b)=>a.x-b.x);
    layout.gap={x:(left.x+left.width+right.x)/2,y:labelHeight+body/2,width:right.x-left.x-left.width};
   }
   const wall=placeWall(ref,layout,viewport,header,s.side,s.crew,s.crew?185:145,s.arrival?undefined:bounds);
   if(!s.crew&&!s.arrival&&!portrait){
    const pose=projectWall(wall,ref,viewport);
    const tl=cssPoint(pose.transform,0,0),br=cssPoint(pose.transform,layout.width,layout.height);
    assert.ok(s.side<0?br[0]<=bounds.left:tl[0]>=bounds.right,`ordinary wall overlaps the aircraft at ${i}`);
    assert.ok(Math.abs((tl[1]+br[1])/2-(bounds.top+bounds.bottom)/2)<viewport.height*.17);
   }
   if(s.crew&&!portrait){
    const pose=projectWall(wall,ref,viewport);
    const gap=cssPoint(pose.transform,layout.gap.x,layout.gap.y);
    assert.ok(Math.abs(gap[0]-(bounds.left+bounds.right)/2)<.1);
    assert.ok(Math.abs(gap[1]-(bounds.top+bounds.bottom)/2)<.1);
    const [left,right]=layout.regions.slice(0,2).sort((a,b)=>a.x-b.x);
    const gapL=cssPoint(pose.transform,left.x+left.width,left.y)[0],gapR=cssPoint(pose.transform,right.x,right.y)[0];
    assert.ok(gapL<=bounds.left && gapR>=bounds.right,`aircraft overlaps crew at ${i}: ${gapL},${bounds.left},${bounds.right},${gapR}`);
   }
   return wall;
 });
 const project=i=>projectWall(walls[i],camera,viewport);
 for(let i=0;i<stops.length;i++){
   const s=stops[i];
   frame(stations[i],Number(s.crew),Number(s.arrival),s.side*.88,camera.position,focus,s.arrival?0:cruise);
   camera.lookAt(focus);camera.updateMatrixWorld();
   assert.equal(selectWall(walls.length,project)?.index,i,`reading point ${i}`);
 }

 let previous=-1, crew=0, arrival=0, rail=stops[0].side*.88, seen=new Set(), entryRatios=[];
 const samples=[];
 let distance=0;
 for(let frameIndex=0;distance<=path.length;frameIndex++,distance=Math.min(path.length+1,distance+5)){
   let index=0;
   while(index<stations.length-1&&distance>=(stations[index]+stations[index+1])/2) index++;
   const s=stops[index],dt=5/cruise;
   crew+=(Number(s.crew)-crew)*(1-Math.exp(-2.6*dt));
   arrival+=(Number(s.arrival)-arrival)*(1-Math.exp(-1.6*dt));
   rail+=(s.side*.88-rail)*(1-Math.exp(-2.4*dt));
   frame(distance,crew,arrival,rail,chase,aim);
   if(frameIndex===0){camera.position.copy(chase);focus.copy(aim);}
   else {camera.position.lerp(chase,1-Math.exp(-6.4*dt));focus.lerp(aim,1-Math.exp(-7.2*dt));}
   camera.lookAt(focus);camera.updateMatrixWorld();
   const selected=selectWall(walls.length,project);
   if(selected){
     assert.ok(selected.index>=previous,`wall reappeared forward: ${previous} → ${selected.index} @ ${distance}`);
     if(selected.index!==previous){
       assert.ok(previous<0||!project(previous)||selected.index===previous);
       seen.add(selected.index);
       if(previous>=0) {
         const pose=selected.wall;
         const nominalDepth=stops[selected.index].crew?185:145;
         entryRatios.push(nominalDepth/pose.depth);
       }
       previous=selected.index;
     }
   }
   if(frameIndex%15===0) samples.push({position:camera.position.clone(),quaternion:camera.quaternion.clone(),index:selected?.index??-1});
 }
 assert.equal(seen.size,stops.length,`missed walls: ${stops.map((_,i)=>i).filter(i=>!seen.has(i))}`);
 assert.ok(Math.max(...entryRatios)<.8,`next wall appears too large: ${Math.max(...entryRatios)}`);
 // Reversing the same camera path must replay the exact same visibility choices.
 for(const sample of samples.reverse()){
   camera.position.copy(sample.position);camera.quaternion.copy(sample.quaternion);camera.updateMatrixWorld();
   assert.equal(selectWall(walls.length,project)?.index??-1,sample.index);
 }
 console.log(viewport,"25 sequential walls; largest relative entry size",Math.max(...entryRatios).toFixed(2));
}
