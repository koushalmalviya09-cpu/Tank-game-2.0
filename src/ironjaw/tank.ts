import * as THREE from 'three';

export interface TankRig {
  root: THREE.Group;
  hull: THREE.Group;
  turret: THREE.Group;
  gunPivot: THREE.Group;
  barrelGroup: THREE.Group;
  muzzleFlash: THREE.Mesh;
  muzzleAnchor: THREE.Object3D;
  roadWheels: THREE.Mesh[];
  labelSprite: THREE.Sprite;
  updateEnemyHud: (name: string, hp: number, maxHp: number, isBot: boolean, show: boolean, hullColor?: string) => void;
  setSelfHighlight: (isSelf: boolean) => void;
  setShieldActive: (active: boolean) => void;
  setPalette: (hullHex: string, camoHex: string, turretHex: string) => void;
  dispose: () => void;
}

function drawEnemyTag(
  canvas: HTMLCanvasElement,
  name: string,
  hp: number,
  maxHp: number,
  isBot: boolean,
  hullColor: string,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const label = isBot ? `${name} · AI` : name;
  ctx.font = '700 28px "Barlow Condensed", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Text outline for bright desert sky legibility
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(12, 12, 10, 0.92)';
  ctx.strokeText(label, w * 0.5, 26);
  ctx.fillStyle = isBot ? '#e5dfd3' : '#fff5e6';
  ctx.fillText(label, w * 0.5, 26);

  // Crisp enemy HP bar with paint color swatch pip on the left
  const barW = 196;
  const barH = 14;
  const bx = (w - barW) * 0.5 + 8;
  const by = 48;
  ctx.fillStyle = 'rgba(16, 16, 16, 0.92)';
  ctx.fillRect(bx - 22, by - 2, barW + 24, barH + 4);
  ctx.fillStyle = hullColor || '#dc2626';
  ctx.fillRect(bx - 20, by, 14, barH);
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  ctx.fillStyle = ratio > 0.55 ? '#ef4444' : ratio > 0.25 ? '#f59e0b' : '#b91c1c';
  ctx.fillRect(bx, by, barW * ratio, barH);
}

export function createTankRig(
  hullHex: string,
  camoHex: string,
  turretHex: string,
  shadowTex: THREE.CanvasTexture,
  castShadow = true,
  armorBump?: THREE.CanvasTexture,
): TankRig {
  const root = new THREE.Group();
  const hull = new THREE.Group();
  root.add(hull);

  // Realistic matte-steel military armor materials with rolled-steel bump relief
  const hullMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hullHex),
    bumpMap: armorBump,
    bumpScale: 0.032,
    roughness: 0.62,
    metalness: 0.34,
  });
  const camoMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(camoHex),
    bumpMap: armorBump,
    bumpScale: 0.028,
    roughness: 0.68,
    metalness: 0.28,
  });
  const turretMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(turretHex),
    bumpMap: armorBump,
    bumpScale: 0.034,
    roughness: 0.58,
    metalness: 0.38,
  });
  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x222220,
    roughness: 0.88,
    metalness: 0.3,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x565a5e,
    roughness: 0.42,
    metalness: 0.78,
  });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xe6482e });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff1c9 });

  // 1. Sloped main battle tank hull pointing +Z
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.35, -2.55);
  hullShape.lineTo(1.35, -2.55);
  hullShape.lineTo(1.5, 1.85);
  hullShape.lineTo(1.0, 2.75);
  hullShape.lineTo(-1.0, 2.75);
  hullShape.lineTo(-1.5, 1.85);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.82,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 1.18, 0);
  const hullMesh = new THREE.Mesh(hullGeo, hullMat);
  hullMesh.castShadow = castShadow;
  hullMesh.receiveShadow = true;
  hull.add(hullMesh);

  // Rear engine deck & exhaust grill louver (rich silhouette from behind in chase cam!)
  const deckGeo = new THREE.BoxGeometry(2.35, 0.24, 1.45);
  const deck = new THREE.Mesh(deckGeo, camoMat);
  deck.position.set(0, 1.38, -1.65);
  deck.castShadow = castShadow;
  hull.add(deck);

  const louverGeo = new THREE.BoxGeometry(1.75, 0.1, 0.72);
  const louver = new THREE.Mesh(louverGeo, trackMat);
  louver.position.set(0, 1.48, -1.78);
  hull.add(louver);

  // Twin rear armored exhaust pipes + spare diesel fuel drums (sharp chase-cam silhouette!)
  const exhaustGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.62, 8);
  exhaustGeo.rotateX(Math.PI / 2);
  [-0.9, 0.9].forEach((ex) => {
    const pipe = new THREE.Mesh(exhaustGeo, steelMat);
    pipe.position.set(ex, 1.24, -2.54);
    hull.add(pipe);
  });
  const spareDrumGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.78, 10);
  spareDrumGeo.rotateZ(Math.PI / 2);
  [-0.64, 0.64].forEach((dx) => {
    const drum = new THREE.Mesh(spareDrumGeo, camoMat);
    drum.position.set(dx, 1.38, -2.72);
    drum.castShadow = castShadow;
    hull.add(drum);
  });

  // Rear brake lights + front headlamps
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), tailMat);
  tailL.position.set(-1.12, 1.05, -2.62);
  const tailR = tailL.clone();
  tailR.position.x = 1.12;
  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), headMat);
  headL.position.set(-1.0, 1.0, 2.66);
  const headR = headL.clone();
  headR.position.x = 1.0;
  hull.add(tailL, tailR, headL, headR);

  // 2. Dual Armored Side Skirts + Heavy Caterpillar Tracks + 12 Spinning Road Wheels
  const roadWheels: THREE.Mesh[] = [];
  const skirtGeo = new THREE.BoxGeometry(0.26, 0.62, 4.95);
  const trackHousingGeo = new THREE.BoxGeometry(0.68, 0.74, 5.15);
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.72, 12);
  wheelGeo.rotateZ(Math.PI / 2);

  [-1.58, 1.58].forEach((sx) => {
    const housing = new THREE.Mesh(trackHousingGeo, trackMat);
    housing.position.set(sx, 0.56, -0.05);
    housing.castShadow = castShadow;
    housing.receiveShadow = true;
    hull.add(housing);

    const skirt = new THREE.Mesh(skirtGeo, camoMat);
    skirt.position.set(sx + Math.sign(sx) * 0.24, 0.92, -0.05);
    skirt.castShadow = castShadow;
    hull.add(skirt);

    for (let w = 0; w < 6; w++) {
      const wz = -2.0 + w * 0.78;
      const wheel = new THREE.Mesh(wheelGeo, steelMat);
      wheel.position.set(sx, 0.38, wz);
      hull.add(wheel);
      roadWheels.push(wheel);
    }
  });

  // 3. Independent Rotating Chamfered Main Battle Turret
  const turret = new THREE.Group();
  turret.position.set(0, 1.38, 0.08);
  root.add(turret);

  const tShape = new THREE.Shape();
  tShape.moveTo(-1.1, -1.65);
  tShape.lineTo(1.1, -1.65);
  tShape.lineTo(1.38, -0.2);
  tShape.lineTo(0.86, 1.45);
  tShape.lineTo(-0.86, 1.45);
  tShape.lineTo(-1.38, -0.2);
  tShape.closePath();

  const tGeo = new THREE.ExtrudeGeometry(tShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 2,
  });
  tGeo.rotateX(Math.PI / 2);
  tGeo.translate(0, 0.82, 0);
  const tMesh = new THREE.Mesh(tGeo, turretMat);
  tMesh.castShadow = castShadow;
  tMesh.receiveShadow = true;
  turret.add(tMesh);

  // Turret-cheek ERA reactive armor bricks
  const eraGeo = new THREE.BoxGeometry(0.46, 0.34, 0.62);
  [-1.08, 1.08].forEach((ex) => {
    const sign = Math.sign(ex);
    const brick1 = new THREE.Mesh(eraGeo, camoMat);
    brick1.position.set(ex, 0.54, 0.78);
    brick1.rotation.y = sign * -0.32;
    brick1.castShadow = castShadow;
    const brick2 = new THREE.Mesh(eraGeo, camoMat);
    brick2.position.set(ex * 1.18, 0.52, -0.05);
    brick2.rotation.y = sign * 0.12;
    brick2.castShadow = castShadow;
    turret.add(brick1, brick2);
  });

  // Rear turret stowage bustle rack
  const bustle = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.65), steelMat);
  bustle.position.set(0, 0.56, -1.92);
  bustle.castShadow = castShadow;
  turret.add(bustle);

  // Commander cupola & hatch + radio whip antenna
  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.24, 12), camoMat);
  cupola.position.set(-0.55, 1.0, -0.35);
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.12, 10), steelMat);
  hatch.position.set(0.55, 0.96, -0.32);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 1.12, 6), trackMat);
  antenna.position.set(-1.12, 1.38, -1.38);
  antenna.rotation.x = -0.14;
  turret.add(cupola, hatch, antenna);

  // 4. Elevating & Recoiling 120mm Cannon Barrel
  const gunPivot = new THREE.Group();
  gunPivot.position.set(0, 0.52, 1.38);
  turret.add(gunPivot);

  const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.52), camoMat);
  mantlet.castShadow = castShadow;
  gunPivot.add(mantlet);

  const barrelGroup = new THREE.Group();
  gunPivot.add(barrelGroup);

  const barrelGeo = new THREE.CylinderGeometry(0.125, 0.16, 3.65, 12);
  barrelGeo.rotateX(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, turretMat);
  barrel.position.set(0, 0, 1.85);
  barrel.castShadow = castShadow;

  // Bore evacuator collar mid-barrel (authentic Abrams/Leopard silhouette)
  const evacGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.85, 12);
  evacGeo.rotateX(Math.PI / 2);
  const evac = new THREE.Mesh(evacGeo, camoMat);
  evac.position.set(0, 0, 1.65);

  const muzzleTip = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.15, 0.32, 12).rotateX(Math.PI / 2), steelMat);
  muzzleTip.position.set(0, 0, 3.65);
  barrelGroup.add(barrel, evac, muzzleTip);

  // Muzzle blast flash cone
  const flashGeo = new THREE.ConeGeometry(0.65, 2.2, 8);
  flashGeo.rotateX(Math.PI / 2);
  flashGeo.translate(0, 0, 1.1);
  const muzzleFlash = new THREE.Mesh(
    flashGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffd26e,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  );
  muzzleFlash.position.set(0, 0, 3.78);
  muzzleFlash.visible = false;
  barrelGroup.add(muzzleFlash);

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0, 3.9);
  barrelGroup.add(muzzleAnchor);

  // 5. Soft Grounded Contact Shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 7.2),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  root.add(shadowPlane);

  // Subtle player-only hull heading chevron so hull orientation vs turret aim is crystal clear
  const selfGroup = new THREE.Group();
  const selfRing = new THREE.Mesh(
    new THREE.RingGeometry(2.65, 2.9, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  selfRing.rotation.x = -Math.PI / 2;
  selfRing.position.y = 0.06;
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.72);
  arrowShape.lineTo(0.42, 0);
  arrowShape.lineTo(-0.42, 0);
  arrowShape.closePath();
  const arrowGeo = new THREE.ShapeGeometry(arrowShape);
  arrowGeo.rotateX(Math.PI / 2);
  const selfArrow = new THREE.Mesh(
    arrowGeo,
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  selfArrow.position.set(0, 0.08, 3.02);
  selfGroup.add(selfRing, selfArrow);
  selfGroup.visible = false;
  hull.add(selfGroup);

  // 6. Enemy-Only Crisp Floating Name + Health Bar Sprite
  const tagCanvas = document.createElement('canvas');
  tagCanvas.width = 320;
  tagCanvas.height = 76;
  const tagTex = new THREE.CanvasTexture(tagCanvas);
  tagTex.colorSpace = THREE.SRGBColorSpace;
  tagTex.minFilter = THREE.LinearFilter;
  const tagMat = new THREE.SpriteMaterial({
    map: tagTex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const labelSprite = new THREE.Sprite(tagMat);
  labelSprite.scale.set(5.2, 1.24, 1);
  labelSprite.position.set(0, 3.75, 0);
  labelSprite.renderOrder = 12;
  labelSprite.visible = false;
  root.add(labelSprite);

  // Spawn protection translucent ring
  const shieldRing = new THREE.Mesh(
    new THREE.RingGeometry(2.95, 3.25, 32),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  shieldRing.rotation.x = -Math.PI / 2;
  shieldRing.position.y = 0.14;
  shieldRing.visible = false;
  root.add(shieldRing);

  let lastTagKey = '';
  const updateEnemyHud = (
    name: string,
    hp: number,
    maxHp: number,
    isBot: boolean,
    show: boolean,
    hullColor = '#dc2626',
  ) => {
    labelSprite.visible = show;
    if (!show) return;
    const key = `${name}|${Math.ceil(hp)}|${maxHp}|${isBot}|${hullColor}`;
    if (key === lastTagKey) return;
    lastTagKey = key;
    drawEnemyTag(tagCanvas, name, hp, maxHp, isBot, hullColor);
    tagTex.needsUpdate = true;
  };

  const setSelfHighlight = (isSelf: boolean) => {
    selfGroup.visible = isSelf;
  };

  const setShieldActive = (active: boolean) => {
    shieldRing.visible = active;
    if (active) {
      const pulse = 0.42 + Math.sin(performance.now() * 0.012) * 0.28;
      (shieldRing.material as THREE.MeshBasicMaterial).opacity = pulse;
    }
  };

  const setPalette = (hHex: string, cHex: string, tHex: string) => {
    hullMat.color.set(hHex);
    camoMat.color.set(cHex);
    turretMat.color.set(tHex);
  };

  const dispose = () => {
    tagTex.dispose();
    tagMat.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  };

  return {
    root,
    hull,
    turret,
    gunPivot,
    barrelGroup,
    muzzleFlash,
    muzzleAnchor,
    roadWheels,
    labelSprite,
    updateEnemyHud,
    setSelfHighlight,
    setShieldActive,
    setPalette,
    dispose,
  };
}
