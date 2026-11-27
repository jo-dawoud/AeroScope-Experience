import * as T from "three";

function aircraft() {
  const white = new T.MeshStandardMaterial({
    color: 0xf8fbff,
    roughness: 0.32,
    metalness: 0.12,
  });
  const navy = new T.MeshStandardMaterial({
    color: 0x14395c,
    roughness: 0.28,
    metalness: 0.32,
  });
  const silver = new T.MeshStandardMaterial({
    color: 0xa2b7cb,
    metalness: 0.55,
    roughness: 0.36,
  });
  const jet = new T.Group();
  const shell = new T.LatheGeometry(
    [
      [0, -5.7],
      [0.35, -5.45],
      [0.64, -4.95],
      [0.78, -4.15],
      [0.81, -2.7],
      [0.81, 3.35],
      [0.77, 4.15],
      [0.59, 4.85],
      [0.28, 5.3],
      [0, 5.45],
    ].map(([r, y]) => new T.Vector2(r, y)),
    48,
  );
  shell.rotateX(-Math.PI / 2);
  jet.add(new T.Mesh(shell, white));
  function profile(
    points: number[][],
    material: T.Material,
    thickness: number,
  ) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return new T.Mesh(
      new T.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.065,
        bevelThickness: 0.06,
        steps: 1,
      }),
      material,
    );
  }
  for (const side of [-1, 1]) {
    const wing = profile(
      [
        [0, 1.45],
        [2.1, 0.8],
        [7.9, -2.7],
        [8.35, -3.22],
        [7.7, -3.33],
        [1.45, -1.72],
        [0, -1.9],
      ],
      white,
      0.11,
    );
    wing.rotation.x = -Math.PI / 2;
    wing.scale.x = side;
    wing.position.y = -0.27;
    jet.add(wing);
    const tip = profile(
      [
        [0, 0],
        [0.1, 0.05],
        [0.39, 1],
        [0.26, 1.08],
        [-0.25, 0.06],
      ],
      navy,
      0.08,
    );
    tip.scale.x = side;
    tip.position.set(side * 8.02, -0.21, 3.19);
    jet.add(tip);
    const tail = profile(
      [
        [0, 0.45],
        [2.8, -0.95],
        [3.15, -1.22],
        [2.8, -1.54],
        [0, -0.67],
      ],
      white,
      0.09,
    );
    tail.rotation.x = -Math.PI / 2;
    tail.scale.x = side;
    tail.position.set(0, 0.07, 4.22);
    jet.add(tail);
    const engine = new T.Mesh(
      new T.LatheGeometry(
        [
          [0.02, -1.1],
          [0.47, -1.05],
          [0.68, -0.78],
          [0.72, -0.4],
          [0.68, 0.5],
          [0.62, 0.86],
          [0.5, 0.89],
          [0.43, 0.77],
          [0.4, 0.38],
          [0.02, 0.35],
        ].map(([x, y]) => new T.Vector2(x, y)),
        36,
      ),
      white,
    );
    engine.rotation.x = Math.PI / 2;
    engine.position.set(side * 2.55, -0.83, -0.35);
    jet.add(engine);
    const intake = new T.Mesh(new T.CircleGeometry(0.49, 32), navy);
    intake.rotation.y = Math.PI;
    intake.position.set(side * 2.55, -0.83, -1.13);
    jet.add(intake);
    const hub = new T.Mesh(new T.SphereGeometry(0.15, 16, 10), silver);
    hub.position.set(side * 2.55, -0.83, -1.15);
    jet.add(hub);
    for (let i = 0; i < 22; i++) {
      const window = new T.Mesh(new T.SphereGeometry(0.073, 8, 6), navy);
      window.scale.set(0.22, 1, 0.8);
      window.position.set(side * 0.789, 0.22, -3.75 + i * 0.355);
      jet.add(window);
    }
    const cockpit = new T.Mesh(new T.SphereGeometry(1, 16, 10), navy);
    cockpit.scale.set(0.235, 0.06, 0.28);
    cockpit.position.set(side * 0.235, 0.373, -4.94);
    cockpit.rotation.x = -0.4;
    cockpit.rotation.y = side * 0.2;
    jet.add(cockpit);
    const light = new T.Mesh(
      new T.SphereGeometry(0.085, 8, 8),
      new T.MeshBasicMaterial({ color: side < 0 ? 0xff6363 : 0x91fddd }),
    );
    light.position.set(side * 8.22, 0.52, 3.22);
    jet.add(light);
  }
  const fin = profile(
    [
      [0, 0],
      [1.25, 2.65],
      [1.7, 2.75],
      [1.85, 0.42],
      [2.45, 0],
    ],
    navy,
    0.115,
  );
  fin.rotation.y = -Math.PI / 2;
  fin.position.set(-0.055, 0.45, 3.1);
  jet.add(fin);
  return jet;
}

export function createFlight(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const world = new T.Scene();
  world.fog = new T.FogExp2(0xb9ddf5, 0.0068);
  const camera = new T.PerspectiveCamera(42, 1, 0.15, 1050);
  const sun = new T.DirectionalLight(0xfff6df, 2.7);
  sun.position.set(-32, 48, -18);
  world.add(sun, new T.HemisphereLight(0xf8fbff, 0x769cbe, 1.4));
  const sky = new T.Mesh(
    new T.SphereGeometry(700, 24, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { storm: { value: 0 } },
      vertexShader:
        "varying vec3 direction; void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 direction;uniform float storm;void main(){
      vec3 d=normalize(direction);float h=smoothstep(-.29,.48,d.y);
      vec3 color=mix(vec3(.78,.89,.97),vec3(.31,.62,.85),h);
      float sun=pow(max(0.,dot(d,normalize(vec3(-.48,.25,-.82)))),22.);
      color+=vec3(.21,.19,.14)*sun;
      color=mix(color,mix(vec3(.58,.69,.79),vec3(.21,.34,.47),h),storm*.82);
      gl_FragColor=vec4(color,1.);
    }`,
    }),
  );
  world.add(sky);
  const path = new T.CatmullRomCurve3(
    Array.from(
      { length: 34 },
      (_, i) =>
        new T.Vector3(
          Math.sin(i * 0.65) * 23,
          10 + Math.sin(i * 0.73) * 8,
          -i * 47,
        ),
    ),
  );
  path.arcLengthDivisions = 1200;
  const jet = aircraft();
  world.add(jet);
  let seed = 89231;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const clouds = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 3),
    new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
    1050,
  );
  const node = new T.Object3D();
  let n = 0;
  for (let i = 0; i < 150; i++) {
    const p = path.getPointAt(i / 149);
    const side = i % 2 ? 1 : -1;
    const x = p.x + side * (20 + rand() * 100),
      y = p.y - 18 - rand() * 28,
      z = p.z + (rand() - 0.5) * 24;
    for (let j = 0; j < 7; j++) {
      const r = 3 + rand() * 10;
      node.position.set(
        x + (rand() - 0.5) * 34,
        y + (rand() - 0.47) * 11,
        z + (rand() - 0.5) * 28,
      );
      node.scale.set(
        r * (1.2 + rand()),
        r * (0.46 + rand() * 0.22),
        r * (0.75 + rand() * 0.6),
      );
      node.rotation.set(0, rand() * 6, 0);
      node.updateMatrix();
      clouds.setMatrixAt(n, node.matrix);
      clouds.setColorAt(
        n++,
        new T.Color().setRGB(0.87 + rand() * 0.13, 0.93 + rand() * 0.07, 1),
      );
    }
  }
  world.add(clouds);
  // Authored radial puffs composite into soft billows at real world positions.
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 256;
  const ctx = sheet.getContext("2d")!;
  for (let i = 0; i < 68; i++) {
    const angle = rand() * Math.PI * 2,
      spread = Math.sqrt(rand());
    const x = 128 + Math.cos(angle) * spread * 87,
      y = 132 + Math.sin(angle) * spread * 51;
    const radius = 14 + rand() * 32;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, "rgba(255,255,255,.37)");
    glow.addColorStop(0.48, "rgba(235,246,255,.19)");
    glow.addColorStop(1, "rgba(220,237,252,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  const texture = new T.CanvasTexture(sheet);
  texture.colorSpace = T.SRGBColorSpace;
  const vaporMaterial = new T.SpriteMaterial({
    map: texture,
    color: 0xffffff,
    opacity: 0.88,
    transparent: true,
    depthWrite: false,
  });
  for (let i = 0; i < 160; i++) {
    const t = i / 159;
    const p = path.getPointAt(t);
    const cloud = new T.Sprite(vaporMaterial);
    const sign = i % 2 === 0 ? 1 : -1;
    cloud.position.set(
      p.x + sign * (13 + rand() * 78),
      p.y - 11 + rand() * 16,
      p.z + (rand() - 0.5) * 21,
    );
    const width = 24 + rand() * 47;
    cloud.scale.set(width, width * 0.63, 1);
    world.add(cloud);
  }

  const dust = new Float32Array(1050);
  for (let i = 0; i < dust.length; i += 3) {
    const p = path.getPointAt(0.2 + rand() * 0.12);
    dust[i] = p.x + (rand() - 0.5) * 62;
    dust[i + 1] = p.y + (rand() - 0.5) * 31;
    dust[i + 2] = p.z;
  }
  const points = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(dust, 3),
    ),
    new T.PointsMaterial({
      color: 0xf7fcff,
      size: 0.24,
      transparent: true,
      opacity: 0.9,
    }),
  );
  world.add(points);
  const fogClear = new T.Color(0xb9ddf5),
    fogStorm = new T.Color(0x6c89a2);
  const direction = new T.Vector3(),
    right = new T.Vector3(),
    target = new T.Vector3();
  const smooth = (a: number, b: number, v: number) =>
    T.MathUtils.smoothstep(v, a, b);
  function draw(progress: number) {
    const p = 0.015 + progress * 0.94;
    const position = path.getPointAt(p);
    direction.copy(path.getTangentAt(p));
    right.crossVectors(direction, T.Object3D.DEFAULT_UP).normalize();
    const storm =
      smooth(0.185, 0.23, progress) * (1 - smooth(0.273, 0.325, progress));
    const next = path.getTangentAt(Math.min(0.999, p + 0.009));
    const bank = T.MathUtils.clamp((next.x - direction.x) * 7, -0.58, 0.58);
    jet.position.copy(position);
    jet.lookAt(position.clone().addScaledVector(direction, -1));
    jet.rotateZ(bank + storm * 0.38);
    const turn = progress * 20 + (progress < 0.1 ? progress * 24 : 2.4) - 0.75;
    const approach = smooth(0, 0.075, progress);
    const offset = 16 + Math.sin(turn) * 7;
    camera.position
      .copy(position)
      .addScaledVector(right, offset)
      .addScaledVector(direction, 26 - approach * 43 + Math.cos(turn) * 9);
    camera.position.y += 5 + Math.sin(turn * 0.75) * 8;
    const beat = Math.floor(progress * 14),
      phase = progress * 14 - beat;
    const layout = [1, -1, -1, 1, 0, -1, 1, 0, -1, 1, -1, 1, -1, 1];
    const q = phase * 4;
    const pair = Math.floor(q);
    const side = pair % 2 === 0 ? 1 : -1;
    const questionSide = T.MathUtils.lerp(
      pair === 0 ? 1 : -side,
      side,
      smooth(0, 0.32, q - pair),
    );
    const crew =
      smooth(0.552, 0.59, progress) * (1 - smooth(0.905, 0.94, progress));
    const screenRight = new T.Vector3()
      .subVectors(position, camera.position)
      .cross(T.Object3D.DEFAULT_UP)
      .normalize();
    const shift =
      beat === 1
        ? questionSide
        : T.MathUtils.lerp(
            layout[Math.max(0, beat - 1)] ?? 1,
            layout[beat] ?? 1,
            smooth(0, 0.23, phase),
          );
    target
      .copy(position)
      .addScaledVector(
        screenRight,
        -(beat >= 8 && beat < 13 ? 2 : 8.4) * shift,
      );
    target.y += beat === 0 ? 1 : 2.4;
    camera.position.lerp(position, -0.52 * crew);
    camera.lookAt(target);
    sky.position.copy(camera.position);
    sky.material.uniforms.storm.value = storm;
    (world.fog as T.FogExp2).color.copy(fogClear).lerp(fogStorm, storm);
    points.visible = progress > 0.125 && progress < 0.29;
    vaporMaterial.color.setRGB(
      1 - storm * 0.23,
      1 - storm * 0.14,
      1 - storm * 0.07,
    );
    renderer.render(world, camera);
    canvas.dataset.camera = camera.position
      .toArray()
      .map((v) => v.toFixed(3))
      .join(",");
    canvas.dataset.plane = jet.position
      .toArray()
      .map((v) => v.toFixed(3))
      .join(",");
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
  }
  resize();
  return {
    draw,
    resize,
    dispose() {
      const geometries = new Set<T.BufferGeometry>(),
        materials = new Set<T.Material>();
      world.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          geometries.add(o.geometry);
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) =>
            materials.add(m),
          );
        }
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      texture.dispose();
      vaporMaterial.dispose();
      renderer.dispose();
    },
  };
}
