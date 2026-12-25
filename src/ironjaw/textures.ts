import * as THREE from 'three';

export interface DesertTextures {
  sandAlbedo: THREE.CanvasTexture;
  sandRoughness: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  asphaltAlbedo: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  containerOlive: THREE.CanvasTexture;
  containerRust: THREE.CanvasTexture;
  containerSlate: THREE.CanvasTexture;
  containerArctic: THREE.CanvasTexture;
  containerRescue: THREE.CanvasTexture;
  containerBump: THREE.CanvasTexture;
  sandbagAlbedo: THREE.CanvasTexture;
  snowAlbedo: THREE.CanvasTexture;
  snowRoughness: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  iceAlbedo: THREE.CanvasTexture;
  iceRoughness: THREE.CanvasTexture;
  rockSlateAlbedo: THREE.CanvasTexture;
  valleyGrassAlbedo: THREE.CanvasTexture;
  valleyGrassRoughness: THREE.CanvasTexture;
  valleyGrassBump: THREE.CanvasTexture;
  runwayAlbedo: THREE.CanvasTexture;
  helipadAlbedo: THREE.CanvasTexture;
  siloMetalAlbedo: THREE.CanvasTexture;
  armorBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dustPuff: THREE.CanvasTexture;
  snowPuff: THREE.CanvasTexture;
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

function createSandBump(aniso: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const wave = Math.sin(y * 0.19 + Math.sin(y * 0.04) * 1.4) * 0.5 + 0.5;
    const v = Math.round(92 + wave * 84);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }
  let seed = 2113;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    const v = rand() > 0.5 ? 210 : 52;
    ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  return configureRepeat(new THREE.CanvasTexture(c), 20, 20, aniso, false);
}

function createAsphaltBump(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 5151;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const v = Math.round(45 + rand() * 165);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  return configureRepeat(new THREE.CanvasTexture(c), 1, 8, aniso, false);
}

function createConcreteBump(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#383838';
  ctx.fillRect(126, 0, 4, 256);
  ctx.fillRect(0, 0, 2, 256);
  ctx.fillRect(254, 0, 2, 256);
  ctx.fillStyle = '#555555';
  [36, 92, 164, 220].forEach((hx) => {
    ctx.beginPath();
    ctx.arc(hx, 68, 3.6, 0, Math.PI * 2);
    ctx.arc(hx, 152, 3.6, 0, Math.PI * 2);
    ctx.fill();
  });
  let seed = 6767;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    const v = rand() > 0.5 ? 185 : 95;
    ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
    ctx.fillRect(rand() * 256, rand() * 256, 2.5, 2.5);
  }
  return configureRepeat(new THREE.CanvasTexture(c), 1, 1, aniso, false);
}

function createContainerBump(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 11) {
    ctx.fillStyle = '#323232';
    ctx.fillRect(x, 8, 5, 112);
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(x + 5, 8, 3, 112);
  }
  ctx.fillStyle = '#eeeeee';
  ctx.fillRect(0, 0, 256, 8);
  ctx.fillRect(0, 120, 256, 8);
  ctx.fillRect(0, 0, 8, 128);
  ctx.fillRect(248, 0, 8, 128);
  return configureRepeat(new THREE.CanvasTexture(c), 1, 1, aniso, false);
}

function createArmorBump(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle rolled steel armor plates + rivets along seams
  ctx.strokeStyle = '#3c3c3c';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();

  ctx.fillStyle = '#d8d8d8';
  for (let p = 18; p < 248; p += 28) {
    [16, 118, 138, 240].forEach((y) => {
      ctx.beginPath();
      ctx.arc(p, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  let seed = 9901;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    const v = rand() > 0.5 ? 168 : 96;
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.fillRect(rand() * 256, rand() * 256, 3, 2);
  }
  return configureRepeat(new THREE.CanvasTexture(c), 2, 2, aniso, false);
}

function createSnowTextures(aniso: number): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#dce6ef';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  const patches = [
    [120, 140, 170, 'rgba(182,202,222,0.22)'],
    [390, 110, 155, 'rgba(248,252,255,0.34)'],
    [300, 380, 190, 'rgba(170,192,216,0.22)'],
    [85, 400, 140, 'rgba(245,250,255,0.32)'],
  ] as const;
  patches.forEach(([px, py, pr, col]) => {
    const pg = ctx.createRadialGradient(px, py, 10, px, py, pr);
    pg.addColorStop(0, col);
    pg.addColorStop(1, 'rgba(220,230,239,0)');
    ctx.fillStyle = pg;
    ctx.fillRect(0, 0, size, size);
  });

  // Soft wind-carved snow sastrugi drifts
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.065 + Math.sin(y * 0.018) * 1.9) * 0.5 + 0.5;
    ctx.fillStyle =
      wave > 0.5
        ? `rgba(255,255,255,${0.08 + (wave - 0.5) * 0.22})`
        : `rgba(154,178,204,${0.08 + (0.5 - wave) * 0.2})`;
    ctx.fillRect(0, y, size, 2);
    rctx.fillStyle = wave > 0.5 ? 'rgba(220,220,220,0.28)' : 'rgba(130,130,130,0.26)';
    rctx.fillRect(0, y, size, 2);
  }
  for (let y = 0; y < 256; y++) {
    const wave = Math.sin(y * 0.13 + Math.sin(y * 0.036) * 1.9) * 0.5 + 0.5;
    const v = Math.round(98 + wave * 82);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(0, y, 256, 1);
  }

  let seed = 7731;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  // Subtle icy glint speckles
  for (let i = 0; i < 3800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(255,255,255,0.45)' : 'rgba(132,158,184,0.22)';
    ctx.fillRect(x, y, 2, 2);
  }

  return {
    albedo: configureRepeat(new THREE.CanvasTexture(c), 18, 18, aniso, true),
    roughness: configureRepeat(new THREE.CanvasTexture(rc), 18, 18, aniso, false),
    bump: configureRepeat(new THREE.CanvasTexture(bc), 18, 18, aniso, false),
  };
}

function createIceTextures(aniso: number): { albedo: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);

  const g = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size * 0.6);
  g.addColorStop(0, '#9ad0eb');
  g.addColorStop(0.55, '#6ba9cb');
  g.addColorStop(1, '#588faf');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#3c3c3c';
  rctx.fillRect(0, 0, size, size);

  let seed = 31337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Bright glacial pressure cracks
  ctx.strokeStyle = 'rgba(230,246,255,0.65)';
  rctx.strokeStyle = 'rgba(195,195,195,0.65)';
  for (let k = 0; k < 18; k++) {
    ctx.lineWidth = 1.2 + rand() * 2.2;
    rctx.lineWidth = 2.5;
    let x = rand() * size;
    let y = rand() * size;
    ctx.beginPath();
    rctx.beginPath();
    ctx.moveTo(x, y);
    rctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rand() - 0.5) * 90;
      y += (rand() - 0.5) * 90;
      ctx.lineTo(x, y);
      rctx.lineTo(x, y);
    }
    ctx.stroke();
    rctx.stroke();
  }

  return {
    albedo: configureRepeat(new THREE.CanvasTexture(c), 1, 1, aniso, true),
    roughness: configureRepeat(new THREE.CanvasTexture(rc), 1, 1, aniso, false),
  };
}

function createSlateRockTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#5c6b78';
  ctx.fillRect(0, 0, 256, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(232,242,250,0.42)');
  g.addColorStop(0.18, 'rgba(72,88,104,0.18)');
  g.addColorStop(0.84, 'rgba(42,54,66,0.28)');
  g.addColorStop(1, 'rgba(218,232,244,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(26,34,42,0.45)';
  ctx.fillRect(126, 0, 3, 256);
  let seed = 4040;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(210,224,236,0.18)' : 'rgba(36,44,52,0.24)';
    ctx.fillRect(rand() * 256, rand() * 256, 2.5, 2.5);
  }
  return configureRepeat(new THREE.CanvasTexture(c), 1, 1, aniso, true);
}

function createValleyGrassTextures(aniso: number): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#5c6b49';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dfdfdf';
  rctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Broad olive, meadow sage, and dry highland earth patches
  const patches = [
    [130, 120, 180, 'rgba(72,92,52,0.34)'],
    [390, 95, 165, 'rgba(128,118,78,0.28)'],
    [310, 360, 210, 'rgba(64,84,48,0.36)'],
    [95, 410, 155, 'rgba(142,126,86,0.24)'],
    [256, 230, 130, 'rgba(104,118,72,0.22)'],
  ] as const;
  patches.forEach(([px, py, pr, col]) => {
    const pg = ctx.createRadialGradient(px, py, 12, px, py, pr);
    pg.addColorStop(0, col);
    pg.addColorStop(1, 'rgba(92,107,73,0)');
    ctx.fillStyle = pg;
    ctx.fillRect(0, 0, size, size);
  });

  let seed = 55119;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 6200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1.2 + rand() * 3.0;
    const tone = rand();
    ctx.fillStyle =
      tone > 0.6
        ? 'rgba(138,146,96,0.28)'
        : tone > 0.25
          ? 'rgba(54,70,40,0.32)'
          : 'rgba(116,96,68,0.24)';
    ctx.fillRect(x, y, s, s * 1.4);
  }
  for (let i = 0; i < 3600; i++) {
    const v = rand() > 0.5 ? 185 : 78;
    bctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
    bctx.fillRect(rand() * 256, rand() * 256, 2.5, 2.5);
  }

  return {
    albedo: configureRepeat(new THREE.CanvasTexture(c), 44, 44, aniso, true),
    roughness: configureRepeat(new THREE.CanvasTexture(rc), 44, 44, aniso, false),
    bump: configureRepeat(new THREE.CanvasTexture(bc), 44, 44, aniso, false),
  };
}

function createRunwayTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 1024);
  ctx.fillStyle = '#36393d';
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle tire rubber touchdown streaks
  ctx.fillStyle = 'rgba(18,20,22,0.34)';
  ctx.fillRect(140, 120, 90, 780);
  ctx.fillRect(282, 120, 90, 780);

  // Edge solid white lines
  ctx.fillStyle = 'rgba(235,238,240,0.84)';
  ctx.fillRect(28, 0, 12, 1024);
  ctx.fillRect(472, 0, 12, 1024);

  // Centerline dashes
  for (let y = 130; y < 890; y += 92) {
    ctx.fillRect(249, y, 14, 52);
  }
  // Piano-key threshold bars at both ends
  for (let x = 64; x <= 416; x += 48) {
    ctx.fillRect(x, 26, 26, 82);
    ctx.fillRect(x, 916, 26, 82);
  }
  // Amber runway number markings
  ctx.fillStyle = 'rgba(245,158,11,0.9)';
  ctx.font = '800 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('09', 256, 175);
  ctx.save();
  ctx.translate(256, 850);
  ctx.rotate(Math.PI);
  ctx.fillText('27', 0, 0);
  ctx.restore();

  return configureRepeat(new THREE.CanvasTexture(c), 1, 1, aniso, true);
}

function createHelipadTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#555b61';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(256, 256, 206, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(240,242,244,0.88)';
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, 472, 472);

  // Bold white H
  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(156, 130, 48, 252);
  ctx.fillRect(308, 130, 48, 252);
  ctx.fillRect(156, 232, 200, 48);

  return configureRepeat(new THREE.CanvasTexture(c), 1, 1, aniso, true);
}

function createSiloMetalTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#c9d1d9';
  ctx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = 'rgba(42,50,58,0.22)';
    ctx.fillRect(0, y, 512, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(0, y + 2, 512, 2);
  }
  // Warning band near top & rust wash near bottom
  ctx.fillStyle = '#d96b27';
  ctx.fillRect(0, 38, 512, 18);
  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, 56, 512, 8);
  const g = ctx.createLinearGradient(0, 170, 0, 256);
  g.addColorStop(0, 'rgba(90,62,40,0)');
  g.addColorStop(1, 'rgba(82,62,44,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 170, 512, 86);
  return configureRepeat(new THREE.CanvasTexture(c), 2, 1, aniso, true);
}

export function createDesertTextures(aniso: number): DesertTextures {
  const sand = createSandTextures(aniso);
  const sandBump = createSandBump(aniso);
  const asphaltAlbedo = createAsphaltTexture(aniso);
  const asphaltBump = createAsphaltBump(aniso);
  const concreteAlbedo = createConcreteTexture(aniso);
  const concreteBump = createConcreteBump(aniso);
  const containerOlive = createContainerTexture('#545f46', '#323a29', '#5e3824', aniso);
  const containerRust = createContainerTexture('#824433', '#4c261b', '#382019', aniso);
  const containerSlate = createContainerTexture('#4b5b69', '#2b353e', '#5d3723', aniso);
  const containerArctic = createContainerTexture('#6f8da6', '#3c5366', '#d8e6f2', aniso);
  const containerRescue = createContainerTexture('#c7652c', '#7a3814', '#d8e6f2', aniso);
  const containerBump = createContainerBump(aniso);
  const sandbagAlbedo = createSandbagTexture(aniso);
  const snow = createSnowTextures(aniso);
  const ice = createIceTextures(aniso);
  const rockSlateAlbedo = createSlateRockTexture(aniso);
  const valleyGrass = createValleyGrassTextures(aniso);
  const runwayAlbedo = createRunwayTexture(aniso);
  const helipadAlbedo = createHelipadTexture(aniso);
  const siloMetalAlbedo = createSiloMetalTexture(aniso);
  const armorBump = createArmorBump(aniso);
  const contactShadow = createRadialTexture('rgba(16,12,8,0.68)', 'rgba(16,12,8,0.34)', 'rgba(16,12,8,0)', 128);
  const dustPuff = createRadialTexture('rgba(222,196,154,0.85)', 'rgba(196,166,124,0.42)', 'rgba(196,166,124,0)', 96);
  const snowPuff = createRadialTexture('rgba(255,255,255,0.95)', 'rgba(220,238,255,0.55)', 'rgba(220,238,255,0)', 64);

  const dispose = () => {
    sand.albedo.dispose();
    sand.roughness.dispose();
    sandBump.dispose();
    asphaltAlbedo.dispose();
    asphaltBump.dispose();
    concreteAlbedo.dispose();
    concreteBump.dispose();
    containerOlive.dispose();
    containerRust.dispose();
    containerSlate.dispose();
    containerArctic.dispose();
    containerRescue.dispose();
    containerBump.dispose();
    sandbagAlbedo.dispose();
    snow.albedo.dispose();
    snow.roughness.dispose();
    snow.bump.dispose();
    ice.albedo.dispose();
    ice.roughness.dispose();
    rockSlateAlbedo.dispose();
    valleyGrass.albedo.dispose();
    valleyGrass.roughness.dispose();
    valleyGrass.bump.dispose();
    runwayAlbedo.dispose();
    helipadAlbedo.dispose();
    siloMetalAlbedo.dispose();
    armorBump.dispose();
    contactShadow.dispose();
    dustPuff.dispose();
    snowPuff.dispose();
  };

  return {
    sandAlbedo: sand.albedo,
    sandRoughness: sand.roughness,
    sandBump,
    asphaltAlbedo,
    asphaltBump,
    concreteAlbedo,
    concreteBump,
    containerOlive,
    containerRust,
    containerSlate,
    containerArctic,
    containerRescue,
    containerBump,
    sandbagAlbedo,
    snowAlbedo: snow.albedo,
    snowRoughness: snow.roughness,
    snowBump: snow.bump,
    iceAlbedo: ice.albedo,
    iceRoughness: ice.roughness,
    rockSlateAlbedo,
    valleyGrassAlbedo: valleyGrass.albedo,
    valleyGrassRoughness: valleyGrass.roughness,
    valleyGrassBump: valleyGrass.bump,
    runwayAlbedo,
    helipadAlbedo,
    siloMetalAlbedo,
    armorBump,
    contactShadow,
    dustPuff,
    snowPuff,
    dispose,
  };
}
