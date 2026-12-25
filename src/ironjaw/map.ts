import * as THREE from 'three';
import type { DesertTextures } from './textures';
import type { BoxObstacle } from './types';

export const MAP_HALF_EXTENT = 120; // Expansive 240x240 desert base battlefield

export interface DesertMap {
  group: THREE.Group;
  obstacles: BoxObstacle[];
  skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
  radarDish: THREE.Group;
  dispose: () => void;
}

export function createDesertOutpostMap(textures: DesertTextures): DesertMap {
  const group = new THREE.Group();
  const obstacles: BoxObstacle[] = [];

  // 1. Wide sun-baked desert floor reaching well past the perimeter walls
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.sandAlbedo,
    roughnessMap: textures.sandRoughness,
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
    roughness: 0.88,
    metalness: 0.05,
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
  // Central crossroads highways
  addRoad(22, 240, 0, 0, 0, 0.03);
  addRoad(22, 240, 0, 0, Math.PI / 2, 0.034);
  // Outer ring service road connecting all 4 districts
  addRoad(13, 180, -86, 0, 0, 0.028);
  addRoad(13, 180, 86, 0, 0, 0.028);
  addRoad(13, 184, 0, -86, Math.PI / 2, 0.031);
  addRoad(13, 184, 0, 86, Math.PI / 2, 0.031);

  // Shared weathered materials
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteAlbedo,
    roughness: 0.88,
    metalness: 0.04,
  });
  const sandbagMat = new THREE.MeshStandardMaterial({
    map: textures.sandbagAlbedo,
    roughness: 0.95,
    metalness: 0.0,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b3e42,
    roughness: 0.48,
    metalness: 0.72,
  });
  const containerMats = [
    new THREE.MeshStandardMaterial({ map: textures.containerOlive, roughness: 0.62, metalness: 0.35 }),
    new THREE.MeshStandardMaterial({ map: textures.containerRust, roughness: 0.68, metalness: 0.32 }),
    new THREE.MeshStandardMaterial({ map: textures.containerSlate, roughness: 0.58, metalness: 0.4 }),
  ];

  // Helper to place solid cover box + register exact AABB collider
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

  // 3. Tactical Shipping Containers across 4 districts (Fuel Depot, Radar, Cargo Yard, Motor Pool)
  const containerSpecs: Array<[number, number, number, number, number, number, number?]> = [
    // Inner crossroads flanks
    [-26, -24, 14, 3.8, 4.2, 0],
    [-26, -24, 14, 3.8, 4.2, 1, 3.8],
    [26, 24, 14, 3.8, 4.2, 1],
    [26, 24, 14, 3.8, 4.2, 2, 3.8],
    [-26, 26, 4.2, 3.8, 14, 2],
    [26, -26, 4.2, 3.8, 14, 0],
    // Highway roadblock chicanes
    [0, -48, 13, 3.6, 4.0, 2],
    [0, 48, 13, 3.6, 4.0, 0],
    [-50, 0, 4.0, 3.6, 13, 1],
    [50, 0, 4.0, 3.6, 13, 2],
    // NW Cargo Yard
    [-58, -42, 16, 3.8, 4.2, 0],
    [-58, -58, 16, 3.8, 4.2, 2],
    [-44, -68, 4.2, 3.8, 14, 1],
    // SW Depot
    [-56, 44, 16, 3.8, 4.2, 1],
    [-44, 64, 4.2, 3.8, 15, 0],
    [-64, 62, 14, 3.8, 4.2, 2],
    // SE Cargo Alley
    [56, 44, 16, 3.8, 4.2, 0],
    [66, 62, 4.2, 3.8, 14, 1],
    // NE Radar Perimeter
    [56, -42, 16, 3.8, 4.2, 2],
    [44, -66, 4.2, 3.8, 14, 0],
  ];
  containerSpecs.forEach(([x, z, sx, sy, sz, matIdx, yBase], i) => {
    addBox(`cont_${i}`, x, z, sx, sy, sz, containerMats[matIdx], 'container', yBase || 0);
  });

  // 4. Concrete Jersey Blast Walls flanking highways & district entrances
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

  // 5. Sandbag Firing Pits along highway intersections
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

  // 6. Outpost Corrugated Hangars / Sheds in all 4 outer corners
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

  // 7. Hero Desert Communications Radar Tower overlooking NE Compound
  addBox('radar_base', 66, -58, 7.2, 2.4, 7.2, concreteMat, 'tower');
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 22, 8), steelMat);
  mast.position.set(66, 13, -58);
  mast.castShadow = true;
  group.add(mast);

  const radarDish = new THREE.Group();
  radarDish.position.set(66, 24.4, -58);
  const dishBar = new THREE.Mesh(
    new THREE.BoxGeometry(9.0, 1.6, 0.45),
    new THREE.MeshStandardMaterial({ color: 0xd8cbb2, roughness: 0.55, metalness: 0.45 }),
  );
  const dishBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xff5733 }),
  );
  dishBeacon.position.y = 1.25;
  radarDish.add(dishBar, dishBeacon);
  group.add(radarDish);

  // 8. Roadside Steel Utility Poles lining the North-South & East-West highways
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

  // Instanced rusted fuel drums clustered near depots and cover
  const drumMat = new THREE.MeshStandardMaterial({ color: 0x8f3a29, roughness: 0.62, metalness: 0.45 });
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

  // 9b. Instanced desert boulders & low arid scrub bushes (zero-lag depth & speed landmarks!)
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

  // 10. Distant Sun-Baked Sandstone Mesa Ridges encircling the larger horizon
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

  // 11. Warm Atmospheric Desert Sky Dome Shader with subtle sun disc glow
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x4b749e) },
    uHorizonColor: { value: new THREE.Color(0xe6ccb0) },
    uSunDir: { value: new THREE.Vector3(-0.62, 0.42, -0.66).normalize() },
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
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.55));
        float sunAmt = max(dot(vDir, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.85, 0.62) * pow(sunAmt, 14.0) * 0.35;
        col += vec3(1.0, 0.96, 0.86) * pow(sunAmt, 220.0) * 0.9;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 24, 16), skyMat);
  group.add(skyDome);

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  };

  return { group, obstacles, skyUniforms, radarDish, dispose };
}
