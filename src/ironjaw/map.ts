import * as THREE from 'three';
import type { DesertTextures } from './textures';
import type { BoxObstacle, MapId } from './types';

export const MAP_HALF_EXTENT = 120; // Default 240x240 battlefield
export const VALLEY_HALF_EXTENT = 600; // Expansive 1200x1200 mega theater

export const DEFAULT_SPAWN_POINTS: Array<{ x: number; z: number; yaw: number }> = [
  { x: -82, z: -64, yaw: Math.PI * 0.25 },
  { x: 82, z: 64, yaw: -Math.PI * 0.75 },
  { x: 82, z: -64, yaw: -Math.PI * 0.25 },
  { x: -82, z: 64, yaw: Math.PI * 0.75 },
  { x: 0, z: -92, yaw: 0 },
  { x: 0, z: 92, yaw: Math.PI },
  { x: -92, z: 0, yaw: Math.PI * 0.5 },
  { x: 92, z: 0, yaw: -Math.PI * 0.5 },
];

export const VALLEY_SPAWN_POINTS: Array<{ x: number; z: number; yaw: number }> = [
  { x: -135, z: -85, yaw: Math.PI * 0.3 },
  { x: 135, z: 75, yaw: -Math.PI * 0.7 },
  { x: 135, z: -85, yaw: -Math.PI * 0.3 },
  { x: -135, z: 75, yaw: Math.PI * 0.7 },
  { x: 0, z: -175, yaw: 0 },
  { x: 0, z: 215, yaw: Math.PI },
  { x: -210, z: 0, yaw: Math.PI * 0.5 },
  { x: 210, z: 0, yaw: -Math.PI * 0.5 },
];

export interface CrateSpot {
  kind: 'repair' | 'overcharge' | 'fuel';
  x: number;
  z: number;
}

export const DEFAULT_CRATE_SPOTS: CrateSpot[] = [
  { kind: 'repair', x: 0, z: 0 },
  { kind: 'overcharge', x: -24, z: -48 },
  { kind: 'overcharge', x: 24, z: 48 },
  { kind: 'repair', x: -58, z: -24 },
  { kind: 'repair', x: 58, z: 24 },
  { kind: 'fuel', x: 0, z: -34 },
  { kind: 'fuel', x: 0, z: 34 },
  { kind: 'repair', x: -56, z: 32 },
  { kind: 'overcharge', x: 56, z: -32 },
  { kind: 'fuel', x: -86, z: 0 },
];

export interface BattleMap {
  mapId: MapId;
  halfExtent: number;
  spawnPoints: Array<{ x: number; z: number; yaw: number }>;
  crateSpots: CrateSpot[];
  group: THREE.Group;
  obstacles: BoxObstacle[];
  skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uTime: { value: number };
    uCloudStrength: { value: number };
  };
  radarDish: THREE.Group;
  rotatingProps: THREE.Object3D[];
  ambientPoints: THREE.Points;
  ambientSpeedY: number;
  ambientDriftX: number;
  dispose: () => void;
}

export type DesertMap = BattleMap;

function createSkyDome(sunDir: [number, number, number], cloudStrength: number, radius = 520) {
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x4b749e) },
    uHorizonColor: { value: new THREE.Color(0xe6ccb0) },
    uSunDir: { value: new THREE.Vector3(...sunDir).normalize() },
    uTime: { value: 0 },
    uCloudStrength: { value: cloudStrength },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uCloudStrength;
      varying vec3 vDir;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash2(i);
        float b = hash2(i + vec2(1.0, 0.0));
        float c = hash2(i + vec2(0.0, 1.0));
        float d = hash2(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.52));

        // Soft drifting high-altitude clouds
        if (vDir.y > 0.04) {
          vec2 uv = vDir.xz / (vDir.y + 0.24) * 1.45;
          uv += vec2(uTime * 0.012, uTime * 0.005);
          float c = fbm(uv);
          float mask = smoothstep(0.49, 0.78, c) * smoothstep(0.04, 0.28, vDir.y) * smoothstep(0.98, 0.55, vDir.y);
          vec3 cloudCol = mix(uHorizonColor * 1.08, vec3(1.0, 0.99, 0.97), 0.72);
          col = mix(col, cloudCol, mask * uCloudStrength);
        }

        float sunAmt = max(dot(vDir, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.88, 0.68) * pow(sunAmt, 14.0) * 0.34;
        col += vec3(1.0, 0.97, 0.9) * pow(sunAmt, 240.0) * 0.92;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 18), skyMat);
  return { skyDome, skyUniforms };
}

function createAmbientParticles(
  texture: THREE.CanvasTexture,
  count: number,
  colorHex: number,
  size: number,
  opacity: number,
  maxY: number,
): THREE.Points {
  const positions = new Float32Array(count * 3);
  let seed = 918273;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * 260;
    positions[i * 3 + 1] = 0.8 + rand() * maxY;
    positions[i * 3 + 2] = (rand() - 0.5) * 260;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    map: texture,
    color: colorHex,
    size,
    transparent: true,
    opacity,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

function addRadarTower(
  group: THREE.Group,
  addBox: (
    id: string,
    cx: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    kind: BoxObstacle['kind'],
    yBase?: number,
  ) => THREE.Mesh,
  x: number,
  z: number,
  concreteMat: THREE.Material,
  steelMat: THREE.Material,
  dishColor: number,
  beaconColor: number,
): THREE.Group {
  addBox('radar_base', x, z, 7.2, 2.4, 7.2, concreteMat, 'tower');
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 22, 8), steelMat);
  mast.position.set(x, 13, z);
  mast.castShadow = true;
  group.add(mast);

  const radarDish = new THREE.Group();
  radarDish.position.set(x, 24.4, z);
  const dishBar = new THREE.Mesh(
    new THREE.BoxGeometry(9.0, 1.6, 0.45),
    new THREE.MeshStandardMaterial({ color: dishColor, roughness: 0.5, metalness: 0.48 }),
  );
  const dishBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 8),
    new THREE.MeshBasicMaterial({ color: beaconColor }),
  );
  dishBeacon.position.y = 1.25;
  radarDish.add(dishBar, dishBeacon);
  group.add(radarDish);
  return radarDish;
}

function disposeGroup(group: THREE.Group): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.Points) {
      if (!seenGeo.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!seenMat.has(m)) {
          seenMat.add(m);
          m.dispose();
        }
      });
    }
  });
}

export function createDesertOutpostMap(textures: DesertTextures): BattleMap {
  const group = new THREE.Group();
  const obstacles: BoxObstacle[] = [];

  // 1. Sun-baked desert floor with wind-ripple bump relief
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.sandAlbedo,
    roughnessMap: textures.sandRoughness,
    bumpMap: textures.sandBump,
    bumpScale: 0.14,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(660, 660), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Intersecting cracked convoy asphalt highways + outer perimeter loop road
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltAlbedo,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.05,
    roughness: 0.86,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const addRoad = (w: number, l: number, x: number, z: number, rotZ = 0, y = 0.03) => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, l), roadMat);
    r.rotation.x = -Math.PI / 2;
    r.rotation.z = rotZ;
    r.position.set(x, y, z);
    r.receiveShadow = true;
    group.add(r);
  };
  addRoad(22, 240, 0, 0, 0, 0.03);
  addRoad(22, 240, 0, 0, Math.PI / 2, 0.034);
  addRoad(13, 180, -86, 0, 0, 0.028);
  addRoad(13, 180, 86, 0, 0, 0.028);
  addRoad(13, 184, 0, -86, Math.PI / 2, 0.031);
  addRoad(13, 184, 0, 86, Math.PI / 2, 0.031);

  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteAlbedo,
    bumpMap: textures.concreteBump,
    bumpScale: 0.08,
    roughness: 0.86,
    metalness: 0.05,
  });
  const sandbagMat = new THREE.MeshStandardMaterial({
    map: textures.sandbagAlbedo,
    roughness: 0.95,
    metalness: 0.0,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b3e42,
    roughness: 0.44,
    metalness: 0.74,
  });
  const containerMats = [
    new THREE.MeshStandardMaterial({
      map: textures.containerOlive,
      bumpMap: textures.containerBump,
      bumpScale: 0.12,
      roughness: 0.58,
      metalness: 0.38,
    }),
    new THREE.MeshStandardMaterial({
      map: textures.containerRust,
      bumpMap: textures.containerBump,
      bumpScale: 0.12,
      roughness: 0.64,
      metalness: 0.34,
    }),
    new THREE.MeshStandardMaterial({
      map: textures.containerSlate,
      bumpMap: textures.containerBump,
      bumpScale: 0.12,
      roughness: 0.54,
      metalness: 0.42,
    }),
  ];

  const addBox = (
    id: string,
    cx: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    kind: BoxObstacle['kind'],
    yBase = 0,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    mesh.position.set(cx, yBase + sy * 0.5, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (yBase < 1.5) {
      obstacles.push({
        id,
        cx,
        cz,
        hx: sx * 0.5,
        hz: sz * 0.5,
        height: yBase + sy,
        kind,
      });
    }
    return mesh;
  };

  // 3. Tactical Shipping Containers
  const containerSpecs: Array<[number, number, number, number, number, number, number?]> = [
    [-26, -24, 14, 3.8, 4.2, 0],
    [-26, -24, 14, 3.8, 4.2, 1, 3.8],
    [26, 24, 14, 3.8, 4.2, 1],
    [26, 24, 14, 3.8, 4.2, 2, 3.8],
    [-26, 26, 4.2, 3.8, 14, 2],
    [26, -26, 4.2, 3.8, 14, 0],
    [0, -48, 13, 3.6, 4.0, 2],
    [0, 48, 13, 3.6, 4.0, 0],
    [-50, 0, 4.0, 3.6, 13, 1],
    [50, 0, 4.0, 3.6, 13, 2],
    [-58, -42, 16, 3.8, 4.2, 0],
    [-58, -58, 16, 3.8, 4.2, 2],
    [-44, -68, 4.2, 3.8, 14, 1],
    [-56, 44, 16, 3.8, 4.2, 1],
    [-44, 64, 4.2, 3.8, 15, 0],
    [-64, 62, 14, 3.8, 4.2, 2],
    [56, 44, 16, 3.8, 4.2, 0],
    [66, 62, 4.2, 3.8, 14, 1],
    [56, -42, 16, 3.8, 4.2, 2],
    [44, -66, 4.2, 3.8, 14, 0],
  ];
  containerSpecs.forEach(([x, z, sx, sy, sz, matIdx, yBase], i) => {
    addBox(`cont_${i}`, x, z, sx, sy, sz, containerMats[matIdx], 'container', yBase || 0);
  });

  // 4. Concrete Jersey Blast Walls
  const wallSpecs: Array<[number, number, number, number, number]> = [
    [-14, -8, 1.5, 2.0, 10],
    [14, 8, 1.5, 2.0, 10],
    [-8, 14, 10, 2.0, 1.5],
    [8, -14, 10, 2.0, 1.5],
    [-36, -38, 11, 2.4, 1.6],
    [36, 38, 11, 2.4, 1.6],
    [38, -36, 1.6, 2.4, 11],
    [-38, 36, 1.6, 2.4, 11],
    [-72, -18, 12, 2.2, 1.6],
    [72, 18, 12, 2.2, 1.6],
    [-18, -72, 1.6, 2.2, 12],
    [18, 72, 1.6, 2.2, 12],
    [-72, 22, 1.6, 2.2, 11],
    [72, -22, 1.6, 2.2, 11],
    [-22, 72, 11, 2.2, 1.6],
    [22, -72, 11, 2.2, 1.6],
  ];
  wallSpecs.forEach(([x, z, sx, sy, sz], i) => {
    addBox(`wall_${i}`, x, z, sx, sy, sz, concreteMat, 'wall');
  });

  // 5. Sandbag Firing Pits
  const bagSpecs: Array<[number, number, number, number]> = [
    [-16, 22, 7.2, 1.7],
    [16, -22, 7.2, 1.7],
    [-22, -56, 1.7, 7.2],
    [22, 56, 1.7, 7.2],
    [-64, -18, 6.8, 1.7],
    [64, 18, 6.8, 1.7],
    [-18, 64, 1.7, 6.8],
    [18, -64, 1.7, 6.8],
  ];
  bagSpecs.forEach(([x, z, sx, sz], i) => {
    addBox(`bag_${i}`, x, z, sx, 1.55, sz, sandbagMat, 'sandbag');
  });

  // 6. Outpost Hangars
  const addShed = (id: string, x: number, z: number, mat: THREE.Material, sx = 14, sz = 10) => {
    addBox(id, x, z, sx, 4.8, sz, concreteMat, 'shed');
    const roof = new THREE.Mesh(new THREE.BoxGeometry(sx + 1.4, 0.4, sz + 1.4), mat);
    roof.position.set(x, 5.0, z);
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);
  };
  addShed('shed_nw', -66, -72, containerMats[0], 16, 11);
  addShed('shed_se', 66, 72, containerMats[1], 16, 11);
  addShed('shed_sw', -68, 76, containerMats[2], 14, 9);
  addShed('shed_ne_cmd', 68, -76, containerMats[0], 13, 9);

  // 7. Hero Desert Communications Radar Tower
  const radarDish = addRadarTower(group, addBox, 66, -58, concreteMat, steelMat, 0xd8cbb2, 0xff5733);

  // 8. Roadside Steel Utility Poles
  const poleCoords: Array<[number, number]> = [
    [-12.6, -98], [-12.6, -68], [-12.6, -34], [-12.6, 34], [-12.6, 68], [-12.6, 98],
    [12.6, -98], [12.6, -68], [12.6, -34], [12.6, 34], [12.6, 68], [12.6, 98],
    [-68, -12.6], [-34, -12.6], [34, -12.6], [68, -12.6],
  ];
  const poleGeo = new THREE.CylinderGeometry(0.18, 0.25, 9.6, 8);
  const crossGeo = new THREE.BoxGeometry(3.0, 0.18, 0.18);
  const poleInst = new THREE.InstancedMesh(poleGeo, steelMat, poleCoords.length);
  const crossInst = new THREE.InstancedMesh(crossGeo, steelMat, poleCoords.length);
  const dummy = new THREE.Object3D();
  poleCoords.forEach(([x, z], idx) => {
    dummy.position.set(x, 4.8, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(x, 8.9, z);
    dummy.updateMatrix();
    crossInst.setMatrixAt(idx, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  crossInst.instanceMatrix.needsUpdate = true;
  poleInst.castShadow = true;
  poleInst.computeBoundingSphere();
  crossInst.computeBoundingSphere();
  group.add(poleInst, crossInst);

  // Instanced rusted fuel drums
  const drumMat = new THREE.MeshStandardMaterial({ color: 0x8f3a29, roughness: 0.58, metalness: 0.48 });
  const drumGeo = new THREE.CylinderGeometry(0.5, 0.5, 1.4, 12);
  const drumCoords: Array<[number, number]> = [
    [-19, -21], [-17.8, -20.5], [19, 21], [17.8, 20.5],
    [-25, 19], [25, -19], [-51, -46], [-50, -47],
    [51, 48], [52, 47], [-50, 50], [50, -50],
    [-76, -64], [76, 64], [-76, 66], [76, -66],
  ];
  const drumInst = new THREE.InstancedMesh(drumGeo, drumMat, drumCoords.length);
  drumCoords.forEach(([x, z], idx) => {
    dummy.position.set(x, 0.7, z);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    drumInst.setMatrixAt(idx, dummy.matrix);
  });
  drumInst.instanceMatrix.needsUpdate = true;
  drumInst.castShadow = true;
  drumInst.computeBoundingSphere();
  group.add(drumInst);

  // 9. Perimeter Concrete Retaining Boundary Walls
  const wallH = 3.8;
  const edge = MAP_HALF_EXTENT + 1.5;
  addBox('bound_n', 0, -edge, MAP_HALF_EXTENT * 2 + 6, wallH, 3, concreteMat, 'wall');
  addBox('bound_s', 0, edge, MAP_HALF_EXTENT * 2 + 6, wallH, 3, concreteMat, 'wall');
  addBox('bound_w', -edge, 0, 3, wallH, MAP_HALF_EXTENT * 2 + 6, concreteMat, 'wall');
  addBox('bound_e', edge, 0, 3, wallH, MAP_HALF_EXTENT * 2 + 6, concreteMat, 'wall');

  // 9b. Instanced desert boulders & low arid scrub bushes
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x997d5b, roughness: 0.94, metalness: 0.02 });
  const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
  const rockCoords: Array<[number, number, number]> = [
    [-36, -16, 1.1], [36, 16, 1.2], [-34, 18, 0.9], [34, -18, 1.0],
    [-98, -42, 1.7], [98, 42, 1.6], [-98, 46, 1.5], [98, -46, 1.8],
    [-58, -98, 1.9], [58, 98, 1.7], [-54, 98, 1.4], [54, -98, 1.6],
    [-108, -104, 2.5], [108, 104, 2.4], [-108, 104, 2.2], [108, -104, 2.5],
    [-32, -96, 1.3], [32, 96, 1.4], [-96, -24, 1.2], [96, 24, 1.3],
    [-74, -34, 1.1], [74, 34, 1.0], [-74, 36, 1.2], [74, -36, 1.1],
  ];
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
  rockCoords.forEach(([x, z, sc], idx) => {
    dummy.position.set(x, sc * 0.45, z);
    dummy.rotation.set(idx * 0.4, idx * 1.1, idx * 0.25);
    dummy.scale.set(sc * 1.2, sc * 0.72, sc * 1.0);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
  });
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.receiveShadow = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  const bushMat = new THREE.MeshStandardMaterial({ color: 0x626946, roughness: 0.96, metalness: 0.0 });
  const bushGeo = new THREE.DodecahedronGeometry(0.68, 0);
  const bushCoords: Array<[number, number, number]> = [
    [-20, -10, 0.9], [20, 10, 0.85], [-18, 34, 1.05], [18, -34, 1.0],
    [-38, -50, 1.15], [38, 50, 1.1], [-72, -12, 0.95], [72, 12, 0.95],
    [-16, -66, 1.1], [16, 66, 1.05], [-92, -54, 1.25], [92, 54, 1.2],
    [-92, 54, 1.1], [92, -54, 1.25], [-46, -94, 1.2], [46, 94, 1.15],
    [-46, 94, 1.05], [46, -94, 1.2], [-28, -42, 0.85], [28, 42, 0.9],
  ];
  const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCoords.length);
  bushCoords.forEach(([x, z, sc], idx) => {
    dummy.position.set(x, sc * 0.34, z);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.scale.set(sc * 1.15, sc * 0.72, sc);
    dummy.updateMatrix();
    bushInst.setMatrixAt(idx, dummy.matrix);
  });
  bushInst.instanceMatrix.needsUpdate = true;
  bushInst.computeBoundingSphere();
  group.add(bushInst);

  // 10. Distant Sun-Baked Sandstone Mesa Ridges
  const mesaMat = new THREE.MeshStandardMaterial({ color: 0xb38a62, roughness: 0.96, metalness: 0.0 });
  const mesas: Array<[number, number, number, number, number]> = [
    [-185, -172, 54, 38, 38],
    [0, -206, 78, 44, 42],
    [186, -168, 56, 36, 36],
    [212, 16, 46, 34, 72],
    [-212, 24, 44, 40, 76],
    [162, 198, 66, 34, 42],
    [-162, 196, 62, 36, 42],
    [10, 214, 82, 32, 40],
  ];
  mesas.forEach(([x, z, rTop, h, rBot], idx) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop * 0.65, rBot * 1.15, h, 8), mesaMat);
    m.position.set(x, h * 0.5 - 1, z);
    m.rotation.y = idx * 0.6;
    group.add(m);
  });

  // 11. Atmospheric Sky Dome with drifting clouds + warm drifting sunlit dust motes
  const { skyDome, skyUniforms } = createSkyDome([-0.62, 0.42, -0.66], 0.42);
  group.add(skyDome);

  const ambientPoints = createAmbientParticles(textures.dustPuff, 240, 0xead2a8, 1.35, 0.34, 18);
  group.add(ambientPoints);

  return {
    mapId: 'desert',
    halfExtent: MAP_HALF_EXTENT,
    spawnPoints: DEFAULT_SPAWN_POINTS,
    crateSpots: DEFAULT_CRATE_SPOTS,
    group,
    obstacles,
    skyUniforms,
    radarDish,
    rotatingProps: [],
    ambientPoints,
    ambientSpeedY: -0.35,
    ambientDriftX: 3.2,
    dispose: () => disposeGroup(group),
  };
}

export function createAlpineFrostbaseMap(textures: DesertTextures): BattleMap {
  const group = new THREE.Group();
  const obstacles: BoxObstacle[] = [];
  const rotatingProps: THREE.Object3D[] = [];
  const dummy = new THREE.Object3D();

  // 1. Crisp drifted snowfield ground with linear bump relief
  const snowGroundMat = new THREE.MeshStandardMaterial({
    map: textures.snowAlbedo,
    roughnessMap: textures.snowRoughness,
    bumpMap: textures.snowBump,
    bumpScale: 0.14,
    roughness: 0.88,
    metalness: 0.04,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(660, 660), snowGroundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Central Cracked Glacial Ice Arena (wider organic feel + crevasse accent strips)
  const iceMat = new THREE.MeshStandardMaterial({
    map: textures.iceAlbedo,
    roughnessMap: textures.iceRoughness,
    roughness: 0.2,
    metalness: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const lake = new THREE.Mesh(new THREE.CircleGeometry(42, 48), iceMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = 0.028;
  lake.receiveShadow = true;
  group.add(lake);

  // Dark glacial deep-ice fissure lines across the central lake
  const fissureMat = new THREE.MeshStandardMaterial({
    color: 0x3b7899,
    roughness: 0.28,
    metalness: 0.18,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const fissureSpecs: Array<[number, number, number, number, number]> = [
    [-6, -4, 46, 0.7, 0.38],
    [8, 5, 34, 0.55, -0.62],
    [-4, 14, 28, 0.45, 0.95],
    [14, -12, 22, 0.4, 0.15],
  ];
  fissureSpecs.forEach(([fx, fz, fl, fw, rot]) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(fl, fw), fissureMat);
    f.rotation.x = -Math.PI / 2;
    f.rotation.z = rot;
    f.position.set(fx, 0.032, fz);
    group.add(f);
  });

  // Outer compacted snow-bank shoreline ring
  const shoreMat = new THREE.MeshStandardMaterial({
    color: 0xb7cddf,
    roughness: 0.68,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const shoreRing = new THREE.Mesh(new THREE.RingGeometry(40.8, 45.2, 48), shoreMat);
  shoreRing.rotation.x = -Math.PI / 2;
  shoreRing.position.y = 0.025;
  shoreRing.receiveShadow = true;
  group.add(shoreRing);

  // 3. Compacted Frost Supply Causeways + Twin Research Helipads
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltAlbedo,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.05,
    color: 0xaab8c4,
    roughness: 0.74,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const addRoad = (w: number, l: number, x: number, z: number, rotZ = 0, y = 0.036) => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, l), roadMat);
    r.rotation.x = -Math.PI / 2;
    r.rotation.z = rotZ;
    r.position.set(x, y, z);
    r.receiveShadow = true;
    group.add(r);
  };
  addRoad(18, 240, 0, 0, 0, 0.036);
  addRoad(18, 240, 0, 0, Math.PI / 2, 0.039);
  addRoad(12, 180, -86, 0, 0, 0.032);
  addRoad(12, 180, 86, 0, 0, 0.032);
  addRoad(12, 184, 0, -86, Math.PI / 2, 0.034);
  addRoad(12, 184, 0, 86, Math.PI / 2, 0.034);

  // Twin orange-marked polar research helipads (NW & SE flanks, clear of spawns)
  const helipadMat = new THREE.MeshStandardMaterial({
    map: textures.helipadAlbedo,
    roughness: 0.76,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  for (const [hx, hz] of [
    [-58, -22],
    [58, 22],
  ] as Array<[number, number]>) {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), helipadMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(hx, 0.044, hz);
    pad.receiveShadow = true;
    group.add(pad);
  }

  // Shared arctic research station materials
  const slateWallMat = new THREE.MeshStandardMaterial({
    map: textures.rockSlateAlbedo,
    bumpMap: textures.concreteBump,
    bumpScale: 0.09,
    roughness: 0.84,
    metalness: 0.08,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteAlbedo,
    bumpMap: textures.concreteBump,
    bumpScale: 0.08,
    color: 0xd0dce6,
    roughness: 0.82,
    metalness: 0.06,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334150,
    roughness: 0.42,
    metalness: 0.78,
  });
  const domeShellMat = new THREE.MeshStandardMaterial({
    color: 0xe6f0f8,
    roughness: 0.34,
    metalness: 0.24,
  });
  const glassBandMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0369a1,
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.65,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.38,
    metalness: 0.35,
  });
  const rescueOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xd95f1e,
    roughness: 0.48,
    metalness: 0.32,
  });
  const iceSpireMat = new THREE.MeshStandardMaterial({
    color: 0x8fd0ef,
    roughness: 0.22,
    metalness: 0.26,
    transparent: true,
    opacity: 0.88,
  });
  const containerMats = [
    new THREE.MeshStandardMaterial({
      map: textures.containerArctic,
      bumpMap: textures.containerBump,
      bumpScale: 0.12,
      roughness: 0.56,
      metalness: 0.36,
    }),
    new THREE.MeshStandardMaterial({
      map: textures.containerRescue,
      bumpMap: textures.containerBump,
      bumpScale: 0.12,
      roughness: 0.52,
      metalness: 0.38,
    }),
    new THREE.MeshStandardMaterial({
      map: textures.containerSlate,
      bumpMap: textures.containerBump,
      bumpScale: 0.12,
      roughness: 0.54,
      metalness: 0.44,
    }),
  ];

  const addBox = (
    id: string,
    cx: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    kind: BoxObstacle['kind'],
    yBase = 0,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    mesh.position.set(cx, yBase + sy * 0.5, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (yBase < 1.5) {
      obstacles.push({
        id,
        cx,
        cz,
        hx: sx * 0.5,
        hz: sz * 0.5,
        height: yBase + sy,
        kind,
      });
    }
    return mesh;
  };

  // 4. Three Geodesic Polar Research Domes (iconic Glacier Station landmarks)
  const addResearchDome = (id: string, dx: number, dz: number, radius: number, accentMat: THREE.Material) => {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(radius + 1.0, radius + 1.4, 1.5, 16), steelMat);
    plinth.position.set(dx, 0.75, dz);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      domeShellMat,
    );
    dome.position.set(dx, 1.45, dz);
    dome.castShadow = true;
    dome.receiveShadow = true;
    group.add(dome);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.94, 0.36, 8, 24), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(dx, 3.2, dz);
    group.add(ring);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 4.6, 6), steelMat);
    mast.position.set(dx, radius + 3.2, dz);
    group.add(mast);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    beacon.position.set(dx, radius + 5.6, dz);
    group.add(beacon);

    obstacles.push({
      id,
      cx: dx,
      cz: dz,
      hx: radius * 0.86,
      hz: radius * 0.86,
      height: radius + 1.5,
      kind: 'tower',
    });
  };
  addResearchDome('alp_dome_nw', -58, -68, 9.2, glassBandMat);
  addResearchDome('alp_dome_se', 58, 68, 9.2, amberMat);
  addResearchDome('alp_dome_ne', 64, -72, 7.2, glassBandMat);

  // SW Supply Hangar with sloped snow cap
  addBox('alp_hangar_sw', -62, 74, 16, 5.2, 11, slateWallMat, 'shed');
  const hangarRoof = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.5, 12.6), containerMats[1]);
  hangarRoof.position.set(-62, 5.45, 74);
  hangarRoof.castShadow = true;
  group.add(hangarRoof);
  const snowCap = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.3, 11.8), snowGroundMat);
  snowCap.position.set(-62, 5.8, 74);
  group.add(snowCap);

  // 5. Three Rotating Arctic Weather Turbines (animated via rotatingProps)
  const turbineMat = new THREE.MeshStandardMaterial({ color: 0xeff6fb, roughness: 0.36, metalness: 0.25 });
  const bladeGeo = new THREE.BoxGeometry(0.68, 7.2, 0.22);
  for (const [ti, [tx, tz]] of (
    [
      [-74, -22],
      [74, -22],
      [0, -76],
    ] as Array<[number, number]>
  ).entries()) {
    addBox(`alp_wt_${ti}`, tx, tz, 4.2, 1.3, 4.2, concreteMat, 'wall');
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.65, 18.5, 8), turbineMat);
    mast.position.set(tx, 10.2, tz);
    mast.castShadow = true;
    group.add(mast);
    const nacelle = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 2.8), rescueOrangeMat);
    nacelle.position.set(tx, 19.6, tz);
    group.add(nacelle);
    const rotor = new THREE.Group();
    rotor.position.set(tx, 19.6, tz + 1.6);
    const hub = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 8), steelMat);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    for (let b = 0; b < 3; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(bladeGeo, turbineMat);
      blade.position.y = 3.7;
      arm.add(blade);
      rotor.add(arm);
    }
    rotor.rotation.z = ti * 1.1;
    group.add(rotor);
    rotatingProps.push(rotor);
  }

  // 6. Polar Outpost Shipping Containers & Cover Walls (spawns kept clear!)
  // Clear slots: [-82,-64], [82,64], [82,-64], [-82,64], [0,-92], [0,92], [-92,0], [92,0]
  const containerSpecs: Array<[number, number, number, number, number, number, number?]> = [
    [-30, -30, 12, 3.8, 4.2, 1],
    [-30, -30, 12, 3.8, 4.2, 0, 3.8],
    [30, 30, 12, 3.8, 4.2, 1],
    [30, 30, 12, 3.8, 4.2, 2, 3.8],
    [-30, 30, 4.2, 3.8, 12, 2],
    [30, -30, 4.2, 3.8, 12, 0],
    [0, -54, 13, 3.6, 4.0, 1],
    [0, 54, 13, 3.6, 4.0, 0],
    [-54, 0, 4.0, 3.6, 13, 2],
    [54, 0, 4.0, 3.6, 13, 1],
    [-48, -46, 13, 3.8, 4.2, 0],
    [48, 46, 13, 3.8, 4.2, 2],
    [-48, 46, 12, 3.8, 4.2, 1],
    [48, -46, 12, 3.8, 4.2, 0],
  ];
  containerSpecs.forEach(([x, z, sx, sy, sz, matIdx, yBase], i) => {
    addBox(`alp_cont_${i}`, x, z, sx, sy, sz, containerMats[matIdx], 'container', yBase || 0);
  });

  const wallSpecs: Array<[number, number, number, number, number]> = [
    [-14, -18, 1.5, 2.1, 8.5],
    [14, 18, 1.5, 2.1, 8.5],
    [-18, 14, 8.5, 2.1, 1.5],
    [18, -14, 8.5, 2.1, 1.5],
    [-42, -16, 8, 2.1, 1.6],
    [42, 16, 8, 2.1, 1.6],
    [16, -42, 1.6, 2.1, 8],
    [-16, 42, 1.6, 2.1, 8],
    [-70, -10, 1.6, 2.0, 9],
    [70, 10, 1.6, 2.0, 9],
    [-18, -70, 10, 2.1, 1.6],
    [18, 70, 10, 2.1, 1.6],
  ];
  wallSpecs.forEach(([x, z, sx, sy, sz], i) => {
    addBox(`alp_wall_${i}`, x, z, sx, sy, sz, concreteMat, 'wall');
  });

  // 7. Parked Rescue-Orange Tracked Snowcat Utility Vehicles (near domes & hangar)
  const addSnowcat = (id: string, sx: number, sz: number, rotY: number) => {
    const rig = new THREE.Group();
    rig.position.set(sx, 0, sz);
    rig.rotation.y = rotY;
    const tracks = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 5.4), steelMat);
    tracks.position.y = 0.45;
    tracks.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.9, 2.6), rescueOrangeMat);
    cab.position.set(0, 1.75, 0.9);
    cab.castShadow = true;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 0.2), glassBandMat);
    glass.position.set(0, 2.0, 2.15);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.1, 2.4), domeShellMat);
    bed.position.set(0, 1.35, -1.4);
    bed.castShadow = true;
    rig.add(tracks, cab, glass, bed);
    group.add(rig);
    obstacles.push({ id, cx: sx, cz: sz, hx: 2.3, hz: 2.7, height: 2.7, kind: 'container' });
  };
  addSnowcat('alp_cat_1', -44, -64, 0.35);
  addSnowcat('alp_cat_2', 44, 62, -2.7);
  addSnowcat('alp_cat_3', -44, 68, 1.2);

  // 8. South Polar Comms Radar Tower
  const radarDish = addRadarTower(group, addBox, 0, 74, slateWallMat, steelMat, 0xe8f2fa, 0x38bdf8);

  // 9. Perimeter Granite Retaining Walls
  const wallH = 4.4;
  const edge = MAP_HALF_EXTENT + 1.5;
  addBox('alp_bound_n', 0, -edge, MAP_HALF_EXTENT * 2 + 6, wallH, 3, slateWallMat, 'wall');
  addBox('alp_bound_s', 0, edge, MAP_HALF_EXTENT * 2 + 6, wallH, 3, slateWallMat, 'wall');
  addBox('alp_bound_w', -edge, 0, 3, wallH, MAP_HALF_EXTENT * 2 + 6, slateWallMat, 'wall');
  addBox('alp_bound_e', edge, 0, 3, wallH, MAP_HALF_EXTENT * 2 + 6, slateWallMat, 'wall');

  // 10. Instanced Floodlight Towers along perimeter patrol road (16 towers with warm glowing lamps)
  const floodCoords: Array<[number, number]> = [
    [-11, -98], [11, -98], [-11, 98], [11, 98],
    [-98, -11], [-98, 11], [98, -11], [98, 11],
    [-46, -40], [46, 40], [-46, 40], [46, -40],
    [-76, -46], [76, 46], [-76, 46], [76, -46],
  ];
  const fPoleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 10.2, 6), steelMat, floodCoords.length);
  const fHeadInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.6, 0.65, 0.55),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    floodCoords.length,
  );
  floodCoords.forEach(([x, z], idx) => {
    dummy.position.set(x, 5.1, z);
    dummy.rotation.set(0, Math.atan2(-x, -z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fPoleInst.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(x, 10.35, z);
    dummy.updateMatrix();
    fHeadInst.setMatrixAt(idx, dummy.matrix);
  });
  [fPoleInst, fHeadInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  });

  // 11. Instanced Crystalline Glacial Ice Spires ringing the outer ridge (24 spires)
  const spireCoords: Array<[number, number, number]> = [
    [-108, -74, 1.4], [-112, -32, 1.2], [-112, 34, 1.3], [-108, 76, 1.5],
    [108, -76, 1.45], [112, -30, 1.25], [112, 36, 1.35], [108, 78, 1.5],
    [-72, -108, 1.3], [-30, -112, 1.4], [32, -112, 1.3], [74, -108, 1.5],
    [-74, 108, 1.35], [-28, 112, 1.2], [30, 112, 1.4], [72, 108, 1.3],
    [-40, -34, 0.65], [40, 34, 0.7], [-40, 34, 0.6], [40, -34, 0.65],
    [-98, -102, 1.7], [98, 102, 1.6], [-98, 102, 1.55], [98, -102, 1.7],
  ];
  const spireInst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.9, 7.2, 5), iceSpireMat, spireCoords.length);
  spireCoords.forEach(([x, z, sc], idx) => {
    dummy.position.set(x, 3.0 * sc, z);
    dummy.rotation.set((idx % 3 - 1) * 0.14, idx * 1.3, (idx % 2 === 0 ? 1 : -1) * 0.12);
    dummy.scale.set(sc * 0.9, sc * 1.15, sc * 0.9);
    dummy.updateMatrix();
    spireInst.setMatrixAt(idx, dummy.matrix);
  });
  spireInst.instanceMatrix.needsUpdate = true;
  spireInst.computeBoundingSphere();
  group.add(spireInst);

  // 12. Instanced Snow-Dusted Alpine Pine Forest (56 evergreens)
  const pineCoords: Array<[number, number, number]> = [
    [-42, -52, 1.05], [-38, -96, 1.2], [-62, -98, 1.15], [-98, -42, 1.25], [-104, -18, 1.0],
    [42, 52, 1.0], [38, 96, 1.18], [62, 98, 1.1], [98, 42, 1.2], [104, 18, 1.05],
    [-42, 52, 1.1], [-36, 98, 1.22], [-60, 98, 1.05], [-98, 44, 1.2], [-106, 22, 0.95],
    [42, -52, 1.08], [36, -98, 1.15], [60, -98, 1.24], [98, -44, 1.18], [106, -22, 1.0],
    [-108, -98, 1.35], [108, 98, 1.3], [-108, 98, 1.25], [108, -98, 1.35],
    [-76, -34, 0.95], [76, 34, 0.95], [-76, 34, 0.92], [76, -34, 0.92],
    [-34, -76, 0.98], [34, 76, 0.98], [-34, 76, 0.92], [34, -76, 0.92],
    [-96, -78, 1.12], [96, 78, 1.12], [-96, 78, 1.08], [96, -78, 1.08],
    [-104, -56, 1.18], [104, 56, 1.2], [-104, 58, 1.05], [104, -58, 1.15],
    [-54, -106, 1.25], [54, 106, 1.2], [-54, 106, 1.12], [54, -106, 1.22],
    [-18, -104, 1.05], [18, 104, 1.08], [-18, 104, 1.12], [18, -104, 1.02],
    [-90, -34, 1.0], [90, 34, 1.0], [-90, 36, 0.95], [90, -36, 0.98],
    [-34, -92, 0.92], [34, 92, 0.94], [-34, 92, 0.96], [34, -92, 0.95],
  ];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.96, metalness: 0.0 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1e3f35, roughness: 0.92, metalness: 0.0 });
  const snowTipMat = new THREE.MeshStandardMaterial({ color: 0xebf3fa, roughness: 0.86, metalness: 0.02 });

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 6);
  const cone1Geo = new THREE.ConeGeometry(2.55, 4.6, 7);
  const cone2Geo = new THREE.ConeGeometry(1.9, 4.0, 7);
  const capGeo = new THREE.ConeGeometry(1.15, 2.3, 7);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCoords.length);
  const cone1Inst = new THREE.InstancedMesh(cone1Geo, foliageMat, pineCoords.length);
  const cone2Inst = new THREE.InstancedMesh(cone2Geo, foliageMat, pineCoords.length);
  const capInst = new THREE.InstancedMesh(capGeo, snowTipMat, pineCoords.length);

  pineCoords.forEach(([x, z, sc], idx) => {
    const rot = idx * 1.37;
    dummy.position.set(x, 1.55 * sc, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x, 4.1 * sc, z);
    dummy.updateMatrix();
    cone1Inst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x, 6.4 * sc, z);
    dummy.rotation.set(0, rot + 0.5, 0);
    dummy.updateMatrix();
    cone2Inst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x, 8.1 * sc, z);
    dummy.updateMatrix();
    capInst.setMatrixAt(idx, dummy.matrix);
  });
  [trunkInst, cone1Inst, cone2Inst, capInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = inst !== capInst;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    group.add(inst);
  });

  // 13. Instanced Frosted Granite Boulders & High-Vis Polar Fuel Drums
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5d6d7d, roughness: 0.9, metalness: 0.05 });
  const rockGeo = new THREE.DodecahedronGeometry(1.2, 0);
  const rockCoords: Array<[number, number, number]> = [
    [-38, -14, 1.15], [38, 14, 1.2], [-38, 16, 1.0], [38, -16, 1.05],
    [-94, -22, 1.4], [94, 22, 1.5], [-94, 26, 1.3], [94, -26, 1.45],
    [-22, -94, 1.35], [22, 94, 1.4], [-24, 94, 1.25], [24, -94, 1.35],
    [-110, -58, 1.8], [110, 58, 1.7], [-110, 58, 1.65], [110, -58, 1.85],
    [-68, -42, 1.1], [68, 42, 1.15], [-68, 44, 1.05], [68, -44, 1.1],
  ];
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
  rockCoords.forEach(([x, z, sc], idx) => {
    dummy.position.set(x, sc * 0.45, z);
    dummy.rotation.set(idx * 0.5, idx * 1.2, idx * 0.3);
    dummy.scale.set(sc * 1.25, sc * 0.78, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
  });
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.receiveShadow = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  const drumGeo = new THREE.CylinderGeometry(0.5, 0.5, 1.4, 12);
  const drumCoords: Array<[number, number]> = [
    [-22, -26], [-20.8, -25.4], [22, 26], [20.8, 25.4],
    [-46, -40], [46, 40], [-48, 40], [48, -40],
    [-70, -60], [70, 60], [-72, 66], [72, -62],
    [-58, -36], [-56.8, -36.5], [58, 36], [56.8, 36.5],
  ];
  const drumInst = new THREE.InstancedMesh(drumGeo, rescueOrangeMat, drumCoords.length);
  drumCoords.forEach(([x, z], idx) => {
    dummy.position.set(x, 0.7, z);
    dummy.rotation.set(0, idx * 0.8, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    drumInst.setMatrixAt(idx, dummy.matrix);
  });
  drumInst.instanceMatrix.needsUpdate = true;
  drumInst.castShadow = true;
  drumInst.computeBoundingSphere();
  group.add(drumInst);

  // 14. Distant Jagged Snow-Capped Alpine Mountain Ring
  const mtnRockMat = new THREE.MeshStandardMaterial({ color: 0x4b5f73, roughness: 0.94, metalness: 0.04 });
  const mtnSnowMat = new THREE.MeshStandardMaterial({ color: 0xeef5fc, roughness: 0.86, metalness: 0.02 });
  const peaks: Array<[number, number, number, number]> = [
    [-195, -182, 76, 98],
    [-95, -214, 88, 114],
    [15, -220, 82, 124],
    [130, -206, 78, 102],
    [214, -95, 80, 98],
    [220, 40, 88, 108],
    [186, 178, 76, 92],
    [60, 218, 92, 112],
    [-78, 216, 84, 100],
    [-194, 176, 80, 96],
    [-218, 34, 86, 108],
    [-214, -84, 78, 94],
  ];
  peaks.forEach(([x, z, r, h], idx) => {
    const base = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mtnRockMat);
    base.position.set(x, h * 0.5 - 2, z);
    base.rotation.y = idx * 0.7;
    group.add(base);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.44, h * 0.44, 7), mtnSnowMat);
    cap.position.set(x, h * 0.79 - 2, z);
    cap.rotation.y = idx * 0.7;
    group.add(cap);
  });

  // 15. Crisp Glacier Sky Dome + Gentle Falling Snowflakes
  const { skyDome, skyUniforms } = createSkyDome([0.45, 0.56, -0.68], 0.58);
  group.add(skyDome);

  const ambientPoints = createAmbientParticles(textures.snowPuff, 460, 0xf2f8ff, 0.78, 0.72, 34);
  group.add(ambientPoints);

  return {
    mapId: 'alpine',
    halfExtent: MAP_HALF_EXTENT,
    spawnPoints: DEFAULT_SPAWN_POINTS,
    crateSpots: DEFAULT_CRATE_SPOTS,
    group,
    obstacles,
    skyUniforms,
    radarDish,
    rotatingProps,
    ambientPoints,
    ambientSpeedY: -3.4,
    ambientDriftX: 1.8,
    dispose: () => disposeGroup(group),
  };
}

export const VALLEY_CRATE_SPOTS: CrateSpot[] = [
  { kind: 'repair', x: 0, z: 0 },
  { kind: 'overcharge', x: -34, z: -34 },
  { kind: 'overcharge', x: 34, z: 34 },
  { kind: 'fuel', x: 0, z: -115 },
  { kind: 'fuel', x: 0, z: 115 },
  { kind: 'repair', x: -260, z: -140 },
  { kind: 'overcharge', x: -260, z: -260 },
  { kind: 'fuel', x: -260, z: 115 },
  { kind: 'repair', x: 270, z: -145 },
  { kind: 'overcharge', x: 270, z: -230 },
  { kind: 'fuel', x: 260, z: 115 },
  { kind: 'repair', x: -190, z: 290 },
  { kind: 'overcharge', x: 210, z: 280 },
  { kind: 'fuel', x: 0, z: -350 },
  { kind: 'repair', x: -460, z: 0 },
  { kind: 'repair', x: 460, z: 0 },
];

export function createRedlineValleyMap(textures: DesertTextures): BattleMap {
  const group = new THREE.Group();
  const obstacles: BoxObstacle[] = [];
  const rotatingProps: THREE.Object3D[] = [];
  const dummy = new THREE.Object3D();

  // Deterministic PRNG so multiplayer matches share identical prop placement
  let seed = 421973;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Expansive 1800x1800 Highland Valley Floor (1200x1200 playable + scenic valley rim)
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.valleyGrassAlbedo,
    roughnessMap: textures.valleyGrassRoughness,
    bumpMap: textures.valleyGrassBump,
    bumpScale: 0.16,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1900, 1900), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Shared industrial & highland materials
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltAlbedo,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.05,
    color: 0x62676c,
    roughness: 0.82,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteAlbedo,
    bumpMap: textures.concreteBump,
    bumpScale: 0.09,
    color: 0xc2c6c4,
    roughness: 0.84,
    metalness: 0.06,
  });
  const darkSlateMat = new THREE.MeshStandardMaterial({
    map: textures.rockSlateAlbedo,
    bumpMap: textures.concreteBump,
    bumpScale: 0.1,
    roughness: 0.86,
    metalness: 0.08,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3a4046,
    roughness: 0.42,
    metalness: 0.78,
  });
  const yellowCraneMat = new THREE.MeshStandardMaterial({
    color: 0xd99b26,
    roughness: 0.46,
    metalness: 0.42,
  });
  const siloMat = new THREE.MeshStandardMaterial({
    map: textures.siloMetalAlbedo,
    roughness: 0.36,
    metalness: 0.68,
  });
  const containerMats = [
    new THREE.MeshStandardMaterial({
      map: textures.containerOlive,
      bumpMap: textures.containerBump,
      bumpScale: 0.12,
      roughness: 0.56,
      metalness: 0.38,
    }),
    new THREE.MeshStandardMaterial({
      map: textures.containerRust,
      bumpMap: textures.containerBump,
      bumpScale: 0.12,
      roughness: 0.6,
      metalness: 0.36,
    }),
    new THREE.MeshStandardMaterial({
      map: textures.containerSlate,
      bumpMap: textures.containerBump,
      bumpScale: 0.12,
      roughness: 0.52,
      metalness: 0.44,
    }),
    new THREE.MeshStandardMaterial({
      map: textures.containerRescue,
      bumpMap: textures.containerBump,
      bumpScale: 0.12,
      roughness: 0.5,
      metalness: 0.4,
    }),
  ];

  const addRoad = (w: number, l: number, x: number, z: number, rotZ = 0, y = 0.04) => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, l), roadMat);
    r.rotation.x = -Math.PI / 2;
    r.rotation.z = rotZ;
    r.position.set(x, y, z);
    r.receiveShadow = true;
    group.add(r);
  };

  const addBox = (
    id: string,
    cx: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    kind: BoxObstacle['kind'],
    yBase = 0,
    solid = true,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    mesh.position.set(cx, yBase + sy * 0.5, cz);
    mesh.castShadow = sy > 1.2;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (solid && yBase < 1.5) {
      obstacles.push({
        id,
        cx,
        cz,
        hx: sx * 0.5,
        hz: sz * 0.5,
        height: yBase + sy,
        kind,
      });
    }
    return mesh;
  };

  // 2. Four-Lane Cross-Valley Expressways + Perimeter Beltway Highway + Landmark Connectors
  // Primary cross axes (length 1180)
  addRoad(28, 1180, 0, 0, 0, 0.04);
  addRoad(28, 1180, 0, 0, Math.PI / 2, 0.045);
  // Outer Beltway Loop (±460)
  addRoad(20, 940, -460, 0, 0, 0.036);
  addRoad(20, 940, 460, 0, 0, 0.036);
  addRoad(20, 940, 0, -460, Math.PI / 2, 0.039);
  addRoad(20, 940, 0, 460, Math.PI / 2, 0.039);
  // District north-south connector boulevards (aligned with West & East river bridges at ±260)
  addRoad(18, 920, -260, 0, 0, 0.038);
  addRoad(18, 920, 260, 0, 0, 0.038);
  // Harbor east-west service avenue (south of river)
  addRoad(18, 920, 0, 285, Math.PI / 2, 0.037);
  // Wind Farm Ridge service road
  addRoad(14, 780, 0, -350, Math.PI / 2, 0.034);

  // 3. Highland River (z = 115, width = 38) with 3 Wide Concrete Tank Bridges (x = -260, 0, 260)
  const riverZ = 115;
  const riverW = 38;
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x245d78,
    roughness: 0.16,
    metalness: 0.36,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const riverBankMat = new THREE.MeshStandardMaterial({
    color: 0x9b8c74,
    roughness: 0.94,
    metalness: 0.02,
  });
  const riverBed = new THREE.Mesh(new THREE.PlaneGeometry(1260, riverW + 10), riverBankMat);
  riverBed.rotation.x = -Math.PI / 2;
  riverBed.position.set(0, 0.015, riverZ);
  riverBed.receiveShadow = true;
  group.add(riverBed);

  const riverWater = new THREE.Mesh(new THREE.PlaneGeometry(1260, riverW), riverMat);
  riverWater.rotation.x = -Math.PI / 2;
  riverWater.position.set(0, 0.028, riverZ);
  riverWater.receiveShadow = true;
  group.add(riverWater);

  // Blocked river spans leave clean open lanes for the 3 bridges:
  // Bridge W: x in [-278, -242], Bridge C: x in [-22, 22], Bridge E: x in [242, 278]
  const riverSpans: Array<[number, number]> = [
    [-600, -278],
    [-242, -22],
    [22, 242],
    [278, 600],
  ];
  riverSpans.forEach(([x0, x1], idx) => {
    const cx = (x0 + x1) * 0.5;
    const len = x1 - x0;
    // Low tank blocker inside water so shells fly over (height: 1.35) while tanks use bridges
    obstacles.push({
      id: `val_river_${idx}`,
      cx,
      cz: riverZ,
      hx: len * 0.5,
      hz: riverW * 0.5 - 1.5,
      height: 1.35,
      kind: 'wall',
    });
    // Low concrete shoreline embankment strips for crisp visual edge
    const northBank = new THREE.Mesh(new THREE.BoxGeometry(len, 0.75, 2.2), concreteMat);
    northBank.position.set(cx, 0.375, riverZ - riverW * 0.5);
    northBank.receiveShadow = true;
    group.add(northBank);

    const southBank = new THREE.Mesh(new THREE.BoxGeometry(len, 0.75, 2.2), concreteMat);
    southBank.position.set(cx, 0.375, riverZ + riverW * 0.5);
    southBank.receiveShadow = true;
    group.add(southBank);
  });

  // 3 Wide Concrete Tank Bridges
  const bridgeSpecs: Array<[number, number]> = [
    [-260, 34],
    [0, 42],
    [260, 34],
  ];
  bridgeSpecs.forEach(([bx, bw], idx) => {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.45, riverW + 14), concreteMat);
    deck.position.set(bx, 0.12, riverZ);
    deck.receiveShadow = true;
    group.add(deck);

    // Asphalt driving strip across bridge deck
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(bw - 6, riverW + 14), roadMat);
    lane.rotation.x = -Math.PI / 2;
    lane.position.set(bx, 0.36, riverZ);
    lane.receiveShadow = true;
    group.add(lane);

    // Concrete bridge parapets on left & right sides (leaving the road wide open)
    addBox(`val_bpar_w_${idx}`, bx - bw * 0.5 + 1.1, riverZ, 2.2, 1.5, riverW + 10, concreteMat, 'wall', 0.25);
    addBox(`val_bpar_e_${idx}`, bx + bw * 0.5 - 1.1, riverZ, 2.2, 1.5, riverW + 10, concreteMat, 'wall', 0.25);

    // Bridge approach steel portal arches (high overhead clearance)
    for (const side of [-1, 1]) {
      const py = 11.5;
      const pz = riverZ + side * (riverW * 0.5 + 2);
      const pillarL = new THREE.Mesh(new THREE.BoxGeometry(1.6, py, 1.6), steelMat);
      pillarL.position.set(bx - bw * 0.5 + 1.1, py * 0.5, pz);
      pillarL.castShadow = true;
      const pillarR = new THREE.Mesh(new THREE.BoxGeometry(1.6, py, 1.6), steelMat);
      pillarR.position.set(bx + bw * 0.5 - 1.1, py * 0.5, pz);
      pillarR.castShadow = true;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(bw + 1.2, 1.3, 1.8), yellowCraneMat);
      beam.position.set(bx, py + 0.5, pz);
      beam.castShadow = true;
      group.add(pillarL, pillarR, beam);
    }
  });

  // 4. Central Citadel Plaza (0, 0) — concrete tactical ring, blast walls, corner towers, hero radar
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(62, 48), concreteMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.055;
  plaza.receiveShadow = true;
  group.add(plaza);

  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(52, 58, 48),
    new THREE.MeshStandardMaterial({ color: 0x3b4146, roughness: 0.78, metalness: 0.14 }),
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.062;
  plazaRing.receiveShadow = true;
  group.add(plazaRing);

  // Inner Citadel cover walls & stacked containers
  const citadelWalls: Array<[number, number, number, number, number]> = [
    [-26, -14, 1.8, 2.5, 14],
    [26, 14, 1.8, 2.5, 14],
    [-14, 26, 14, 2.5, 1.8],
    [14, -26, 14, 2.5, 1.8],
    [-38, -36, 12, 2.6, 1.8],
    [38, 36, 12, 2.6, 1.8],
    [38, -36, 1.8, 2.6, 12],
    [-38, 36, 1.8, 2.6, 12],
  ];
  citadelWalls.forEach(([x, z, sx, sy, sz], i) => {
    addBox(`val_cit_w_${i}`, x, z, sx, sy, sz, concreteMat, 'wall');
  });

  // 4 Corner Citadel Watchtowers
  const watchOffsets: Array<[number, number]> = [
    [-46, -46],
    [46, -46],
    [-46, 46],
    [46, 46],
  ];
  watchOffsets.forEach(([wx, wz], i) => {
    addBox(`val_cit_tw_${i}`, wx, wz, 7.5, 11, 7.5, darkSlateMat, 'tower');
    const deck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.4, 10.5), steelMat);
    deck.position.set(wx, 11.7, wz);
    deck.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.5, 9.4), yellowCraneMat);
    roof.position.set(wx, 15.2, wz);
    roof.castShadow = true;
    group.add(deck, roof);
  });

  // Hero Central Citadel Communications Radar Spire
  const radarDish = addRadarTower(group, addBox, 20, -20, darkSlateMat, steelMat, 0xe8edf2, 0xf59e0b);

  // 5. West Airfield (-260, -160): painted Runway, Helipad, Hangars & ATC Control Tower
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 280),
    new THREE.MeshStandardMaterial({
      map: textures.runwayAlbedo,
      roughness: 0.84,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(-295, 0.055, -165);
  runway.receiveShadow = true;
  group.add(runway);

  const helipad = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 42),
    new THREE.MeshStandardMaterial({
      map: textures.helipadAlbedo,
      roughness: 0.82,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  helipad.rotation.x = -Math.PI / 2;
  helipad.position.set(-215, 0.06, -120);
  helipad.receiveShadow = true;
  group.add(helipad);

  // Two large aircraft hangars west of runway
  const addHangar = (id: string, hx: number, hz: number, roofColor: number) => {
    addBox(id, hx, hz, 34, 11, 24, concreteMat, 'shed');
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(12.2, 12.2, 34.4, 16, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.52, metalness: 0.48 }),
    );
    arch.rotation.z = Math.PI / 2;
    arch.position.set(hx, 11, hz);
    arch.castShadow = true;
    arch.receiveShadow = true;
    group.add(arch);
  };
  addHangar('val_hangar_1', -358, -110, 0x4b5563);
  addHangar('val_hangar_2', -358, -210, 0x5c6650);

  // Air Traffic Control Tower
  addBox('val_atc_base', -348, -32, 12, 18, 12, concreteMat, 'tower');
  const atcCab = new THREE.Mesh(
    new THREE.CylinderGeometry(9.5, 7.2, 6.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.72 }),
  );
  atcCab.position.set(-348, 21.1, -32);
  atcCab.castShadow = true;
  const atcCap = new THREE.Mesh(new THREE.CylinderGeometry(10.6, 10.6, 1.2, 8), yellowCraneMat);
  atcCap.position.set(-348, 24.6, -32);
  group.add(atcCab, atcCap);

  // 6. East Fuel Refinery (290, -155): Giant Oil Storage Silos, Piping, Containment Walls
  const refineryPad = new THREE.Mesh(new THREE.PlaneGeometry(165, 195), concreteMat);
  refineryPad.rotation.x = -Math.PI / 2;
  refineryPad.position.set(325, 0.048, -155);
  refineryPad.receiveShadow = true;
  group.add(refineryPad);

  const siloPositions: Array<[number, number, number, number]> = [
    [300, -100, 15, 22],
    [352, -100, 15, 22],
    [300, -155, 17, 25],
    [356, -155, 15, 20],
    [300, -210, 14, 18],
    [352, -210, 18, 26],
  ];
  siloPositions.forEach(([sx, sz, rad, h], i) => {
    const tankMesh = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 24), siloMat);
    tankMesh.position.set(sx, h * 0.5, sz);
    tankMesh.castShadow = true;
    tankMesh.receiveShadow = true;
    group.add(tankMesh);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.15, 0.45, 6, 24), yellowCraneMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(sx, h - 1.2, sz);
    group.add(rim);

    // Square bounding collision aligned with tank cylinder
    obstacles.push({
      id: `val_silo_${i}`,
      cx: sx,
      cz: sz,
      hx: rad * 0.88,
      hz: rad * 0.88,
      height: h,
      kind: 'tower',
    });
  });

  // Overhead steel refinery pipeline connecting silos
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 130, 10), steelMat);
  pipe.rotation.x = Math.PI / 2;
  pipe.position.set(326, 8.5, -155);
  pipe.castShadow = true;
  group.add(pipe);

  // Refinery perimeter containment walls & rescue-orange cargo
  addBox('val_ref_cont_1', 265, -215, 16, 4.2, 5.2, containerMats[3], 'container');
  addBox('val_ref_cont_2', 265, -215, 16, 4.2, 5.2, containerMats[2], 'container', 4.2);
  addBox('val_ref_wall_1', 274, -84, 2.0, 2.8, 22, concreteMat, 'wall');
  addBox('val_ref_wall_2', 394, -155, 2.4, 3.2, 160, concreteMat, 'wall');

  // 7. North Wind Farm Ridge (z = -350): 6 Rotating Giant Wind Turbines!
  const turbineXs = [-350, -210, -70, 70, 210, 350];
  const turbineMat = new THREE.MeshStandardMaterial({ color: 0xeaf0f4, roughness: 0.38, metalness: 0.25 });
  const bladeGeo = new THREE.BoxGeometry(1.8, 19, 0.55);
  turbineXs.forEach((tx, idx) => {
    const tz = -385;
    addBox(`val_wt_pad_${idx}`, tx, tz, 9.5, 1.8, 9.5, concreteMat, 'wall');
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.1, 52, 12), turbineMat);
    mast.position.set(tx, 27.5, tz);
    mast.castShadow = true;
    group.add(mast);

    const nacelle = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.6, 8.2), turbineMat);
    nacelle.position.set(tx, 53.5, tz);
    group.add(nacelle);

    const rotor = new THREE.Group();
    rotor.position.set(tx, 53.5, tz + 4.5);
    const hub = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 10), yellowCraneMat);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);

    for (let b = 0; b < 3; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(bladeGeo, turbineMat);
      blade.position.y = 9.8;
      arm.add(blade);
      rotor.add(arm);
    }
    rotor.rotation.z = idx * 1.1;
    group.add(rotor);
    rotatingProps.push(rotor);
  });

  // 8. South Harbor Container Yard (-190, 290 & 210, 280) + Yellow Overhead Gantry Cranes
  const yardPadW = new THREE.Mesh(new THREE.PlaneGeometry(210, 120), concreteMat);
  yardPadW.rotation.x = -Math.PI / 2;
  yardPadW.position.set(-195, 0.045, 355);
  yardPadW.receiveShadow = true;
  group.add(yardPadW);

  const yardPadE = new THREE.Mesh(new THREE.PlaneGeometry(210, 120), concreteMat);
  yardPadE.rotation.x = -Math.PI / 2;
  yardPadE.position.set(205, 0.045, 355);
  yardPadE.receiveShadow = true;
  group.add(yardPadE);

  const harborStacks: Array<[number, number, number, number, number, number, number?]> = [
    // West Harbor
    [-150, 330, 18, 4.4, 5.2, 0],
    [-150, 330, 18, 4.4, 5.2, 1, 4.4],
    [-188, 330, 18, 4.4, 5.2, 2],
    [-228, 330, 18, 4.4, 5.2, 3],
    [-228, 330, 18, 4.4, 5.2, 0, 4.4],
    [-150, 375, 18, 4.4, 5.2, 3],
    [-190, 375, 18, 4.4, 5.2, 1],
    [-232, 375, 18, 4.4, 5.2, 2],
    [-112, 352, 5.2, 4.4, 18, 0],
    // East Harbor
    [155, 330, 18, 4.4, 5.2, 2],
    [155, 330, 18, 4.4, 5.2, 3, 4.4],
    [195, 330, 18, 4.4, 5.2, 1],
    [235, 330, 18, 4.4, 5.2, 0],
    [155, 375, 18, 4.4, 5.2, 1],
    [195, 375, 18, 4.4, 5.2, 2],
    [195, 375, 18, 4.4, 5.2, 3, 4.4],
    [235, 375, 18, 4.4, 5.2, 0],
    [118, 352, 5.2, 4.4, 18, 1],
  ];
  harborStacks.forEach(([x, z, sx, sy, sz, matIdx, yBase], i) => {
    addBox(`val_harb_${i}`, x, z, sx, sy, sz, containerMats[matIdx], 'container', yBase || 0);
  });

  // Twin Yellow Overhead Gantry Cranes spanning Harbor container lanes
  for (const gx of [-192, 198]) {
    const gz = 352;
    const h = 24;
    for (const dx of [-42, 42]) {
      for (const dz of [-14, 14]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(2.2, h, 2.2), yellowCraneMat);
        leg.position.set(gx + dx, h * 0.5, gz + dz);
        leg.castShadow = true;
        group.add(leg);
      }
    }
    const girder1 = new THREE.Mesh(new THREE.BoxGeometry(92, 2.8, 3.0), yellowCraneMat);
    girder1.position.set(gx, h + 1, gz - 14);
    const girder2 = new THREE.Mesh(new THREE.BoxGeometry(92, 2.8, 3.0), yellowCraneMat);
    girder2.position.set(gx, h + 1, gz + 14);
    const trolley = new THREE.Mesh(new THREE.BoxGeometry(8, 2.6, 32), steelMat);
    trolley.position.set(gx + 8, h + 3.2, gz);
    group.add(girder1, girder2, trolley);
  }

  // Additional strategic roadside forward outposts across outer quadrants (±420)
  const outposts: Array<[number, number, number]> = [
    [-415, -360, 0],
    [415, -360, 2],
    [-415, 220, 1],
    [415, 220, 3],
    [-125, -245, 0],
    [125, -245, 2],
    [-125, 215, 3],
    [125, 215, 1],
  ];
  outposts.forEach(([ox, oz, mIdx], i) => {
    addBox(`val_out_a_${i}`, ox, oz, 16, 4.0, 4.8, containerMats[mIdx], 'container');
    addBox(`val_out_b_${i}`, ox + 12, oz + 12, 4.8, 4.0, 14, concreteMat, 'wall');
  });

  // 9. Instanced Cypress / Highland Pine Forest (160 lush trees safely clear of roads & landmarks)
  const isClearForProp = (x: number, z: number, minPad = 26): boolean => {
    if (Math.abs(x) > 575 || Math.abs(z) > 575) return false;
    // Keep cross expressways, connectors, beltway & harbor road clear
    if (Math.abs(x) < minPad + 14 || Math.abs(z) < minPad + 14) return false;
    if (Math.abs(Math.abs(x) - 460) < minPad + 8 || Math.abs(Math.abs(z) - 460) < minPad + 8) return false;
    if (Math.abs(Math.abs(x) - 260) < minPad + 6) return false;
    if (Math.abs(z - 285) < minPad + 6 || Math.abs(z + 350) < minPad + 6) return false;
    // River corridor
    if (Math.abs(z - riverZ) < riverW * 0.5 + minPad) return false;
    // Central Citadel plaza
    if (Math.hypot(x, z) < 82) return false;
    // West Airfield + Hangars
    if (x > -400 && x < -175 && z > -325 && z < 10) return false;
    // East Fuel Refinery
    if (x > 240 && x < 425 && z > -275 && z < -45) return false;
    // South Harbor Yards
    if (z > 280 && z < 430 && Math.abs(x) > 85 && Math.abs(x) < 330) return false;
    // Spawn points
    for (const sp of VALLEY_SPAWN_POINTS) {
      if (Math.hypot(x - sp.x, z - sp.z) < 34) return false;
    }
    return true;
  };

  const treeCoords: Array<[number, number, number]> = [];
  for (let attempt = 0; attempt < 1300 && treeCoords.length < 220; attempt++) {
    const tx = (rand() - 0.5) * 1120;
    const tz = (rand() - 0.5) * 1120;
    if (!isClearForProp(tx, tz, 20)) continue;
    const sc = 1.0 + rand() * 1.15;
    treeCoords.push([tx, tz, sc]);
  }
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3d2b, roughness: 0.96, metalness: 0.0 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2f4e32, roughness: 0.92, metalness: 0.0 });
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 4.2, 6);
  const cone1Geo = new THREE.ConeGeometry(3.2, 6.4, 7);
  const cone2Geo = new THREE.ConeGeometry(2.2, 5.2, 7);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const cone1Inst = new THREE.InstancedMesh(cone1Geo, pineMat, treeCoords.length);
  const cone2Inst = new THREE.InstancedMesh(cone2Geo, pineMat, treeCoords.length);

  treeCoords.forEach(([tx, tz, sc], idx) => {
    const rot = rand() * Math.PI * 2;
    dummy.position.set(tx, 2.1 * sc, tz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 5.6 * sc, tz);
    dummy.updateMatrix();
    cone1Inst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 9.0 * sc, tz);
    dummy.rotation.set(0, rot + 0.5, 0);
    dummy.updateMatrix();
    cone2Inst.setMatrixAt(idx, dummy.matrix);
  });
  [trunkInst, cone1Inst, cone2Inst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    group.add(inst);
  });

  // 10. Instanced Highland Boulders (96 boulders scattered around wilderness ridges)
  const rockCoords: Array<[number, number, number]> = [];
  for (let attempt = 0; attempt < 650 && rockCoords.length < 96; attempt++) {
    const rx = (rand() - 0.5) * 1120;
    const rz = (rand() - 0.5) * 1120;
    if (!isClearForProp(rx, rz, 18)) continue;
    rockCoords.push([rx, rz, 1.4 + rand() * 2.2]);
  }
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x77766e, roughness: 0.94, metalness: 0.04 });
  const rockGeo = new THREE.DodecahedronGeometry(1.4, 0);
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
  rockCoords.forEach(([rx, rz, sc], idx) => {
    dummy.position.set(rx, sc * 0.55, rz);
    dummy.rotation.set(idx * 0.5, idx * 1.1, idx * 0.3);
    dummy.scale.set(sc * 1.35, sc * 0.78, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
  });
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.receiveShadow = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  // 11. Instanced Highway Light Poles along Central Cross Expressways (56 poles)
  const poleCoords: Array<[number, number]> = [];
  for (let d = -420; d <= 420; d += 60) {
    if (Math.abs(d) < 75 || Math.abs(d - riverZ) < 35) continue;
    poleCoords.push([16, d], [-16, d], [d, 16], [d, -16]);
  }
  const poleGeo = new THREE.CylinderGeometry(0.22, 0.32, 11.5, 6);
  const armGeo = new THREE.BoxGeometry(3.6, 0.25, 0.25);
  const poleInst = new THREE.InstancedMesh(poleGeo, steelMat, poleCoords.length);
  const armInst = new THREE.InstancedMesh(armGeo, steelMat, poleCoords.length);
  poleCoords.forEach(([px, pz], idx) => {
    dummy.position.set(px, 5.75, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px, 11.4, pz);
    dummy.rotation.set(0, Math.abs(px) > Math.abs(pz) ? Math.PI / 2 : 0, 0);
    dummy.updateMatrix();
    armInst.setMatrixAt(idx, dummy.matrix);
  });
  [poleInst, armInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  });

  // 11b. Highway Overhead Gantry Sign Arches (clear high overhead clearance)
  const signGreenMat = new THREE.MeshStandardMaterial({ color: 0x1e5c3a, roughness: 0.55, metalness: 0.2 });
  const gantrySpecs: Array<[number, number, boolean]> = [
    [0, -145, false],
    [0, 240, false],
    [-160, 0, true],
    [160, 0, true],
  ];
  gantrySpecs.forEach(([gx, gz, alongX]) => {
    const g = new THREE.Group();
    g.position.set(gx, 0, gz);
    if (alongX) g.rotation.y = Math.PI / 2;
    const pL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 13.5, 1.1), steelMat);
    pL.position.set(-16.5, 6.75, 0);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(1.1, 13.5, 1.1), steelMat);
    pR.position.set(16.5, 6.75, 0);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(34, 1.0, 1.0), steelMat);
    beam.position.set(0, 13.2, 0);
    const board = new THREE.Mesh(new THREE.BoxGeometry(18, 3.0, 0.5), signGreenMat);
    board.position.set(0, 13.4, 0.55);
    g.add(pL, pR, beam, board);
    group.add(g);
  });

  // 11c. Concrete Jersey Barriers flanking the 3 River Bridge approaches (lanes kept wide open)
  const barrierCoords: Array<[number, number]> = [];
  for (const bx of [-260, 0, 260]) {
    const halfLane = bx === 0 ? 19.5 : 15.5;
    for (const side of [-1, 1]) {
      const bz = riverZ + side * (riverW * 0.5 + 11.5);
      barrierCoords.push([bx - halfLane, bz], [bx + halfLane, bz]);
    }
  }
  const barrierInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 1.35, 6.8), concreteMat, barrierCoords.length);
  barrierCoords.forEach(([bx, bz], idx) => {
    dummy.position.set(bx, 0.68, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    barrierInst.setMatrixAt(idx, dummy.matrix);
    obstacles.push({ id: `val_jbar_${idx}`, cx: bx, cz: bz, hx: 0.75, hz: 3.4, height: 1.35, kind: 'wall' });
  });
  barrierInst.instanceMatrix.needsUpdate = true;
  barrierInst.computeBoundingSphere();
  group.add(barrierInst);

  // 11d. North Wind Farm Solar Panel Array (32 angled dark-blue photovoltaic panels)
  const solarCoords: Array<[number, number]> = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      solarCoords.push([-185 + col * 14, -310 - row * 12]);
    }
  }
  const solarPanelMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.24, metalness: 0.72 });
  const solarTopInst = new THREE.InstancedMesh(new THREE.BoxGeometry(8.5, 0.3, 4.8), solarPanelMat, solarCoords.length);
  const solarLegInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.34, 2.2, 6), steelMat, solarCoords.length);
  solarCoords.forEach(([sx, sz], idx) => {
    dummy.position.set(sx, 2.35, sz);
    dummy.rotation.set(0.38, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    solarTopInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(sx, 1.1, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    solarLegInst.setMatrixAt(idx, dummy.matrix);
  });
  [solarTopInst, solarLegInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  });

  // 11e. West Airfield Glowing Runway Approach Edge Beacons (20 marker lights)
  const beaconCoords: Array<[number, number]> = [];
  for (let bz = -290; bz <= -40; bz += 27.5) {
    beaconCoords.push([-321, bz], [-269, bz]);
  }
  const beaconInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.85, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    beaconCoords.length,
  );
  beaconCoords.forEach(([bx, bz], idx) => {
    dummy.position.set(bx, 0.7, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    beaconInst.setMatrixAt(idx, dummy.matrix);
  });
  beaconInst.instanceMatrix.needsUpdate = true;
  beaconInst.computeBoundingSphere();
  group.add(beaconInst);

  // 11f. Six Parked Tactical Military Cargo Trucks (clear of primary highways)
  const truckOliveMat = new THREE.MeshStandardMaterial({ color: 0x4b5540, roughness: 0.72, metalness: 0.25 });
  const truckWheelMat = new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.9, metalness: 0.1 });
  const addCargoTruck = (id: string, tx: number, tz: number, rotY: number) => {
    const t = new THREE.Group();
    t.position.set(tx, 0, tz);
    t.rotation.y = rotY;
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 10.2), steelMat);
    chassis.position.y = 1.15;
    chassis.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.3, 3.0), truckOliveMat);
    cab.position.set(0, 2.8, 3.1);
    cab.castShadow = true;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.6, 6.2), containerMats[0]);
    bed.position.set(0, 2.95, -1.8);
    bed.castShadow = true;
    t.add(chassis, cab, bed);
    for (const wx of [-2.1, 2.1]) {
      for (const wz of [-3.4, 0.4, 3.4]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.65, 10), truckWheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.85, wz);
        t.add(w);
      }
    }
    group.add(t);
    obstacles.push({ id, cx: tx, cz: tz, hx: 3.1, hz: 5.2, height: 4.2, kind: 'container' });
  };
  addCargoTruck('val_trk_1', -215, -168, 0.2);
  addCargoTruck('val_trk_2', -215, -205, -0.15);
  addCargoTruck('val_trk_3', 280, -76, 1.45);
  addCargoTruck('val_trk_4', 325, -72, 1.6);
  addCargoTruck('val_trk_5', -138, 312, 0.08);
  addCargoTruck('val_trk_6', 142, 312, -0.12);

  // 11g. Harbor Mooring Bollards (24 yellow dock bollards lining Harbor yards)
  const bollardCoords: Array<[number, number]> = [];
  for (let i = 0; i < 6; i++) {
    bollardCoords.push([-275 + i * 32, 298], [-275 + i * 32, 412], [118 + i * 32, 298], [118 + i * 32, 412]);
  }
  const bollardInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.72, 1.6, 8), yellowCraneMat, bollardCoords.length);
  bollardCoords.forEach(([bx, bz], idx) => {
    dummy.position.set(bx, 0.8, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(idx, dummy.matrix);
  });
  bollardInst.instanceMatrix.needsUpdate = true;
  bollardInst.computeBoundingSphere();
  group.add(bollardInst);

  // 12. Instanced Hazard Fuel Drums clustered at Airfield, Refinery, Outposts & Harbor (64 drums)
  const drumCoords: Array<[number, number]> = [
    [-245, -145], [-243, -146], [-244, -143], [-328, -95], [-326, -96], [-329, -98],
    [282, -125], [284, -124], [283, -127], [282, -185], [284, -184], [285, -186],
    [325, -125], [327, -126], [326, -188], [328, -187], [326, -128], [328, -124],
    [-162, 322], [-160, 323], [-210, 322], [-208, 323], [-161, 325], [-209, 325],
    [168, 322], [170, 323], [218, 322], [220, 323], [169, 325], [219, 325],
    [-34, -34], [-32, -35], [34, 34], [32, 35], [34, -34], [-34, 34],
    [-405, -350], [-403, -351], [405, -350], [403, -351], [-404, -348], [404, -348],
    [-405, 210], [-403, 211], [405, 210], [403, 211], [-404, 213], [404, 213],
    [-115, -235], [-113, -236], [115, -235], [113, -236], [-114, -233], [114, -233],
    [-115, 205], [-113, 206], [115, 205], [113, 206], [-114, 208], [114, 208],
    [-265, 92], [-263, 92], [265, 92], [263, 92],
  ];
  const drumMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.5, metalness: 0.44 });
  const drumGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.5, 10);
  const drumInst = new THREE.InstancedMesh(drumGeo, drumMat, drumCoords.length);
  drumCoords.forEach(([dx, dz], idx) => {
    dummy.position.set(dx, 0.75, dz);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    drumInst.setMatrixAt(idx, dummy.matrix);
  });
  drumInst.instanceMatrix.needsUpdate = true;
  drumInst.computeBoundingSphere();
  group.add(drumInst);

  // 13. Perimeter Reinforced Boundary Retaining Walls (±601.5)
  const edge = VALLEY_HALF_EXTENT + 1.5;
  addBox('val_bound_n', 0, -edge, VALLEY_HALF_EXTENT * 2 + 8, 6.5, 3, darkSlateMat, 'wall');
  addBox('val_bound_s', 0, edge, VALLEY_HALF_EXTENT * 2 + 8, 6.5, 3, darkSlateMat, 'wall');
  addBox('val_bound_w', -edge, 0, 3, 6.5, VALLEY_HALF_EXTENT * 2 + 8, darkSlateMat, 'wall');
  addBox('val_bound_e', edge, 0, 3, 6.5, VALLEY_HALF_EXTENT * 2 + 8, darkSlateMat, 'wall');

  // 14. 16 Towering Snow-Dusted Highland Mountain Peaks ringing the 1200x1200 valley
  const mtnRockMat = new THREE.MeshStandardMaterial({ color: 0x5c645e, roughness: 0.95, metalness: 0.02 });
  const mtnSnowMat = new THREE.MeshStandardMaterial({ color: 0xeef3f7, roughness: 0.88, metalness: 0.02 });
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + 0.14;
    const dist = 760 + (i % 3) * 62;
    const r = 135 + (i % 4) * 28;
    const h = 165 + ((i * 37) % 95);
    const px = Math.cos(ang) * dist;
    const pz = Math.sin(ang) * dist;

    const base = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mtnRockMat);
    base.position.set(px, h * 0.5 - 4, pz);
    base.rotation.y = i * 0.85;
    group.add(base);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 7), mtnSnowMat);
    cap.position.set(px, h * 0.8 - 4, pz);
    cap.rotation.y = i * 0.85;
    group.add(cap);
  }

  // 15. Wide Horizon Sky Dome (radius 1550) + Sunlit Highland Pollen/Dust Motes
  const { skyDome, skyUniforms } = createSkyDome([0.55, 0.48, -0.68], 0.52, 1550);
  group.add(skyDome);

  const ambientPoints = createAmbientParticles(textures.dustPuff, 300, 0xf3e8d0, 1.15, 0.3, 22);
  group.add(ambientPoints);

  return {
    mapId: 'valley',
    halfExtent: VALLEY_HALF_EXTENT,
    spawnPoints: VALLEY_SPAWN_POINTS,
    crateSpots: VALLEY_CRATE_SPOTS,
    group,
    obstacles,
    skyUniforms,
    radarDish,
    rotatingProps,
    ambientPoints,
    ambientSpeedY: -0.45,
    ambientDriftX: 2.8,
    dispose: () => disposeGroup(group),
  };
}

export function createBattlefieldMap(mapId: MapId, textures: DesertTextures): BattleMap {
  if (mapId === 'alpine') return createAlpineFrostbaseMap(textures);
  if (mapId === 'valley') return createRedlineValleyMap(textures);
  return createDesertOutpostMap(textures);
}
