import { RouteClock } from "./spatial";
import { placeWall, projectWall, type Wall, type WallLayout, type AircraftRect } from "./walls";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { ConvexHull } from "three/addons/math/ConvexHull.js";
import { clamp, damp, smooth } from "./motion";
import type { ScreenRect } from "./composition";
import { checkpoints as stops, routePointCount } from "./journey";
import { extendRoute } from "./route-extension";

const up = new T.Vector3(0, 1, 0);
const glbNose = new T.Vector3(1, 0, 0);
const forwardAxis = new T.Vector3(0, 0, -1);
const correction = new T.Quaternion().setFromUnitVectors(glbNose, forwardAxis);
const fogDay = new T.Color("#badbf0"),
  fogStorm = new T.Color("#718fae");
const vertex = `
varying vec3 skyDirection;
void main() {
  skyDirection = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;
const fragment = `
varying vec3 skyDirection;
uniform float storm;
uniform float arrival;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
void main(){
  vec3 d=normalize(skyDirection);
  float elevation=d.y;
  vec3 horizon=mix(vec3(.795,.886,.95), vec3(.55,.667,.78),storm);
  vec3 zenith=mix(vec3(.27,.56,.795),vec3(.25,.39,.55),storm);
  zenith=mix(zenith,vec3(.47,.68,.83),arrival*.42);
  vec3 c=mix(horizon,zenith,smoothstep(-.14,.68,elevation));
  c=mix(c,mix(vec3(.65,.80,.91),vec3(.43,.56,.70),storm),smoothstep(.01,.58,-elevation));
  vec3 s=normalize(vec3(-.52,.32,-.84));
  float sun=max(0.,dot(d,s));
  c+=vec3(.19,.16,.112)*pow(sun,10.)+vec3(.17,.15,.11)*pow(sun,62.);
  c+=vec3(.38,.34,.28)*smoothstep(.9990,.99955,sun)*(1.-storm*.85);
  vec2 p=d.xz/(max(.07,elevation)+.13);
  float cirrus=noise(p*3.7)+noise(p*9.)*.42+noise(p*17.)*.18;
  c=mix(c,vec3(.91,.95,1.),smoothstep(.84,1.34,cirrus)*smoothstep(.02,.35,elevation)*(.25-storm*.1));
  gl_FragColor=vec4(c,1.);
}`;

type Cloud = { sprite: T.Sprite; u: number };
type Atmosphere = { u: number; side: number; crew: boolean; arrival: boolean };
export type FlightSample = {
  distance: number;
  length: number;
  progress: number;
  velocity: number;
  storm: number;
  storyAir: number;
  finish: number;
  bank: number;
  alignment: number;
  chase: number;
  heading: number;
  position: number[];
  camera: number[];
  modelForward: number[];
  tangent: number[];
  dt: number;
  visibleClouds: number;
  coverOcclusion: number;
  aircraftBounds: ScreenRect | null;
};

export async function createWorld(
  canvas: HTMLCanvasElement,
  onLoad: (percent: number) => void,
  stopsOnRoute: Atmosphere[],
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.1));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(fogDay, 0.00265);
  const studio = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(studio, 0.06);
  studio.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.85;
  const sun = new T.DirectionalLight("#fff3dc", 2.7);
  sun.position.set(-80, 100, 50);
  scene.add(sun, new T.HemisphereLight("#e8f6ff", "#93b3d8", 1.27));
  const sky = new T.Mesh(
    new T.SphereGeometry(945, 24, 16),
    new T.ShaderMaterial({
      uniforms: { storm: { value: 0 }, arrival: { value: 0 } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: vertex,
      fragmentShader: fragment,
    }),
  );
  sky.renderOrder = -3;
  scene.add(sky);

  const manager = new T.LoadingManager();
  manager.onProgress = (_, loaded, total) =>
    onLoad(Math.min(99, Math.round((loaded / total) * 100)));
  const loader = new GLTFLoader(manager);
  const textures = new T.TextureLoader(manager);
  let gltf, maps: T.Texture[];
  try {
    const [aircraft, ...cloudMaps] = await Promise.all([
      loader.loadAsync("/models/a350.glb"),
      ...Array.from({ length: 8 }, (_, i) =>
        textures.loadAsync("/clouds/bank-" + i + ".webp"),
      ),
    ]);
    gltf = aircraft;
    maps = cloudMaps;
  } catch (error) {
    sky.geometry.dispose();
    sky.material.dispose();
    environment.dispose();
    renderer.dispose();
    throw error;
  }
  const aircraft = gltf.scene;
  const bounds = new T.Box3().setFromObject(aircraft);
  const center = bounds.getCenter(new T.Vector3());
  const size = bounds.getSize(new T.Vector3());
  // glTF scene bounds and vertex distribution identify +X as the nose.
  aircraft.position.sub(center);
  aircraft.traverse((node) => {
    if (node instanceof T.Mesh) {
      for (const material of Array.isArray(node.material)
        ? node.material
        : [node.material]) {
        if (material instanceof T.MeshStandardMaterial) {
          material.roughness = 0.46;
          material.metalness = 0.13;
          material.envMapIntensity = 1.22;
        }
      }
    }
  });
  const fit = new T.Group();
  fit.add(aircraft);
  fit.quaternion.copy(correction);
  fit.scale.setScalar(20.3 / size.z);
  const bankFrame = new T.Group();
  bankFrame.add(fit);
  const jet = new T.Group();
  jet.add(bankFrame);
  scene.add(jet);
  // Cache only the hull vertices of the normalized model. For a model fully in
  // front of the camera they enclose every projected triangle, including banks.
  const hull = new Set<T.Vector3>();
  for (const face of new ConvexHull().setFromObject(bankFrame).faces) {
    let edge = face.edge;
    do {
      hull.add(edge.head().point);
      edge = edge.next;
    } while (edge !== face.edge);
  }

  const route = new T.CatmullRomCurve3(
    Array.from(
      { length: routePointCount },
      (_, i) =>
        new T.Vector3(
          137 * Math.sin(i * 0.53) - 137 * Math.sin(0),
          40 + 35 * Math.sin(i * 0.46) + 17 * Math.sin(i * 0.89),
          -i * 255,
        ),
    ),
    false,
    "centripetal",
  );
  route.arcLengthDivisions = 9000;
  route.updateArcLengths();
  const flightPath = extendRoute(route);
  const clock = new RouteClock(flightPath.length, stopsOnRoute.map(stop => stop.u), stopsOnRoute.findIndex(stop => stop.crew));
  let walls: Wall[] = [];
  function project(index: number) {
    const wall = walls[index];
    return wall ? projectWall(wall, camera, {width:viewportWidth,height:viewportHeight}) : null;
  }
  function setWalls(layouts: WallLayout[], header: number) {
    const reference = new T.PerspectiveCamera(42, camera.aspect, camera.near, camera.far);
    const portrait=reference.aspect<1;
    walls=layouts.map((layout,i)=>{
      const stop=stopsOnRoute[i];
      const distance=clock.stations[i];
      const point=flightPath.point(distance,new T.Vector3());
      const direction=flightPath.tangent(distance,new T.Vector3());
      const side=new T.Vector3().crossVectors(direction,up).normalize();
      const crew=stop.crew?1:0, arrival=stop.arrival?1:0;
      // Match the normal chase composition at the reading marker,
      // then fix the plane's position and basis in world coordinates.
      const trailing=(portrait?Math.max(83,40/reference.aspect):43)+arrival*14+crew*(portrait?9:20)+
        (arrival?0: Math.min(12,Math.max(0,clock.cruise-IDLE_FOR_FOV)*.05));
      const rail=stop.side*.88;
      reference.position.copy(point).addScaledVector(direction,-trailing)
        .addScaledVector(side,portrait?0:6.8*rail*(1-.8*crew)-2.4);
      reference.position.y+=10.2+arrival*8;
      const aim=point.clone().addScaledVector(direction,24)
        .addScaledVector(side,portrait?0:5.7*rail*(1-.86*crew)-arrival*5.5);
      aim.y+=portrait?17:2+arrival*6.5;
      reference.lookAt(aim);
      reference.updateMatrixWorld();
      const pose=new T.Matrix4().lookAt(new T.Vector3(),direction,up).setPosition(point);
      const box:AircraftRect={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
      for(const vertex of hull){
        const projected=vertex.clone().applyMatrix4(pose).project(reference);
        const x=(1+projected.x)*viewportWidth/2,y=(1-projected.y)*viewportHeight/2;
        box.left=Math.min(box.left,x); box.right=Math.max(box.right,x);
        box.top=Math.min(box.top,y); box.bottom=Math.max(box.bottom,y);
      }
      const depth=stop.crew?185:145;
      // Keep arrival's QR in its familiar reading position.
      return placeWall(reference,layout,{width:viewportWidth,height:viewportHeight},header,stop.side,stop.crew,depth,stop.arrival?undefined:box);
    });
  }
  const camera = new T.PerspectiveCamera(42, 1, 0.17, 1040);
  const viewFocus = new T.Vector3(),
    chasePosition = new T.Vector3();
  const p = new T.Vector3(),
    tangent = new T.Vector3(),
    later = new T.Vector3(),
    right = new T.Vector3(),
    target = new T.Vector3();
  const front = new T.Vector3(),
    cameraOffset = new T.Vector3(),
    craftWorld = new T.Quaternion(),
    look = new T.Matrix4();
  const projection = new T.Vector3();
  const modelView = new T.Matrix4();
  let viewportWidth = 1,
    viewportHeight = 1;
  const scratch = new T.Vector3(),
    streakPoint = new T.Vector3(),
    streakEnd = new T.Vector3();
  const cloudTint = new T.Color();
  let random = 94276;
  function rng() {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    return random / 4294967296;
  }
  const materials = maps.map((map) => {
    map.colorSpace = T.SRGBColorSpace;
    return new T.SpriteMaterial({
      map,
      depthWrite: false,
      transparent: true,
      alphaTest: 0.008,
      toneMapped: false,
    });
  });
  const clouds: Cloud[] = [];
  const pathRight = new T.Vector3();
  function cloud(
    u: number,
    x: number,
    y: number,
    width: number,
    variation: number,
  ) {
    const routeU = Math.min(u, 1);
    const direction = route.getTangentAt(routeU);
    const f = route
      .getPointAt(routeU)
      .addScaledVector(direction, Math.max(0, u - 1) * clock.length);
    pathRight.crossVectors(direction, up).normalize();
    const sprite = new T.Sprite(materials[variation % materials.length]);
    sprite.position.copy(f).addScaledVector(pathRight, x);
    sprite.position.y += y;
    sprite.scale.set(width, width * (0.7 + rng() * 0.19), 1);
    sprite.visible = false;
    scene.add(sprite);
    clouds.push({ sprite, u });
  }
  // Lower cloud deck, corridor banks, and high wisps occupy distinct depth bands.
  for (let i = 0; i < 446; i++) {
    const u = i / 446,
      side = i % 2 ? 1 : -1;
    cloud(u, side * (25 + rng() * 166), -23 - rng() * 31, 77 + rng() * 86, i);
    if (i % 2 === 0)
      cloud(
        u,
        -side * (25 + rng() * 70),
        -10 + rng() * 34,
        40 + rng() * 66,
        i + 3,
      );
    if (i % 6 === 0)
      cloud(
        u,
        side * (126 + rng() * 180),
        38 + rng() * 85,
        120 + rng() * 84,
        i + 5,
      );
  }
  for (const [i, u] of [
    0.068,
    0.182,
    stops.audit + 0.016,
    stops.normalize + 0.004,
    stops.cancellations,
    0.885,
    0.964,
  ].entries()) {
    cloud(u, 7, -5, 138, i + 2);
    cloud(u + 0.004, -17, 1, 94, i + 5);
  }
  for (let i = 0; i < 33; i++) {
    const u = stops.audit - 0.022 + i * 0.0022;
    cloud(
      u,
      (i % 2 ? 1 : -1) * (18 + rng() * 59),
      -17 + rng() * 10,
      63 + rng() * 52,
      i,
    );
  }
  for (let i = 0; i < 21; i++) {
    const u = 1.006 + i * 0.0037,
      side = i % 2 ? 1 : -1;
    cloud(u, side * (56 + rng() * 117), -37 - rng() * 25, 80 + rng() * 86, i);
  }
  clouds.sort((a, b) => a.u - b.u);
  const visible = new Set<Cloud>();
  const nextVisible = new Set<Cloud>();
  const extensionClouds = Array.from({ length: 56 }, (_, index) => {
    const sprite = new T.Sprite(materials[index % materials.length]);
    sprite.visible = false;
    scene.add(sprite);
    return { sprite, band: Infinity, outside: false };
  });
  const cloudPoint = new T.Vector3(), cloudHeading = new T.Vector3();
  function refreshExtension(distance: number) {
    const spacing = 23;
    const start = Math.floor((distance - 350) / spacing);
    for (let k = 0; k < extensionClouds.length; k++) {
      const band = start + k;
      const slot = ((band % extensionClouds.length) + extensionClouds.length) % extensionClouds.length;
      const entry = extensionClouds[slot];
      if (entry.band === band) continue;
      entry.band = band;
      const station = band * spacing;
      entry.outside = station < 0 || station > clock.length * 1.08;
      if (!entry.outside) continue;
      const hash = (salt: number) => (Math.imul(band ^ salt, 1597334677) >>> 0) / 4294967296;
      flightPath.point(station, cloudPoint);
      flightPath.tangent(station, cloudHeading);
      pathRight.crossVectors(cloudHeading, up).normalize();
      const side = band % 2 === 0 ? 1 : -1;
      const bank = band % 4 === 0;
      const upper = band % 9 === 0;
      const width = (bank ? 47 : 78) + 78 * hash(14839);
      entry.sprite.position.copy(cloudPoint)
        .addScaledVector(pathRight, side * ((bank ? 12 : 38) + 102 * hash(6943)));
      entry.sprite.position.y += upper ? 30 + 45 * hash(5781) : -9 - 49 * hash(3847);
      entry.sprite.scale.set(width, width * (0.7 + 0.19 * hash(911)), 1);
    }
  }
  const streakData = new Float32Array(36 * 6);
  const streakGeo = new T.BufferGeometry().setAttribute(
    "position",
    new T.BufferAttribute(streakData, 3),
  );
  const streakMat = new T.LineBasicMaterial({
    color: 0xf6fcff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const streaks = new T.LineSegments(streakGeo, streakMat);
  streaks.frustumCulled = false;
  scene.add(streaks);
  const streakSeeds = Array.from({ length: 36 }, () => [
    rng() - 0.5,
    rng() - 0.5,
    rng(),
  ]);
  const dataPoints = new Float32Array(980 * 3);
  for (let i = 0; i < dataPoints.length; i += 3) {
    const dataU =
      stops.scale - 0.025 + rng() * (stops.processed - stops.scale + 0.06);
    const point = route.getPointAt(dataU);
    point.x += (rng() - 0.5) * 116;
    point.y += (rng() - 0.5) * 42;
    point.toArray(dataPoints, i);
  }
  const field = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(dataPoints, 3),
    ),
    new T.PointsMaterial({
      color: "#e8f8ff",
      size: 0.31,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  scene.add(field);
  const fieldCenter = route.getPointAt((stops.scale + stops.processed) / 2);

  function projectAircraft(): ScreenRect | null {
    modelView.multiplyMatrices(camera.matrixWorldInverse, bankFrame.matrixWorld);
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    for (const point of hull) {
      projection.copy(point).applyMatrix4(modelView);
      if (!(projection.z < -camera.near && projection.z > -camera.far))
        return null;
      projection.applyMatrix4(camera.projectionMatrix);
      const x = ((1 + projection.x) * viewportWidth) / 2;
      const y = ((1 - projection.y) * viewportHeight) / 2;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    return { left, top, right, bottom };
  }

  let lastRoll = 0,
    currentRail = 0,
    elapsed = 0,
    entrance = 0,
    storyAir = 0,
    crew = 0,
    finish = 0,
    initialized = false;
  function draw(
    dt: number,
    live: boolean,
    keepCoverFraming: boolean,

  ): FlightSample {
    if (live) {
      const steps = Math.max(1, Math.ceil(dt / 0.03));
      for (let i = 0; i < steps; i++) clock.advance(dt / steps);
      elapsed += dt;
    }
    entrance = damp(entrance, live && !keepCoverFraming ? 1 : 0, 1.7, dt);
    const story = stopsOnRoute[clock.index];
    const u = clock.distance / clock.length;
    flightPath.point(clock.distance, p);
    flightPath.tangent(clock.distance, tangent);
    flightPath.tangent(clock.distance + clock.length * 0.006, later);
    right.crossVectors(tangent, up).normalize();
    storyAir = u;
    crew = initialized ? damp(crew, story.crew ? 1 : 0, 2.6, dt) : Number(story.crew);
    finish = initialized ? damp(finish, story.arrival ? 1 : 0, 1.6, dt) : Number(story.arrival);
    const storm =
      smooth(stops.scale + 0.016, stops.audit + 0.006, storyAir) *
      (1 - smooth(stops.normalize - 0.006, stops.processed - 0.008, storyAir));
    const clearAir =
      smooth(stops.validate, stops.processed, storyAir) *
      (1 - smooth(stops.carriers, stops.clarity, storyAir));
    const targetBank = clamp(
      -later.dot(right) * 9 * (0.65 + Math.abs(clock.speed) / 230),
      -0.54,
      0.54,
    );
    lastRoll = damp(lastRoll, targetBank, 3.1, dt);
    jet.position.copy(p);
    look.lookAt(scratch.set(0, 0, 0), tangent, up);
    jet.quaternion.setFromRotationMatrix(look);
    bankFrame.rotation.z =
      lastRoll + (0.018 + storm * 0.027) * Math.sin(elapsed * 1.8);
    bankFrame.position.y = 0.2 * Math.sin(elapsed * 1.65);
    fit.getWorldQuaternion(craftWorld);
    front.copy(glbNose).applyQuaternion(craftWorld);
    currentRail = initialized ? damp(currentRail, story.side * 0.88, 2.4, dt) : story.side * .88;
    const close = keepCoverFraming ? 1 : 1 - smooth(0, 0.085, Math.abs(u));
    const reverseSpeed = Math.max(0, -clock.speed);
    // In reverse, camera damping brings the aircraft closer to the lens. Lead
    // the chase position backward by its damping lag to keep the whole jet in view.
    const reverseLead = reverseSpeed / 6.4 + 7 * smooth(15, 75, reverseSpeed);
    const trailing =
      (camera.aspect < 1 ? Math.max(83,40/camera.aspect) : 43) +
      finish * 14 +
      crew * (camera.aspect < 1 ? 9 : 20) +
      reverseLead +
      Math.min(12, Math.max(0, clock.speed - IDLE_FOR_FOV) * 0.05);
    chasePosition
      .copy(p)
      .addScaledVector(tangent, -trailing)
      .addScaledVector(right, camera.aspect < 1 ? 0 : 6.8 * currentRail * (1 - 0.8 * crew) - 2.4);
    chasePosition.y += 10.2 + finish * 8;
    target
      .copy(p)
      .addScaledVector(tangent, 24)
      .addScaledVector(right, camera.aspect < 1 ? 0 : 5.7 * currentRail * (1 - 0.86 * crew) - finish * 5.5);
    target.y += camera.aspect < 1 ? 17 : 2 + finish * 6.5;
    if (entrance < 0.995) {
      // Connect the cover's three-quarter view to the chase rail in one camera move.
      const coverOffset = new T.Vector3()
        .copy(p)
        .addScaledVector(tangent, -28)
        .addScaledVector(right, 34);
      if (camera.aspect < 1) coverOffset.sub(p).normalize().multiplyScalar(45/camera.aspect).add(p);
      coverOffset.y += 9;
      chasePosition.lerp(coverOffset, (1 - entrance) * close);
      const screenRight = p.clone().sub(coverOffset).cross(up).normalize();
      const coverFocus = p
        .clone()
        .addScaledVector(screenRight, -14.5 * Math.min(1, camera.aspect / 1.65))
        .addScaledVector(up, 2);
      if (camera.aspect < 1) coverFocus.copy(p).addScaledVector(up,7/camera.aspect);
      target.lerp(coverFocus, (1 - entrance) * close);
    }
    if (!initialized) {
      camera.position.copy(chasePosition);
      viewFocus.copy(target);
      initialized = true;
    } else {
      camera.position.lerp(chasePosition, 1 - Math.exp(-dt * 6.4));
      viewFocus.lerp(target, 1 - Math.exp(-dt * 7.2));
    }
    camera.lookAt(viewFocus);
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);
    sky.material.uniforms.storm.value = storm;
    sky.material.uniforms.arrival.value = finish;
    (scene.fog as T.FogExp2).color.copy(fogDay).lerp(fogStorm, storm);
    (scene.fog as T.FogExp2).density =
      0.00245 + 0.00135 * storm - 0.00055 * clearAir;
    sun.intensity = 2.7 - storm * 1.3 + clearAir * 0.42;
    cloudTint.setRGB(1 - storm * 0.265, 1 - storm * 0.16, 1 - storm * 0.06);
    for (const material of materials) material.color.copy(cloudTint);
    let visibleClouds = 0,
      coverOcclusion = 0;
    let low = 0,
      high = clouds.length;
    const minU = u - 0.024;
    const maxU = u + 0.088 - clearAir * 0.01;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (clouds[middle].u < minU) low = middle + 1;
      else high = middle;
    }
    nextVisible.clear();
    for (let i = low; i < clouds.length && clouds[i].u < maxU; i++) {
      const entry = clouds[i];
      const d2 = entry.sprite.position.distanceToSquared(camera.position);
      if (d2 >= 640 * 640 || (!live && entry.u <= 0.012 && d2 <= 10000))
        continue;
      // Leave a clear corridor between the chase camera and the jet.
      if (live && entry.u < u + .001 && d2 < (trailing + 36)**2) continue;
      entry.sprite.visible = true;
      nextVisible.add(entry);
      if (d2 < 2304)
        coverOcclusion = Math.max(
          coverOcclusion,
          (1 - smooth(10, 48, Math.sqrt(d2))) * 0.78,
        );
    }
    for (const entry of visible)
      if (!nextVisible.has(entry)) entry.sprite.visible = false;
    visible.clear();
    for (const entry of nextVisible) visible.add(entry);
    visibleClouds = visible.size;
    refreshExtension(clock.distance);
    for (const { sprite, outside } of extensionClouds) {
      const d2 = sprite.position.distanceToSquared(camera.position);
      sprite.visible = outside && live && d2 < 640 * 640;
      if (!sprite.visible) continue;
      visibleClouds++;
      if (d2 < 2304) coverOcclusion = Math.max(coverOcclusion, (1 - smooth(10, 48, Math.sqrt(d2))) * 0.78);
    }
    for (const material of materials) material.opacity = 1 - clearAir * 0.42;
    field.material.opacity =
      smooth(stops.scale - 0.046, stops.scale - 0.01, storyAir) *
      (1 - smooth(stops.validate, stops.processed, storyAir)) *
      0.83;
    field.visible = field.material.opacity > 0.005;
    if (field.visible) field.position.copy(p).sub(fieldCenter).addScaledVector(tangent, 160);
    const boost = smooth(42, 155, Math.abs(clock.speed));
    streakMat.opacity = boost * 0.23;
    streaks.visible = boost > 0.01 && entrance > 0.8;
    if (streaks.visible) {
      for (const [i, [x, y, z]] of streakSeeds.entries()) {
        const depth = ((((z + 1 - elapsed * 0.43) % 1) + 1) % 1) * 145;
        const point = streakPoint
          .copy(p)
          .addScaledVector(tangent, depth - 15)
          .addScaledVector(right, x * 98);
        point.y += y * 46;
        const end = streakEnd
          .copy(point)
          .addScaledVector(tangent, -3 - boost * 13);
        point.toArray(streakData, i * 6);
        end.toArray(streakData, i * 6 + 3);
      }
      streakGeo.attributes.position.needsUpdate = true;
    }
    renderer.render(scene, camera);
    return {
      distance: clock.distance,
      length: clock.length,
      progress: u,
      velocity: clock.speed,
      storm,
      storyAir,
      finish,
      bank: lastRoll,
      alignment: front.dot(tangent),
      chase: cameraOffset.copy(camera.position).sub(p).dot(tangent),
      heading: tangent.x,
      position: p.toArray(),
      camera: camera.position.toArray(),
      tangent: tangent.toArray(),
      modelForward: front.toArray(),
      dt,
      visibleClouds,
      coverOcclusion,
      aircraftBounds: projectAircraft(),
    };
  }

  function resize() {
    viewportWidth = canvas.clientWidth || innerWidth;
    viewportHeight = canvas.clientHeight || innerHeight;
    camera.aspect = viewportWidth / viewportHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(viewportWidth, viewportHeight, false);
  }
  function quality(ratio: number) {
    const nextRatio = Math.min(window.devicePixelRatio, ratio);
    if (Math.abs(renderer.getPixelRatio() - nextRatio) > 0.02) renderer.setPixelRatio(nextRatio);
  }
  function dispose() {
    const pool = new Set<T.Material>();
    scene.traverse((node) => {
      if (
        node instanceof T.Mesh ||
        node instanceof T.LineSegments ||
        node instanceof T.Points
      ) {
        node.geometry.dispose();
        (Array.isArray(node.material)
          ? node.material
          : [node.material]
        ).forEach((m) => pool.add(m));
      }
    });
    for (const material of materials) pool.add(material);
    for (const material of pool) {
      if (material instanceof T.MeshStandardMaterial) material.map?.dispose();
      material.dispose();
    }
    maps.forEach((map) => map.dispose());
    environment.dispose();
    renderer.dispose();
  }
  resize();
  onLoad(100);
  return {
    clock,
    project,
    setWalls,
    draw,
    resize,
    quality,
    dispose,
    resetCamera: () => {
      initialized = false;
      elapsed = 0;
      lastRoll = 0;
      currentRail = 0;
      storyAir = 0;
      crew = 0;
      finish = 0;
    },
  };
}
const IDLE_FOR_FOV = 32;
