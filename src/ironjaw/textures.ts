import * as THREE from 'three';

export interface DesertTextures {
  sandAlbedo: THREE.CanvasTexture;
  sandRoughness: THREE.CanvasTexture;
  asphaltAlbedo: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  containerOlive: THREE.CanvasTexture;
  containerRust: THREE.CanvasTexture;
  containerSlate: THREE.CanvasTexture;
  sandbagAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dustPuff: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureRepeat(tex: THREE.CanvasTexture, rx: number, ry: number, aniso: number, srgb = true): THREE.CanvasTexture {
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = aniso;
  return tex;
}

function createSandTextures(aniso: number): { albedo: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);

  ctx.fillStyle = '#c8a97b';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d8d8d8';
  rctx.fillRect(0, 0, size, size);

  // Subtle broad ochre/terracotta tone patches for natural terrain variety
  const patches = [
    [120, 140, 160, 'rgba(176,136,92,0.18)'],
    [390, 90, 140, 'rgba(224,198,154,0.18)'],
    [320, 360, 190, 'rgba(164,126,84,0.2)'],
    [90, 410, 130, 'rgba(218,190,146,0.16)'],
  ] as const;
  patches.forEach(([px, py, pr, col]) => {
    const pg = ctx.createRadialGradient(px, py, 10, px, py, pr);
    pg.addColorStop(0, col);
    pg.addColorStop(1, 'rgba(200,169,123,0)');
    ctx.fillStyle = pg;
    ctx.fillRect(0, 0, size, size);
  });

  // Crisp wind-swept sand dune ripples
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.095 + Math.sin(y * 0.02) * 1.4) * 0.5 + 0.5;
    ctx.fillStyle =
      wave > 0.52
        ? `rgba(232,210,170,${0.06 + (wave - 0.5) * 0.22})`
        : `rgba(134,102,64,${0.06 + (0.52 - wave) * 0.22})`;
    ctx.fillRect(0, y, size, 2);
    rctx.fillStyle = wave > 0.5 ? 'rgba(244,244,244,0.26)' : 'rgba(182,182,182,0.26)';
    rctx.fillRect(0, y, size, 2);
  }

  // Fine mineral grit & small desert gravel stones
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 5200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 2.2;
    ctx.fillStyle = rand() > 0.46 ? 'rgba(240,222,188,0.28)' : 'rgba(116,88,54,0.28)';
    ctx.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.4 + rand() * 3.8;
    ctx.beginPath();
    ctx.arc(x + 1, y + 1, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(58,42,26,0.22)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = rand() > 0.5 ? '#8b7456' : '#a88f6f';
    ctx.fill();
  }

  return {
    albedo: configureRepeat(new THREE.CanvasTexture(c), 20, 20, aniso, true),
    roughness: configureRepeat(new THREE.CanvasTexture(rc), 20, 20, aniso, false),
  };
}

function createAsphaltTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#474542';
  ctx.fillRect(0, 0, 512, 512);

  // Dusty tire wear & oil stains
  ctx.fillStyle = 'rgba(196,170,126,0.16)';
  ctx.fillRect(0, 0, 68, 512);
  ctx.fillRect(444, 0, 68, 512);
  ctx.fillStyle = 'rgba(30,28,26,0.22)';
  ctx.fillRect(145, 0, 64, 512);
  ctx.fillRect(303, 0, 64, 512);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(95,92,86,0.35)' : 'rgba(32,30,28,0.35)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Faded ochre convoy center dashes & side edge lines
  ctx.fillStyle = 'rgba(222,190,118,0.72)';
  for (let y = 20; y < 512; y += 116) {
    ctx.fillRect(249, y, 14, 62);
  }
  ctx.fillStyle = 'rgba(226,220,206,0.48)';
  ctx.fillRect(58, 0, 8, 512);
  ctx.fillRect(446, 0, 8, 512);

  // Subtle asphalt cracks
  ctx.strokeStyle = 'rgba(22,20,18,0.65)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) {
    ctx.beginPath();
    let cx = 70 + rand() * 370;
    let cy = rand() * 512;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 44;
      cy += rand() * 32;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  return configureRepeat(new THREE.CanvasTexture(c), 1, 8, aniso, true);
}

function createConcreteTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9b9387';
  ctx.fillRect(0, 0, 256, 256);

  // Baked ambient occlusion top-lit / bottom sand-dust bounce
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,244,224,0.16)');
  g.addColorStop(0.22, 'rgba(62,58,52,0.14)');
  g.addColorStop(0.75, 'rgba(54,48,42,0.2)');
  g.addColorStop(1, 'rgba(182,152,108,0.48)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Vertical precast panel seam lines & tie-rod holes
  ctx.fillStyle = 'rgba(34,30,26,0.42)';
  ctx.fillRect(126, 0, 3, 256);
  ctx.fillRect(0, 0, 2, 256);
  ctx.fillRect(254, 0, 2, 256);
  [36, 92, 164, 220].forEach((hx) => {
    ctx.beginPath();
    ctx.arc(hx, 68, 3.2, 0, Math.PI * 2);
    ctx.arc(hx, 152, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  let seed = 8080;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(228,220,208,0.2)' : 'rgba(48,44,40,0.22)';
    ctx.fillRect(rand() * 256, rand() * 256, 2.5, 2.5);
  }
  // Crisp amber/black caution stripes near base
  ctx.fillStyle = 'rgba(26,24,22,0.55)';
  ctx.fillRect(0, 220, 256, 26);
  for (let x = -32; x < 280; x += 44) {
    ctx.fillStyle = 'rgba(240,168,36,0.82)';
    ctx.beginPath();
    ctx.moveTo(x, 220);
    ctx.lineTo(x + 20, 220);
    ctx.lineTo(x + 32, 246);
    ctx.lineTo(x + 12, 246);
    ctx.closePath();
    ctx.fill();
  }

  return configureRepeat(new THREE.CanvasTexture(c), 1, 1, aniso, true);
}

function createContainerTexture(baseHex: string, darkHex: string, rustHex: string, aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 256);

  // Corrugated steel vertical ribs with sharper directional lighting contrast
  for (let x = 0; x < 512; x += 22) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x, 14, 9, 228);
    ctx.fillStyle = 'rgba(255,245,220,0.17)';
    ctx.fillRect(x + 10, 14, 5, 228);
  }

  // Top & bottom welded structural frame beams + corner castings
  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 240, 512, 16);
  ctx.fillRect(0, 0, 16, 256);
  ctx.fillRect(496, 0, 16, 256);

  // Subtle baked sand-dust & rust weathering along lower skirt
  const rg = ctx.createLinearGradient(0, 168, 0, 256);
  rg.addColorStop(0, 'rgba(0,0,0,0)');
  rg.addColorStop(1, rustHex);
  ctx.globalAlpha = 0.52;
  ctx.fillStyle = rg;
  ctx.fillRect(0, 168, 512, 88);
  ctx.globalAlpha = 1;

  // Stenciled cargo ID mark & hazard patch
  ctx.fillStyle = 'rgba(244,236,216,0.68)';
  ctx.font = '700 24px monospace';
  ctx.fillText('IJ-04 · US', 28, 52);
  ctx.fillStyle = 'rgba(245,158,11,0.72)';
  ctx.fillRect(452, 30, 28, 12);

  return configureRepeat(new THREE.CanvasTexture(c), 1, 1, aniso, true);
}

function createSandbagTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#9c8663';
  ctx.fillRect(0, 0, 256, 128);
  for (let row = 0; row < 4; row++) {
    const y = row * 32;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let x = -32; x < 288; x += 64) {
      ctx.beginPath();
      ctx.roundRect(x + offset + 2, y + 3, 60, 26, 10);
      ctx.fillStyle = row % 2 === 0 ? '#a8916b' : '#947e5c';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(54,44,30,0.5)';
      ctx.stroke();
    }
  }
  return configureRepeat(new THREE.CanvasTexture(c), 1.5, 1, aniso, true);
}

function createRadialTexture(inner: string, mid: string, outer: string, size = 128): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDesertTextures(aniso: number): DesertTextures {
  const sand = createSandTextures(aniso);
  const asphaltAlbedo = createAsphaltTexture(aniso);
  const concreteAlbedo = createConcreteTexture(aniso);
  const containerOlive = createContainerTexture('#545f46', '#323a29', '#5e3824', aniso);
  const containerRust = createContainerTexture('#824433', '#4c261b', '#382019', aniso);
  const containerSlate = createContainerTexture('#4b5b69', '#2b353e', '#5d3723', aniso);
  const sandbagAlbedo = createSandbagTexture(aniso);
  const contactShadow = createRadialTexture('rgba(16,12,8,0.68)', 'rgba(16,12,8,0.34)', 'rgba(16,12,8,0)', 128);
  const dustPuff = createRadialTexture('rgba(222,196,154,0.85)', 'rgba(196,166,124,0.42)', 'rgba(196,166,124,0)', 96);

  const dispose = () => {
    sand.albedo.dispose();
    sand.roughness.dispose();
    asphaltAlbedo.dispose();
    concreteAlbedo.dispose();
    containerOlive.dispose();
    containerRust.dispose();
    containerSlate.dispose();
    sandbagAlbedo.dispose();
    contactShadow.dispose();
    dustPuff.dispose();
  };

  return {
    sandAlbedo: sand.albedo,
    sandRoughness: sand.roughness,
    asphaltAlbedo,
    concreteAlbedo,
    containerOlive,
    containerRust,
    containerSlate,
    sandbagAlbedo,
    contactShadow,
    dustPuff,
    dispose,
  };
}
