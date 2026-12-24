import * as T from "three";

export type WallRegion = {x:number; y:number; width:number; height:number};
export type WallLayout = {
  width: number; height: number;
  regions?: WallRegion[];
  gap?: {x:number; y:number; width:number};
};
export type AircraftRect = {left:number; right:number; top:number; bottom:number};
export type Wall = {
  matrix: T.Matrix4;
  width: number;
  height: number;
  regions: WallRegion[];
};

// Set each wall once using a reference camera at its reading waypoint.
// CSS pixels become world units; the plane never follows the live camera.
export function placeWall(
  reference: T.PerspectiveCamera,
  layout: WallLayout,
  viewport: WallLayout,
  header: number,
  side: number,
  crew: boolean,
  depth: number,
  aircraft?: AircraftRect,
): Wall {
  reference.updateMatrixWorld();
  const {width: w, height: h} = viewport;
  const portrait = w < h;
  const margin = Math.min(24, w * .043);
  const top = header + 12;
  const beside = !portrait && !!aircraft;
  const bottom = beside ? h-header-12 : h*(portrait?.49:.47);
  const aircraftX = aircraft ? (aircraft.left+aircraft.right)/2 : w/2;
  const aircraftY = aircraft ? (aircraft.top+aircraft.bottom)/2 : (top+bottom)/2;
  let screenX:number, screenY:number, fit:number;
  if (beside && crew && layout.gap) {
    // Photo and text are two occupied regions on one fixed plane. Anchor
    // their empty corridor to the jet's projected centre at the reading point.
    const gap=layout.gap;
    fit=Math.min(1,
      (aircraftX-margin)/Math.max(1,gap.x),
      (w-margin-aircraftX)/Math.max(1,layout.width-gap.x),
      (aircraftY-top)/Math.max(1,gap.y),
      (bottom-aircraftY)/Math.max(1,layout.height-gap.y));
    fit=Math.max(.05,fit);
    screenX=aircraftX-gap.x*fit;
    screenY=aircraftY-gap.y*fit;
  } else {
    // Other desktop walls occupy the free side of the aircraft at its height.
    // In portrait keep the upper composition so the text stays readable.
    const left=beside&&!crew&&side>0 ? Math.min(w*.74,aircraft!.right+w*.018) : margin;
    const right=beside&&!crew&&side<0 ? Math.max(w*.26,aircraft!.left-w*.018) : w-margin;
    const maxWidth=(right-left)*(crew?.94:portrait?.91:1);
    fit=Math.min(1,maxWidth/layout.width,Math.max(1,bottom-top)/layout.height);
    const hw=layout.width*fit/2,hh=layout.height*fit/2;
    const desiredX=beside ? (crew?aircraftX:(left+right)/2) : w*(.5+side*(portrait?.025:crew?.08:.24));
    const centerX=T.MathUtils.clamp(desiredX,left+hw,right-hw);
    const centerY=T.MathUtils.clamp(beside?aircraftY:(top+bottom)/2,top+hh,bottom-hh);
    screenX=centerX-hw; screenY=centerY-hh;
  }
  const worldPerPx = 2 * depth * Math.tan(T.MathUtils.degToRad(reference.fov / 2)) / h;
  const origin = new T.Vector3((screenX - w/2)*worldPerPx,
    (h/2 - screenY)*worldPerPx, -depth).applyMatrix4(reference.matrixWorld);
  const axisX = new T.Vector3(1,0,0).transformDirection(reference.matrixWorld).multiplyScalar(worldPerPx * fit);
  const axisY = new T.Vector3(0,-1,0).transformDirection(reference.matrixWorld).multiplyScalar(worldPerPx * fit);
  const normal = new T.Vector3().crossVectors(axisX,axisY).normalize();
  const matrix = new T.Matrix4().makeBasis(axisX,axisY,normal).setPosition(origin);
  return {matrix, width:layout.width, height:layout.height, regions: layout.regions?.length ? layout.regions : [{x:0,y:0,width:layout.width,height:layout.height}]};
}

type ClipPoint = {x:number; y:number; z:number; w:number};

// Clip the quadrilateral itself. A diagonally offscreen corner must not keep
// an already-passed wall selected merely because its bounding box overlaps.
function intersectsViewport(corners: ClipPoint[]): boolean {
  let polygon = corners;
  const planes = [
    (p:ClipPoint)=>p.w+p.z,
    (p:ClipPoint)=>p.w+p.x,
    (p:ClipPoint)=>p.w-p.x,
    (p:ClipPoint)=>p.w+p.y,
    (p:ClipPoint)=>p.w-p.y,
  ];
  for (const plane of planes) {
    if (polygon.length===0) return false;
    if (polygon.every(p=>plane(p)>=0)) continue;
    const clipped: ClipPoint[]=[];
    for (let i=0; i<polygon.length; i++) {
      const a=polygon[i], b=polygon[(i+1)%polygon.length];
      const d=plane(a), e=plane(b);
      if (d>=0) clipped.push(a);
      if ((d>=0)!==(e>=0)) {
        const t=d/(d-e);
        clipped.push({x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t,
          z:a.z+(b.z-a.z)*t, w:a.w+(b.w-a.w)*t});
      }
    }
    polygon=clipped;
  }
  return polygon.length>=3;
}

export type ProjectedWall = {
  transform: string;
  x: number;
  y: number;
  depth: number;
  scale: number;
};

// Project the entire fixed plane (not just its center) through the live camera.
// Homogeneous CSS matrix division preserves the same perspective as WebGL.
export function projectWall(wall: Wall, camera: T.PerspectiveCamera, viewport: WallLayout): ProjectedWall | null {
  const m = new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(wall.matrix);
  const a = m.elements;
  const {width:w,height:h} = viewport;
  const occupied = wall.regions.some(r=>{
    const corners=[[r.x,r.y],[r.x+r.width,r.y],[r.x+r.width,r.y+r.height],[r.x,r.y+r.height]].map(([x,y])=>({
      x:a[0]*x+a[4]*y+a[12],
      y:a[1]*x+a[5]*y+a[13],
      z:a[2]*x+a[6]*y+a[14],
      w:a[3]*x+a[7]*y+a[15],
    }));
    return intersectsViewport(corners);
  });
  // An empty corridor is not an obstacle: once both occupied regions
  // have passed out of view, advance to the following wall.
  if (!occupied) return null;
  const x=wall.width/2, y=wall.height/2;
  const z=a[3]*x+a[7]*y+a[15];
  // The plane's front is visible only when in front of the camera;
  // CSS will clip the portion crossing its positive-w boundary.
  const norm=Math.max(1,Math.abs(z));
  const col=(i:number)=>[(a[i]+a[i+3])*w/(2*norm),(a[i+3]-a[i+1])*h/(2*norm),0,a[i+3]/norm];
  const matrix=[...col(0),...col(4),0,0,1,0,...col(12)];
  if (!matrix.every(Number.isFinite)) return null;
  return {
    transform:`matrix3d(${matrix.join(",")})`,
    x:z>0?(1+(a[0]*x+a[4]*y+a[12])/z)*w/2:0,
    y:z>0?(1-(a[1]*x+a[5]*y+a[13])/z)*h/2:0,
    depth:z,
    scale: z>0? Math.hypot(a[0],a[1])*h/(2*z):0,
  };
}


// The route is ordered front to back. Only the first physically visible
// wall is exposed; all later walls retain their fixed world positions.
// No stage timer, opacity animation, or direction-specific reveal.
export function selectWall(count:number, project:(index:number)=>ProjectedWall|null) {
  for(let index=0; index<count; index++) {
    const wall=project(index);
    if (wall) return {index, wall};
  }
  return null;
}
