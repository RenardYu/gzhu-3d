import * as THREE from 'three';

export interface PbrMaterialLibrary {
  terrainLawn: THREE.MeshStandardMaterial;
  granitePlaza: THREE.MeshStandardMaterial;
  plazaInlayGranite: THREE.MeshStandardMaterial;
  warmSandstonePlaza: THREE.MeshStandardMaterial;
  courtyardPaver: THREE.MeshStandardMaterial;
  sidewalkTile: THREE.MeshStandardMaterial;
  brickWalkway: THREE.MeshStandardMaterial;
  greenwayRedAsphalt: THREE.MeshStandardMaterial;
  curbGranite: THREE.MeshStandardMaterial;
  asphaltArterial: THREE.MeshStandardMaterial;
  asphaltCampus: THREE.MeshStandardMaterial;
  asphaltPlain: THREE.MeshStandardMaterial;
  concreteRoad: THREE.MeshStandardMaterial;
  parkingLotAsphalt: THREE.MeshStandardMaterial;
  crosswalkMarking: THREE.MeshStandardMaterial;
  fireLaneMarking: THREE.MeshStandardMaterial;
  pearlRiverWater: THREE.MeshPhysicalMaterial;
  lakeWater: THREE.MeshPhysicalMaterial;
  streamWater: THREE.MeshPhysicalMaterial;
  lakeShallowBed: THREE.MeshStandardMaterial;

  graniteLight: THREE.MeshStandardMaterial;
  graniteWarm: THREE.MeshStandardMaterial;
  terracottaCladding: THREE.MeshStandardMaterial;
  crimsonCorridor: THREE.MeshStandardMaterial;
  rawConcrete: THREE.MeshStandardMaterial;
  roofWaterproofConcrete: THREE.MeshStandardMaterial;
  titaniumSilverRoof: THREE.MeshStandardMaterial;
  structuralSteelDark: THREE.MeshStandardMaterial;
  roofGardenLawn: THREE.MeshStandardMaterial;
  hedgeFoliage: THREE.MeshStandardMaterial;
  bougainvilleaFlower: THREE.MeshStandardMaterial;
  treeShadowAo: THREE.MeshBasicMaterial;

  facadeHumanities: THREE.MeshStandardMaterial;
  facadeScience: THREE.MeshStandardMaterial;
  facadeModern2024: THREE.MeshStandardMaterial;
  facadeDormWarm: THREE.MeshStandardMaterial;
  facadeDormCool: THREE.MeshStandardMaterial;
  facadeDormPlum: THREE.MeshStandardMaterial;
  facadeAdmin: THREE.MeshStandardMaterial;

  readingRoomGlass: THREE.MeshStandardMaterial;
  curtainGlassCoated: THREE.MeshPhysicalMaterial;
  balconyGlass: THREE.MeshPhysicalMaterial;
  lobbyWarmGlass: THREE.MeshStandardMaterial;
  shopfrontLit: THREE.MeshStandardMaterial;

  trackSyntheticRed: THREE.MeshStandardMaterial;
  footballTurf: THREE.MeshStandardMaterial;
  basketballCourt: THREE.MeshStandardMaterial;
  swimmingPoolWater: THREE.MeshPhysicalMaterial;
  teakTimber: THREE.MeshStandardMaterial;
  streetLampEmissive: THREE.MeshStandardMaterial;

  setWetness(wetFactor: number): void;
  setNightIllumination(nightFactor: number): void;
}

const signCache = new Map<string, THREE.MeshStandardMaterial>();
const roadSignCache = new Map<string, THREE.MeshStandardMaterial>();
const shopSignCache = new Map<string, THREE.MeshStandardMaterial>();

function createStonePbrMaps(
  baseHex: string,
  groutHex: string,
  gridX: number,
  gridY: number,
  repeatX: number,
  accentHex?: string,
  repeatY = repeatX,
  staggeredBond = false
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cColor = document.createElement('canvas');
  const cNorm = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cColor.width = cNorm.width = cRough.width = size;
  cColor.height = cNorm.height = cRough.height = size;

  const ctx = cColor.getContext('2d')!;
  const nCtx = cNorm.getContext('2d')!;
  const rCtx = cRough.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c4c4c4';
  rCtx.fillRect(0, 0, size, size);

  const stepX = size / gridX;
  const stepY = size / gridY;
  for (let gy = 0; gy < gridY; gy++) {
    const xOff = staggeredBond ? (gy % 2) * (stepX * 0.5) : 0;
    for (let gx = -1; gx <= gridX; gx++) {
      const px = gx * stepX + xOff;
      const py = gy * stepY;
      if (accentHex && (gx + gy * 2 + 12) % 4 === 0) {
        ctx.fillStyle = accentHex;
        ctx.fillRect(px, py, stepX, stepY);
      }
      const shade = (((gx + 7) * 37 + gy * 53) % 19) - 9;
      ctx.fillStyle =
        shade >= 0
          ? `rgba(255,250,244,${shade * 0.0065})`
          : `rgba(18,22,26,${-shade * 0.0085})`;
      ctx.fillRect(px, py, stepX, stepY);

      const rVal = 178 + (((gx + 3) * 19 + gy * 29) % 42);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(px + 1, py + 1, stepX - 2, stepY - 2);
    }
  }

  for (let i = 0; i < 9500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = Math.random() * 0.075;
    ctx.fillStyle = Math.random() > 0.48 ? `rgba(255,252,246,${a})` : `rgba(22,25,30,${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = groutHex;
  ctx.lineWidth = 1.8;
  nCtx.strokeStyle = 'rgb(96,96,236)';
  nCtx.lineWidth = 2.2;
  rCtx.strokeStyle = '#f0f0f0';
  rCtx.lineWidth = 2.0;

  for (let j = 0; j <= gridY; j++) {
    const py = j * stepY;
    for (const target of [ctx, nCtx, rCtx]) {
      target.beginPath();
      target.moveTo(0, py);
      target.lineTo(size, py);
      target.stroke();
    }
    if (j < gridY) {
      const xOff = staggeredBond ? (j % 2) * (stepX * 0.5) : 0;
      for (let i = 0; i <= gridX; i++) {
        const px = (i * stepX + xOff) % size;
        for (const target of [ctx, nCtx, rCtx]) {
          target.beginPath();
          target.moveTo(px, py);
          target.lineTo(px, py + stepY);
          target.stroke();
        }
      }
    }
  }

  const wrap = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  return {
    map: wrap(cColor, true),
    normalMap: wrap(cNorm, false),
    roughnessMap: wrap(cRough, false)
  };
}

function createCeremonialPlazaInlayMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  const n = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = n.width = r.width = size;
  c.height = n.height = r.height = size;
  const ctx = c.getContext('2d')!;
  const nCtx = n.getContext('2d')!;
  const rCtx = r.getContext('2d')!;

  ctx.fillStyle = '#c4bcb0';
  ctx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c2c2c2';
  rCtx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#8b8882';
  ctx.fillRect(0, 0, size, 32);
  ctx.fillRect(0, size - 32, size, 32);
  ctx.fillRect(0, 0, 32, size);
  ctx.fillRect(size - 32, 0, 32, size);

  ctx.strokeStyle = '#a89074';
  ctx.lineWidth = 8;
  ctx.strokeRect(48, 48, size - 96, size - 96);

  const cell = size / 8;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const sh = ((x * 29 + y * 43) % 15) - 7;
      ctx.fillStyle = sh >= 0 ? `rgba(255,250,242,${sh * 0.0055})` : `rgba(20,24,28,${-sh * 0.0065})`;
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  ctx.strokeStyle = 'rgba(62,58,52,0.34)';
  ctx.lineWidth = 1.6;
  nCtx.strokeStyle = 'rgb(100,100,238)';
  nCtx.lineWidth = 2.0;
  for (let i = 0; i <= 8; i++) {
    const p = i * cell;
    for (const t of [ctx, nCtx]) {
      t.beginPath();
      t.moveTo(p, 0);
      t.lineTo(p, size);
      t.moveTo(0, p);
      t.lineTo(size, p);
      t.stroke();
    }
  }
  for (let i = 0; i < 8000; i++) {
    const a = Math.random() * 0.06;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(24,26,30,${a})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.25, 1.25);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    map: wrap(c, true),
    normalMap: wrap(n, false),
    roughnessMap: wrap(r, false)
  };
}

function createWarmSandstonePlazaMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  const n = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = n.width = r.width = size;
  c.height = n.height = r.height = size;
  const ctx = c.getContext('2d')!;
  const nCtx = n.getContext('2d')!;
  const rCtx = r.getContext('2d')!;

  ctx.fillStyle = '#cfc2ad';
  ctx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#b49f83';
  ctx.fillRect(0, 0, size, 26);
  ctx.fillRect(0, size - 26, size, 26);
  ctx.fillRect(0, 0, 26, size);
  ctx.fillRect(size - 26, 0, 26, size);

  ctx.fillStyle = '#9d5948';
  for (const [cx, cy] of [
    [0, 0],
    [size - 36, 0],
    [0, size - 36],
    [size - 36, size - 36]
  ]) {
    ctx.fillRect(cx, cy, 36, 36);
  }

  const cell = size / 8;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const sh = ((x * 31 + y * 19) % 15) - 7;
      ctx.fillStyle = sh >= 0 ? `rgba(255,248,236,${sh * 0.007})` : `rgba(32,24,18,${-sh * 0.007})`;
      ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
    }
  }

  ctx.strokeStyle = 'rgba(72,60,48,0.32)';
  ctx.lineWidth = 1.6;
  nCtx.strokeStyle = 'rgb(102,102,238)';
  nCtx.lineWidth = 2.0;
  for (let i = 0; i <= 8; i++) {
    const p = i * cell;
    for (const t of [ctx, nCtx]) {
      t.beginPath();
      t.moveTo(p, 0);
      t.lineTo(p, size);
      t.moveTo(0, p);
      t.lineTo(size, p);
      t.stroke();
    }
  }
  for (let i = 0; i < 7000; i++) {
    const a = Math.random() * 0.055;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,252,244,${a})` : `rgba(38,28,20,${a})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.5, 1.5);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    map: wrap(c, true),
    normalMap: wrap(n, false),
    roughnessMap: wrap(r, false)
  };
}

function createCourtyardPaverMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  const n = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = n.width = r.width = size;
  c.height = n.height = r.height = size;
  const ctx = c.getContext('2d')!;
  const nCtx = n.getContext('2d')!;
  const rCtx = r.getContext('2d')!;

  ctx.fillStyle = '#bfb8ac';
  ctx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d0d0d0';
  rCtx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#9a5847';
  ctx.fillRect(0, 0, size, 24);
  ctx.fillRect(0, size - 24, size, 24);
  ctx.fillRect(0, 0, 24, size);
  ctx.fillRect(size - 24, 0, 24, size);
  ctx.fillStyle = '#a79e92';
  ctx.fillRect(24, 24, size - 48, 10);
  ctx.fillRect(24, size - 34, size - 48, 10);

  const bw = 32;
  const bh = 16;
  for (let row = 0; row < size / bh; row++) {
    const py = row * bh;
    const shift = (row % 2) * 16;
    for (let col = -1; col <= size / bw; col++) {
      const px = col * bw + shift;
      const sh = ((row * 17 + col * 29) % 13) - 6;
      ctx.fillStyle = sh >= 0 ? `rgba(255,250,244,${sh * 0.006})` : `rgba(24,20,18,${-sh * 0.008})`;
      ctx.fillRect(px, py, bw - 1, bh - 1);
    }
    ctx.strokeStyle = 'rgba(54,48,42,0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(size, py);
    ctx.stroke();

    nCtx.strokeStyle = 'rgb(104,104,238)';
    nCtx.lineWidth = 1.4;
    nCtx.beginPath();
    nCtx.moveTo(0, py);
    nCtx.lineTo(size, py);
    nCtx.stroke();
  }

  for (let i = 0; i < 6500; i++) {
    const a = Math.random() * 0.055;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(28,24,20,${a})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    map: wrap(c, true),
    normalMap: wrap(n, false),
    roughnessMap: wrap(r, false)
  };
}

function createCampusSidewalkMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  const n = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = n.width = r.width = size;
  c.height = n.height = r.height = size;
  const ctx = c.getContext('2d')!;
  const nCtx = n.getContext('2d')!;
  const rCtx = r.getContext('2d')!;

  ctx.fillStyle = '#c2bab0';
  ctx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#cccccc';
  rCtx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#a39c92';
  ctx.fillRect(0, 0, 44, size);
  ctx.fillRect(size - 44, 0, 44, size);

  ctx.fillStyle = '#c8aa62';
  ctx.fillRect(size * 0.5 - 24, 0, 48, size);
  ctx.strokeStyle = 'rgba(128,96,36,0.38)';
  ctx.lineWidth = 2;
  for (let lx = size * 0.5 - 18; lx <= size * 0.5 + 18; lx += 9) {
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, size);
    ctx.stroke();
  }

  const stepX = 64;
  const stepY = 32;
  for (let y = 0; y <= size; y += stepY) {
    for (const t of [ctx, nCtx]) {
      t.strokeStyle = t === ctx ? 'rgba(58,54,48,0.32)' : 'rgb(102,102,238)';
      t.lineWidth = 1.6;
      t.beginPath();
      t.moveTo(0, y);
      t.lineTo(size, y);
      t.stroke();
    }
    const off = ((y / stepY) % 2) * 32;
    for (let x = 0; x <= size; x += stepX) {
      const px = (x + off) % size;
      if (Math.abs(px - size * 0.5) < 26) continue;
      ctx.strokeStyle = 'rgba(58,54,48,0.28)';
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px, y + stepY);
      ctx.stroke();
    }
  }

  for (let i = 0; i < 6000; i++) {
    const a = Math.random() * 0.06;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(26,24,22,${a})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    map: wrap(c, true),
    normalMap: wrap(n, false),
    roughnessMap: wrap(r, false)
  };
}

function createCampusBrickWalkwayMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cColor = document.createElement('canvas');
  const cNorm = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cColor.width = cNorm.width = cRough.width = size;
  cColor.height = cNorm.height = cRough.height = size;

  const ctx = cColor.getContext('2d')!;
  const nCtx = cNorm.getContext('2d')!;
  const rCtx = cRough.getContext('2d')!;

  ctx.fillStyle = '#9a5846';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#c4bdb1';
  ctx.fillRect(0, 0, 58, size);
  ctx.fillRect(size - 58, 0, 58, size);
  ctx.fillStyle = '#c8ad72';
  ctx.fillRect(64, 0, 16, size);
  ctx.fillRect(size - 80, 0, 16, size);

  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  const brickH = 16;
  const brickW = 32;
  for (let row = 0; row < size / brickH; row++) {
    const y = row * brickH;
    const xShift = (row % 2) * (brickW * 0.5);
    for (let col = -1; col <= size / brickW; col++) {
      const bx = col * brickW + xShift;
      if (bx + brickW <= 58 || bx >= size - 58) continue;
      const hash = ((row * 31 + col * 17) % 13) - 6;
      ctx.fillStyle =
        hash >= 0 ? `rgba(255,245,235,${hash * 0.009})` : `rgba(28,18,14,${-hash * 0.012})`;
      ctx.fillRect(Math.max(80, bx), y, Math.min(brickW - 1, size - 80 - Math.max(80, bx)), brickH - 1);
    }
    ctx.strokeStyle = 'rgba(48,38,34,0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    nCtx.strokeStyle = 'rgb(102,102,238)';
    nCtx.lineWidth = 1.4;
    nCtx.beginPath();
    nCtx.moveTo(0, y);
    nCtx.lineTo(size, y);
    nCtx.stroke();
  }

  for (let i = 0; i < 6500; i++) {
    const a = Math.random() * 0.065;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(30,24,20,${a})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const toTex = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  return {
    map: toTex(cColor, true),
    normalMap: toTex(cNorm, false),
    roughnessMap: toTex(cRough, false)
  };
}

/**
 * 浅灰拉毛水泥混凝土路面 PBR 贴图（用于宿舍楼间车行道、食堂后勤与实验室场地道路，与深灰黑沥青干道形成鲜明材质对比！）
 */
function createCementConcreteRoadMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  const n = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = n.width = r.width = size;
  c.height = n.height = r.height = size;
  const ctx = c.getContext('2d')!;
  const nCtx = n.getContext('2d')!;
  const rCtx = r.getContext('2d')!;

  ctx.fillStyle = '#a6acb2';
  ctx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // 水泥板块间的微色差与横向防滑刻槽拉毛纹理
  for (let slabY = 0; slabY < 4; slabY++) {
    for (let slabX = 0; slabX < 2; slabX++) {
      const sh = ((slabX * 19 + slabY * 31) % 9) - 4;
      ctx.fillStyle = sh >= 0 ? `rgba(255,255,255,${sh * 0.01})` : `rgba(22,26,32,${-sh * 0.012})`;
      ctx.fillRect(slabX * 256, slabY * 128, 256, 128);
    }
  }
  ctx.strokeStyle = 'rgba(70,76,84,0.11)';
  ctx.lineWidth = 1;
  for (let y = 0; y < size; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // 两侧雨水明沟篦子收边与车轮轻度压痕
  ctx.fillStyle = 'rgba(42,48,56,0.14)';
  ctx.fillRect(size * 0.27 - 16, 0, 32, size);
  ctx.fillRect(size * 0.73 - 16, 0, 32, size);
  ctx.fillStyle = '#8b9198';
  ctx.fillRect(0, 0, 22, size);
  ctx.fillRect(size - 22, 0, 22, size);

  // 水泥混凝土标志性黑色沥青灌缝伸缩缝（横向每 128px 一道 + 中央纵向切缝）
  ctx.strokeStyle = 'rgba(38, 42, 48, 0.62)';
  ctx.lineWidth = 2.6;
  nCtx.strokeStyle = 'rgb(92, 92, 236)';
  nCtx.lineWidth = 3.0;
  for (const t of [ctx, nCtx]) {
    t.beginPath();
    t.moveTo(size * 0.5, 0);
    t.lineTo(size * 0.5, size);
    for (let sy = 0; sy <= size; sy += 128) {
      t.moveTo(0, sy);
      t.lineTo(size, sy);
    }
    t.stroke();
  }

  for (let i = 0; i < 8500; i++) {
    const a = Math.random() * 0.06;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(30,34,40,${a})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    map: wrap(c, true),
    normalMap: wrap(n, false),
    roughnessMap: wrap(r, false)
  };
}

/**
 * 校园消防通道黄黑网格禁停标线贴图
 */
function createFireLaneMarkingMap(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#323842';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 7;
  ctx.strokeRect(12, 12, w - 24, h - 24);

  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = -h; x < w + h; x += 56) {
    ctx.moveTo(x, 14);
    ctx.lineTo(x + h - 28, h - 14);
    ctx.moveTo(x + h - 28, 14);
    ctx.lineTo(x, h - 14);
  }
  ctx.stroke();

  ctx.fillStyle = 'rgba(50, 56, 66, 0.86)';
  ctx.fillRect(w * 0.5 - 135, h * 0.5 - 28, 270, 56);
  ctx.fillStyle = '#facc15';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 32px "PingFang SC", sans-serif';
  ctx.fillText('消防通道  禁止占用', w * 0.5, h * 0.5);

  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createSubtropicalGrassMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const c = document.createElement('canvas');
  const n = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = n.width = r.width = size;
  c.height = n.height = r.height = size;
  const ctx = c.getContext('2d')!;
  const nCtx = n.getContext('2d')!;
  const rCtx = r.getContext('2d')!;

  ctx.fillStyle = '#3b5630';
  ctx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dedede';
  rCtx.fillRect(0, 0, size, size);

  const macroPatches = ['#314827', '#436036', '#4d693d', '#354d2b', '#546b3e', '#405632'];
  for (let i = 0; i < 420; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rad = 28 + Math.random() * 88;
    const grad = ctx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
    grad.addColorStop(0, macroPatches[i % macroPatches.length]);
    grad.addColorStop(1, 'rgba(59,86,48,0)');
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const microTones = ['#2a4022', '#466238', '#556f41', '#524c34', '#334b29', '#5c7244'];
  for (let i = 0; i < 18000; i++) {
    ctx.fillStyle = microTones[i % microTones.length];
    ctx.globalAlpha = 0.22;
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = 1.5 + Math.random() * 7.5;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    if (i % 2 === 0) {
      const nx = 116 + Math.floor(Math.random() * 24);
      const ny = 116 + Math.floor(Math.random() * 24);
      nCtx.fillStyle = `rgb(${nx},${ny},250)`;
      nCtx.fillRect(x, y, 3, 3);
      const rv = 195 + Math.floor(Math.random() * 52);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, 4, 4);
    }
  }
  ctx.globalAlpha = 1;

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(28, 28);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    map: wrap(c, true),
    normalMap: wrap(n, false),
    roughnessMap: wrap(r, false)
  };
}

function createArchitecturalFacadePbr(opts: {
  wallHex: string;
  spandrelHex: string;
  pilasterHex: string;
  trimHex: string;
  cols: number;
  rows: number;
  hasBalcony?: boolean;
  hasAcLouvers?: boolean;
  isModernCurtain?: boolean;
}): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cMap = document.createElement('canvas');
  const cNorm = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cEmissive = document.createElement('canvas');
  cMap.width = cNorm.width = cRough.width = cEmissive.width = size;
  cMap.height = cNorm.height = cRough.height = cEmissive.height = size;

  const ctx = cMap.getContext('2d')!;
  const nCtx = cNorm.getContext('2d')!;
  const rCtx = cRough.getContext('2d')!;
  const eCtx = cEmissive.getContext('2d')!;

  ctx.fillStyle = opts.wallHex;
  ctx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d2d2d2';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(24,22,20,0.085)';
  ctx.lineWidth = 1;
  for (let y = 0; y < size; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  for (let x = 0; x < size; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let i = 0; i < 4500; i++) {
    const a = Math.random() * 0.045;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,252,245,${a})` : `rgba(20,24,28,${a})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const cellW = size / opts.cols;
  const cellH = size / opts.rows;

  for (let c = 0; c <= opts.cols; c++) {
    const px = c * cellW;
    const pw = opts.isModernCurtain ? 4 : 7;
    ctx.fillStyle = opts.pilasterHex;
    ctx.fillRect(px - pw * 0.5, 0, pw, size);
    ctx.fillStyle = 'rgba(18,22,28,0.14)';
    ctx.fillRect(px + pw * 0.5, 0, 2, size);
    nCtx.fillStyle = 'rgb(148,128,245)';
    nCtx.fillRect(px - pw * 0.5, 0, 2, size);
    nCtx.fillStyle = 'rgb(108,128,245)';
    nCtx.fillRect(px + pw * 0.5 - 2, 0, 2, size);
  }

  for (let r = 0; r < opts.rows; r++) {
    const ry = r * cellH;
    ctx.fillStyle = opts.spandrelHex;
    ctx.fillRect(0, ry, size, cellH * 0.24);

    const aoGrad = ctx.createLinearGradient(0, ry + cellH * 0.24, 0, ry + cellH * 0.39);
    aoGrad.addColorStop(0, 'rgba(14,18,24,0.26)');
    aoGrad.addColorStop(1, 'rgba(14,18,24,0.0)');
    ctx.fillStyle = aoGrad;
    ctx.fillRect(0, ry + cellH * 0.24, size, cellH * 0.15);

    ctx.fillStyle = opts.trimHex;
    ctx.fillRect(0, ry + cellH * 0.21, size, 3.5);
    nCtx.fillStyle = 'rgb(128,172,244)';
    nCtx.fillRect(0, ry + cellH * 0.21, size, 3.5);

    for (let c = 0; c < opts.cols; c++) {
      const marginX = opts.isModernCurtain ? 0.07 : opts.hasAcLouvers ? 0.16 : 0.13;
      const wx = c * cellW + cellW * marginX;
      const wy = ry + cellH * 0.27;
      const ww = cellW * (1 - marginX * 2 - (opts.hasAcLouvers ? 0.08 : 0));
      const wh = cellH * (opts.hasBalcony ? 0.68 : 0.58);

      ctx.fillStyle = '#151d24';
      ctx.fillRect(wx - 2.5, wy - 2.5, ww + 5, wh + 5);
      nCtx.strokeStyle = 'rgb(88,88,232)';
      nCtx.lineWidth = 2.4;
      nCtx.strokeRect(wx, wy, ww, wh);

      const hash = (r * 23 + c * 41) % 13;
      const gGrad = ctx.createLinearGradient(wx, wy, wx + ww * 0.4, wy + wh);
      if (hash < 3) {
        gGrad.addColorStop(0, '#2b4758');
        gGrad.addColorStop(0.55, '#3d5e70');
        gGrad.addColorStop(1, '#243845');
      } else if (hash < 8) {
        gGrad.addColorStop(0, '#1c313f');
        gGrad.addColorStop(0.6, '#2d4757');
        gGrad.addColorStop(1, '#192934');
      } else if (hash === 10) {
        gGrad.addColorStop(0, '#737775');
        gGrad.addColorStop(0.48, '#5a6366');
        gGrad.addColorStop(0.5, '#1e3240');
        gGrad.addColorStop(1, '#29404f');
      } else {
        gGrad.addColorStop(0, '#162632');
        gGrad.addColorStop(1, '#253b4a');
      }
      ctx.fillStyle = gGrad;
      ctx.fillRect(wx, wy, ww, wh);

      ctx.fillStyle = 'rgba(195, 224, 242, 0.14)';
      ctx.beginPath();
      ctx.moveTo(wx + ww * 0.15, wy);
      ctx.lineTo(wx + ww * 0.42, wy);
      ctx.lineTo(wx + ww * 0.12, wy + wh);
      ctx.lineTo(wx, wy + wh);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = opts.isModernCurtain
        ? 'rgba(182, 194, 206, 0.68)'
        : 'rgba(162, 174, 184, 0.62)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(wx + 0.8, wy + 0.8, ww - 1.6, wh - 1.6);
      ctx.beginPath();
      ctx.moveTo(wx + ww * 0.5, wy);
      ctx.lineTo(wx + ww * 0.5, wy + wh);
      if (ww > 28) {
        ctx.moveTo(wx + ww * 0.25, wy + wh * 0.32);
        ctx.lineTo(wx + ww * 0.25, wy + wh);
        ctx.moveTo(wx + ww * 0.75, wy + wh * 0.32);
        ctx.lineTo(wx + ww * 0.75, wy + wh);
      }
      ctx.moveTo(wx, wy + wh * 0.32);
      ctx.lineTo(wx + ww, wy + wh * 0.32);
      ctx.stroke();

      if (opts.hasAcLouvers || opts.hasBalcony) {
        const lx = wx + ww + 3.2;
        const lw = Math.max(5, cellW * 0.13);
        const lh = wh * 0.56;
        ctx.fillStyle = '#3d454d';
        ctx.fillRect(lx, wy + 2, lw, lh);
        ctx.fillStyle = '#1d2228';
        for (let k = 2; k < lh - 2; k += 3.5) {
          ctx.fillRect(lx + 1, wy + 2 + k, lw - 2, 1.6);
        }
        rCtx.fillStyle = '#707070';
        rCtx.fillRect(lx, wy + 2, lw, lh);
      }

      if (opts.hasBalcony) {
        ctx.fillStyle = 'rgba(164, 188, 202, 0.34)';
        ctx.fillRect(wx, wy + wh * 0.56, ww, wh * 0.44);
        if (hash === 2 || hash === 6 || hash === 11) {
          const clothColors = ['#c46d5e', '#5b82a6', '#d8c89e', '#6c8c74'];
          ctx.fillStyle = clothColors[(r + c) % clothColors.length];
          ctx.fillRect(wx + ww * 0.18, wy + wh * 0.42, ww * 0.24, wh * 0.24);
        }
      }

      rCtx.fillStyle = '#161616';
      rCtx.fillRect(wx, wy, ww, wh);

      if (hash === 1 || hash === 4 || hash === 8 || hash === 11) {
        eCtx.fillStyle = hash % 2 === 0 ? '#ffe2b0' : '#ffcf86';
        eCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      }
    }
  }

  const toTex = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  return {
    map: toTex(cMap, true),
    normalMap: toTex(cNorm, false),
    roughnessMap: toTex(cRough, false),
    emissiveMap: toTex(cEmissive, true)
  };
}

function createAsphaltRoadMaps(mode: 'arterial' | 'campus' | 'plain' | 'greenway' | 'parking'): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  const n = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = n.width = r.width = w;
  c.height = n.height = r.height = h;
  const ctx = c.getContext('2d')!;
  const nCtx = n.getContext('2d')!;
  const rCtx = r.getContext('2d')!;

  const baseColor =
    mode === 'greenway'
      ? '#883c32'
      : mode === 'campus' || mode === 'parking'
        ? '#626365'
        : '#515457';
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < 14000; i++) {
    const gx = Math.random() * w;
    const gy = Math.random() * h;
    if (mode === 'greenway') {
      const delta = Math.floor(Math.random() * 24) - 12;
      ctx.fillStyle = `rgb(${136 + delta},${60 + Math.floor(delta * 0.5)},${50 + Math.floor(delta * 0.5)})`;
    } else {
      const v = (mode === 'campus' || mode === 'parking' ? 88 : 72) + Math.floor(Math.random() * 22);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    }
    ctx.fillRect(gx, gy, 1, 1);

    const nz = 118 + Math.floor(Math.random() * 22);
    nCtx.fillStyle = `rgb(${nz},${128},${252})`;
    nCtx.fillRect(gx, gy, 1, 1);
  }

  if (mode === 'parking') {
    ctx.strokeStyle = 'rgba(236, 240, 246, 0.88)';
    ctx.lineWidth = 5;
    const bays = 6;
    const bayW = w / bays;
    for (let i = 0; i <= bays; i++) {
      const bx = i * bayW;
      ctx.beginPath();
      ctx.moveTo(bx, 18);
      ctx.lineTo(bx, 188);
      ctx.moveTo(bx, h - 188);
      ctx.lineTo(bx, h - 18);
      ctx.stroke();
      if (i < bays) {
        ctx.fillStyle = '#d89e2a';
        ctx.fillRect(bx + 18, 34, bayW - 36, 8);
        ctx.fillRect(bx + 18, h - 42, bayW - 36, 8);
      }
    }
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(w, 18);
    ctx.moveTo(0, h - 18);
    ctx.lineTo(w, h - 18);
    ctx.stroke();
  } else if (mode !== 'plain') {
    ctx.fillStyle = 'rgba(10, 13, 17, 0.22)';
    rCtx.fillStyle = '#7e7e7e';
    for (const ux of [0.24, 0.34, 0.66, 0.76]) {
      ctx.fillRect(w * ux - 14, 0, 28, h);
      rCtx.fillRect(w * ux - 14, 0, 28, h);
    }
    const leftGutter = ctx.createLinearGradient(0, 0, 30, 0);
    leftGutter.addColorStop(0, 'rgba(10,13,16,0.42)');
    leftGutter.addColorStop(1, 'rgba(10,13,16,0)');
    ctx.fillStyle = leftGutter;
    ctx.fillRect(0, 0, 30, h);

    const rightGutter = ctx.createLinearGradient(w - 30, 0, w, 0);
    rightGutter.addColorStop(0, 'rgba(10,13,16,0)');
    rightGutter.addColorStop(1, 'rgba(10,13,16,0.42)');
    ctx.fillStyle = rightGutter;
    ctx.fillRect(w - 30, 0, 30, h);
  }

  if (mode === 'arterial') {
    ctx.fillStyle = 'rgba(244, 248, 252, 0.94)';
    ctx.fillRect(18, 0, 6.5, h);
    ctx.fillRect(w - 24.5, 0, 6.5, h);

    ctx.fillStyle = 'rgba(238, 182, 48, 0.96)';
    ctx.fillRect(w * 0.5 - 8.5, 0, 5.5, h);
    ctx.fillRect(w * 0.5 + 3.0, 0, 5.5, h);

    ctx.strokeStyle = 'rgba(244, 248, 252, 0.85)';
    ctx.lineWidth = 4.6;
    ctx.setLineDash([42, 32]);
    for (const lx of [w * 0.19, w * 0.34, w * 0.66, w * 0.81]) {
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, h);
      ctx.stroke();
    }
  } else if (mode === 'campus') {
    ctx.fillStyle = 'rgba(244, 248, 252, 0.92)';
    ctx.fillRect(24, 0, 6.0, h);
    ctx.fillRect(w - 30, 0, 6.0, h);

    ctx.fillStyle = 'rgba(154, 78, 64, 0.36)';
    ctx.fillRect(3, 0, 20, h);
    ctx.fillRect(w - 23, 0, 20, h);

    ctx.strokeStyle = 'rgba(238, 184, 52, 0.94)';
    ctx.lineWidth = 5.4;
    ctx.setLineDash([36, 28]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
  } else if (mode === 'greenway') {
    ctx.fillStyle = 'rgba(244, 246, 248, 0.88)';
    ctx.fillRect(14, 0, 5.5, h);
    ctx.fillRect(w - 19.5, 0, 5.5, h);

    ctx.strokeStyle = 'rgba(244, 246, 248, 0.86)';
    ctx.lineWidth = 5;
    ctx.setLineDash([32, 28]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
  }

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    map: wrap(c, true),
    normalMap: wrap(n, false),
    roughnessMap: wrap(r, false)
  };
}

function createCrosswalkMap(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#252a32';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 4000; i++) {
    const v = 30 + Math.floor(Math.random() * 20);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  ctx.fillStyle = 'rgba(246, 249, 252, 0.94)';
  ctx.fillRect(16, 10, w - 32, 10);
  ctx.fillRect(16, h - 20, w - 32, 10);

  const stripes = 11;
  const margin = 24;
  const span = w - margin * 2;
  const unit = span / (stripes * 2 - 1);
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
    ctx.fillRect(margin + i * 2 * unit, 34, unit * 1.14, h - 68);
  }

  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * 水面清透微光波纹调制贴图（与几何体基于岸线距离的深蓝—蔚蓝—蓝青顶点颜色相乘，
 * 无论远景鸟瞰还是近岸平视均呈现自然真实水色，绝不发白或死灰！）
 */
function createWaterWaveModulationMap(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#d4ecfc';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 520; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rx = 14 + Math.random() * 48;
    const ry = 5 + Math.random() * 14;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(180, 224, 250, 0.16)' : 'rgba(110, 172, 214, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = 'rgba(232, 247, 255, 0.16)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 4 + Math.random() * 9, 1.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShallowLakeBedMap(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d7694';
  ctx.fillRect(0, 0, size, size);
  const tones = ['#3c86a2', '#266582', '#498b9c', '#205975', '#578e99'];
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = tones[i % tones.length];
    ctx.globalAlpha = 0.36;
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, 1.5 + Math.random() * 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createWaterNormalMap(repeatCount = 1): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const nx = Math.sin(u * 5 + Math.cos(v * 4)) * 0.5 + Math.sin(u * 13 - v * 9) * 0.26;
      const ny = Math.cos(v * 6 + Math.sin(u * 5)) * 0.5 + Math.cos(v * 12 + u * 6) * 0.24;
      const i = (y * size + x) * 4;
      img.data[i] = Math.floor((nx * 0.22 + 0.5) * 255);
      img.data[i + 1] = Math.floor((ny * 0.22 + 0.5) * 255);
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatCount, repeatCount);
  return tex;
}

function createCurtainWallMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#182c3a');
  g.addColorStop(0.45, '#274356');
  g.addColorStop(1, '#142430');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = 'rgba(180, 214, 236, 0.12)';
  ctx.beginPath();
  ctx.moveTo(60, 0);
  ctx.lineTo(190, 0);
  ctx.lineTo(40, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  for (let r = 0; r < 8; r++) {
    ctx.fillStyle = 'rgba(8, 15, 22, 0.55)';
    ctx.fillRect(0, r * 64, 512, 13);
  }
  ctx.strokeStyle = 'rgba(182, 198, 212, 0.46)';
  ctx.lineWidth = 2.2;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(155, 175, 190, 0.34)';
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createSoftRadialAoTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, 'rgba(16, 24, 14, 0.44)');
  g.addColorStop(0.55, 'rgba(20, 30, 18, 0.22)');
  g.addColorStop(1, 'rgba(20, 30, 18, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createFootballTurfMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#356236' : '#3f6d40';
    ctx.fillRect(0, (i * 1024) / 16, 512, 1024 / 16 + 1);
  }
  ctx.strokeStyle = 'rgba(244,247,244,0.92)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 464, 976);
  ctx.beginPath();
  ctx.moveTo(24, 512);
  ctx.lineTo(488, 512);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 512, 66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(126, 24, 260, 118);
  ctx.strokeRect(126, 882, 260, 118);
  ctx.strokeRect(184, 24, 144, 44);
  ctx.strokeRect(184, 956, 144, 44);

  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createCourtMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#305466';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#366351';
  ctx.fillRect(18, 18, 220, 220);
  ctx.strokeStyle = 'rgba(245,248,250,0.90)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 212, 212);
  ctx.beginPath();
  ctx.moveTo(22, 128);
  ctx.lineTo(234, 128);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 128, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(92, 22, 72, 48);
  ctx.strokeRect(92, 186, 72, 48);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function getArchitecturalPlaqueMaterial(
  title: string,
  subtitle = '',
  bgHex = '#262d36',
  fgHex = '#f4efe4'
): THREE.MeshStandardMaterial {
  const key = `${title}|${subtitle}|${bgHex}|${fgHex}`;
  const cached = signCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = 'rgba(255,245,225,0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, 502, 118);

  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 42px "Songti SC", "STSong", "PingFang SC", serif';
  ctx.fillText(title, 256, subtitle ? 50 : 66);

  if (subtitle) {
    ctx.font = '500 15px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = 'rgba(235,232,224,0.82)';
    ctx.fillText(subtitle, 256, 94);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.24 });
  signCache.set(key, mat);
  return mat;
}

export function getShopSignMaterial(
  brandTitle: string,
  subLabel: string,
  bgHex: string,
  fgHex = '#ffffff',
  accentHex = '#ffd166'
): THREE.MeshStandardMaterial {
  const key = `${brandTitle}|${subLabel}|${bgHex}|${fgHex}|${accentHex}`;
  const cached = shopSignCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 114, 512, 14);
  ctx.fillRect(14, 18, 12, 82);

  ctx.fillStyle = fgHex;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '700 44px "PingFang SC", "Hiragino Sans GB", sans-serif';
  ctx.fillText(brandTitle, 42, 50);

  ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(subLabel, 44, 92);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color(bgHex),
    emissiveMap: tex,
    emissiveIntensity: 0.22,
    roughness: 0.34,
    metalness: 0.12
  });
  shopSignCache.set(key, mat);
  return mat;
}

export function getCampusRoadSignMaterial(
  roadName: string,
  enName: string,
  dirHint: string
): THREE.MeshStandardMaterial {
  const key = `${roadName}|${enName}|${dirHint}`;
  const cached = roadSignCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1b4b82';
  ctx.fillRect(0, 0, 512, 158);
  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(0, 158, 512, 98);
  ctx.fillStyle = '#8b2635';
  ctx.fillRect(0, 152, 512, 8);

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 244);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 50px "PingFang SC", "Hiragino Sans GB", sans-serif';
  ctx.fillText(roadName, 256, 64);

  ctx.font = '600 21px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = 'rgba(235, 243, 255, 0.92)';
  ctx.fillText(enName.toUpperCase(), 256, 122);

  ctx.font = '600 25px "PingFang SC", sans-serif';
  ctx.fillStyle = '#24303c';
  ctx.fillText(dirHint, 256, 208);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.36,
    metalness: 0.18
  });
  roadSignCache.set(key, mat);
  return mat;
}

export function createPbrMaterialLibrary(): PbrMaterialLibrary {
  const grass = createSubtropicalGrassMaps();
  const plaza = createStonePbrMaps('#c4bdb1', 'rgba(72,68,62,0.30)', 8, 8, 32, '#b8b1a5');
  const plazaInlay = createCeremonialPlazaInlayMaps();
  const warmSandstone = createWarmSandstonePlazaMaps();
  const courtyardTiles = createCourtyardPaverMaps();
  const sidewalk = createCampusSidewalkMaps();
  const curb = createStonePbrMaps('#cbc4b9', 'rgba(54,52,48,0.48)', 2, 8, 1);
  const brickWalk = createCampusBrickWalkwayMaps();
  const cementConcreteRoad = createCementConcreteRoadMaps();

  const graniteLightMaps = createStonePbrMaps('#cfc9be', 'rgba(78,74,68,0.28)', 6, 8, 5, '#c5bfb3');
  const graniteWarmMaps = createStonePbrMaps('#bdb4a5', 'rgba(68,62,54,0.32)', 6, 8, 4, '#b2a898');
  const terracottaMaps = createStonePbrMaps('#964b3b', 'rgba(52,24,18,0.38)', 8, 16, 4, '#884132', 4, true);
  const crimsonMaps = createStonePbrMaps('#82282a', 'rgba(44,14,16,0.36)', 6, 12, 3, '#752124', 3, true);
  const concreteMaps = createStonePbrMaps('#a7a59e', 'rgba(58,58,54,0.34)', 4, 6, 4, '#9d9b94');
  const roofWaterproofMaps = createStonePbrMaps('#93979c', 'rgba(52,56,62,0.42)', 8, 8, 6, '#898e94');
  const metalRoofMaps = createStonePbrMaps('#c6cdd5', 'rgba(72,80,90,0.32)', 16, 4, 6, '#bcc4cd');

  const arterialRoad = createAsphaltRoadMaps('arterial');
  const campusRoad = createAsphaltRoadMaps('campus');
  const plainRoad = createAsphaltRoadMaps('plain');
  const greenwayRoad = createAsphaltRoadMaps('greenway');
  const parkingRoad = createAsphaltRoadMaps('parking');
  const crosswalkTex = createCrosswalkMap();
  const fireLaneTex = createFireLaneMarkingMap();

  const riverWaterNorm = createWaterNormalMap(22);
  const lakeWaterNorm = createWaterNormalMap(1); // 由水面几何体按 16m 世界尺度精确控制 UV
  const streamWaterNorm = createWaterNormalMap(1);
  const waterWaveModTex = createWaterWaveModulationMap();
  const shallowBedTex = createShallowLakeBedMap();

  const humPbr = createArchitecturalFacadePbr({
    wallHex: '#c9bfb0',
    spandrelHex: '#afa291',
    pilasterHex: '#d3cabd',
    trimHex: '#dfd7ca',
    cols: 8,
    rows: 5,
    hasAcLouvers: true
  });
  humPbr.map.repeat.set(3, 1);
  humPbr.normalMap.repeat.set(3, 1);
  humPbr.roughnessMap.repeat.set(3, 1);
  humPbr.emissiveMap.repeat.set(3, 1);

  const sciPbr = createArchitecturalFacadePbr({
    wallHex: '#b8c3ce',
    spandrelHex: '#8d9cab',
    pilasterHex: '#c6cfd8',
    trimHex: '#d5dde5',
    cols: 8,
    rows: 6,
    hasAcLouvers: true
  });
  sciPbr.map.repeat.set(3, 1);
  sciPbr.normalMap.repeat.set(3, 1);
  sciPbr.roughnessMap.repeat.set(3, 1);
  sciPbr.emissiveMap.repeat.set(3, 1);

  const mod2024Pbr = createArchitecturalFacadePbr({
    wallHex: '#c8cfd7',
    spandrelHex: '#944738',
    pilasterHex: '#b8c0c9',
    trimHex: '#d8dee5',
    cols: 10,
    rows: 7,
    isModernCurtain: true
  });
  mod2024Pbr.map.repeat.set(2, 1);
  mod2024Pbr.normalMap.repeat.set(2, 1);
  mod2024Pbr.roughnessMap.repeat.set(2, 1);
  mod2024Pbr.emissiveMap.repeat.set(2, 1);

  const dormWarmPbr = createArchitecturalFacadePbr({
    wallHex: '#cfc5b4',
    spandrelHex: '#b39d86',
    pilasterHex: '#dad1c2',
    trimHex: '#e3dccf',
    cols: 8,
    rows: 6,
    hasBalcony: true
  });
  dormWarmPbr.map.repeat.set(2, 1);
  dormWarmPbr.normalMap.repeat.set(2, 1);
  dormWarmPbr.roughnessMap.repeat.set(2, 1);
  dormWarmPbr.emissiveMap.repeat.set(2, 1);

  const dormCoolPbr = createArchitecturalFacadePbr({
    wallHex: '#c7cbc4',
    spandrelHex: '#8da199',
    pilasterHex: '#d3d7d1',
    trimHex: '#dfe3dd',
    cols: 8,
    rows: 6,
    hasBalcony: true
  });
  dormCoolPbr.map.repeat.set(2, 1);
  dormCoolPbr.normalMap.repeat.set(2, 1);
  dormCoolPbr.roughnessMap.repeat.set(2, 1);
  dormCoolPbr.emissiveMap.repeat.set(2, 1);

  const dormPlumPbr = createArchitecturalFacadePbr({
    wallHex: '#d1c8c2',
    spandrelHex: '#9a686a',
    pilasterHex: '#dcd4cf',
    trimHex: '#e6dfdb',
    cols: 8,
    rows: 6,
    hasBalcony: true
  });
  dormPlumPbr.map.repeat.set(2, 1);
  dormPlumPbr.normalMap.repeat.set(2, 1);
  dormPlumPbr.roughnessMap.repeat.set(2, 1);
  dormPlumPbr.emissiveMap.repeat.set(2, 1);

  const adminPbr = createArchitecturalFacadePbr({
    wallHex: '#c2c5ca',
    spandrelHex: '#8e96a0',
    pilasterHex: '#ced1d6',
    trimHex: '#dcdfe3',
    cols: 8,
    rows: 6
  });
  adminPbr.map.repeat.set(2, 1);
  adminPbr.normalMap.repeat.set(2, 1);
  adminPbr.roughnessMap.repeat.set(2, 1);
  adminPbr.emissiveMap.repeat.set(2, 1);

  const makeFacadeMat = (pbr: ReturnType<typeof createArchitecturalFacadePbr>) =>
    new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.52, 0.52),
      roughnessMap: pbr.roughnessMap,
      roughness: 0.85,
      metalness: 0.08,
      emissive: new THREE.Color(0xffdfa8),
      emissiveMap: pbr.emissiveMap,
      emissiveIntensity: 0.03
    });

  const plank=document.createElement('canvas');
  plank.width=plank.height=512;
  const plankCtx=plank.getContext('2d')!;
  for(let i=0;i<12;i++){
    const y=i*512/12;
    plankCtx.fillStyle='#362923';plankCtx.fillRect(0,y,512,44);
    plankCtx.fillStyle='hsl(26,20%,'+(34+i*13%8)+'%)';
    plankCtx.fillRect(0,y+1.3,512,40);
    for(let j=0;j<92;j++){
      plankCtx.fillStyle=j%2?'#2c1d161f':'#f4cd9818';
      plankCtx.fillRect((j*47+i*19)%610-95,y+2+j*31%39,63+(j%5)*13,1);
    }
  }
  const woodgrain=new THREE.CanvasTexture(plank);
  woodgrain.colorSpace=THREE.SRGBColorSpace;
  woodgrain.anisotropy=4;
  // A softly varied, metre-mapped interior behind the library mullions.
  const windows=document.createElement('canvas');
  windows.width=512;windows.height=512;
  const light=windows.getContext('2d')!;
  const gradient=light.createLinearGradient(0,0,0,512);
  gradient.addColorStop(0,'#f8fcff');
  gradient.addColorStop(.64,'#bad2dc');
  gradient.addColorStop(1,'#7e9199');
  light.fillStyle=gradient;
  light.fillRect(0,0,512,512);
  for(let i=0;i<10;i++){
    light.fillStyle=i%3===0?'#36444738':'#e4e9de15';
    light.fillRect(i*51.2,0,51.2,512);
  }
  const glazing=new THREE.CanvasTexture(windows);
  glazing.wrapS=glazing.wrapT=THREE.RepeatWrapping;
  glazing.repeat.set(1,14/4.85);
  glazing.colorSpace=THREE.SRGBColorSpace;
  const lib: PbrMaterialLibrary = {
    readingRoomGlass: new THREE.MeshStandardMaterial({
      map:glazing,color:0x99c6db,roughness:.17,metalness:.22,envMapIntensity:1.35,
      emissive:0xf7cf92,emissiveMap:glazing,emissiveIntensity:0
    }),
    terrainLawn: new THREE.MeshStandardMaterial({
      map: grass.map,
      normalMap: grass.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: grass.roughnessMap,
      roughness: 0.94,
      metalness: 0.0
    }),
    granitePlaza: new THREE.MeshStandardMaterial({
      map: plaza.map,
      normalMap: plaza.normalMap,
      normalScale: new THREE.Vector2(0.34, 0.34),
      roughnessMap: plaza.roughnessMap,
      roughness: 0.78,
      metalness: 0.04
    }),
    plazaInlayGranite: new THREE.MeshStandardMaterial({
      map: plazaInlay.map,
      normalMap: plazaInlay.normalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: plazaInlay.roughnessMap,
      roughness: 0.75,
      metalness: 0.05
    }),
    warmSandstonePlaza: new THREE.MeshStandardMaterial({
      map: warmSandstone.map,
      normalMap: warmSandstone.normalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: warmSandstone.roughnessMap,
      roughness: 0.77,
      metalness: 0.04
    }),
    courtyardPaver: new THREE.MeshStandardMaterial({
      map: courtyardTiles.map,
      normalMap: courtyardTiles.normalMap,
      normalScale: new THREE.Vector2(0.34, 0.34),
      roughnessMap: courtyardTiles.roughnessMap,
      roughness: 0.82,
      metalness: 0.03
    }),
    sidewalkTile: new THREE.MeshStandardMaterial({
      map: sidewalk.map,
      normalMap: sidewalk.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: sidewalk.roughnessMap,
      roughness: 0.82,
      metalness: 0.02
    }),
    brickWalkway: new THREE.MeshStandardMaterial({
      map: brickWalk.map,
      normalMap: brickWalk.normalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: brickWalk.roughnessMap,
      roughness: 0.84,
      metalness: 0.02
    }),
    greenwayRedAsphalt: new THREE.MeshStandardMaterial({
      map: greenwayRoad.map,
      normalMap: greenwayRoad.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: greenwayRoad.roughnessMap,
      roughness: 0.84,
      metalness: 0.03
    }),
    curbGranite: new THREE.MeshStandardMaterial({
      map: curb.map,
      normalMap: curb.normalMap,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughnessMap: curb.roughnessMap,
      roughness: 0.76,
      metalness: 0.04
    }),
    asphaltArterial: new THREE.MeshStandardMaterial({
      map: arterialRoad.map,
      normalMap: arterialRoad.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughnessMap: arterialRoad.roughnessMap,
      roughness: 0.85,
      metalness: 0.04
    }),
    asphaltCampus: new THREE.MeshStandardMaterial({
      map: campusRoad.map,
      normalMap: campusRoad.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: campusRoad.roughnessMap,
      roughness: 0.87,
      metalness: 0.03
    }),
    asphaltPlain: new THREE.MeshStandardMaterial({
      map: plainRoad.map,
      normalMap: plainRoad.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: plainRoad.roughnessMap,
      roughness: 0.86,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    }),
    concreteRoad: new THREE.MeshStandardMaterial({
      map: cementConcreteRoad.map,
      normalMap: cementConcreteRoad.normalMap,
      normalScale: new THREE.Vector2(0.34, 0.34),
      roughnessMap: cementConcreteRoad.roughnessMap,
      roughness: 0.84,
      metalness: 0.03
    }),
    parkingLotAsphalt: new THREE.MeshStandardMaterial({
      map: parkingRoad.map,
      normalMap: parkingRoad.normalMap,
      normalScale: new THREE.Vector2(0.26, 0.26),
      roughnessMap: parkingRoad.roughnessMap,
      roughness: 0.86,
      metalness: 0.03
    }),
    crosswalkMarking: new THREE.MeshStandardMaterial({
      map: crosswalkTex,
      roughness: 0.82,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    }),
    fireLaneMarking: new THREE.MeshStandardMaterial({
      map: fireLaneTex,
      roughness: 0.82,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    }),
    pearlRiverWater: new THREE.MeshPhysicalMaterial({
      color: 0x165274,
      normalMap: riverWaterNorm,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.18,
      metalness: 0.06,
      reflectivity: 0.65,
      clearcoat: 0.28,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.45
    }),
    lakeWater: new THREE.MeshPhysicalMaterial({
      map: waterWaveModTex,
      vertexColors: true,
      color: 0xffffff,
      normalMap: lakeWaterNorm,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: 0.17,
      metalness: 0.05,
      reflectivity: 0.66,
      clearcoat: 0.28,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.52
    }),
    streamWater: new THREE.MeshPhysicalMaterial({
      map: waterWaveModTex,
      vertexColors: true,
      color: 0xffffff,
      normalMap: streamWaterNorm,
      normalScale: new THREE.Vector2(0.26, 0.26),
      roughness: 0.19,
      metalness: 0.04,
      reflectivity: 0.64,
      clearcoat: 0.26,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.5
    }),
    lakeShallowBed: new THREE.MeshStandardMaterial({
      map: shallowBedTex,
      roughness: 0.72,
      metalness: 0.03
    }),

    graniteLight: new THREE.MeshStandardMaterial({
      map: graniteLightMaps.map,
      normalMap: graniteLightMaps.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: graniteLightMaps.roughnessMap,
      roughness: 0.74,
      metalness: 0.05
    }),
    graniteWarm: new THREE.MeshStandardMaterial({
      map: graniteWarmMaps.map,
      normalMap: graniteWarmMaps.normalMap,
      normalScale: new THREE.Vector2(0.34, 0.34),
      roughnessMap: graniteWarmMaps.roughnessMap,
      roughness: 0.78,
      metalness: 0.04
    }),
    terracottaCladding: new THREE.MeshStandardMaterial({
      map: terracottaMaps.map,
      normalMap: terracottaMaps.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: terracottaMaps.roughnessMap,
      roughness: 0.76,
      metalness: 0.04
    }),
    crimsonCorridor: new THREE.MeshStandardMaterial({
      map: crimsonMaps.map,
      normalMap: crimsonMaps.normalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: crimsonMaps.roughnessMap,
      roughness: 0.66,
      metalness: 0.08
    }),
    rawConcrete: new THREE.MeshStandardMaterial({
      map: concreteMaps.map,
      normalMap: concreteMaps.normalMap,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughnessMap: concreteMaps.roughnessMap,
      roughness: 0.86,
      metalness: 0.04
    }),
    roofWaterproofConcrete: new THREE.MeshStandardMaterial({
      map: roofWaterproofMaps.map,
      normalMap: roofWaterproofMaps.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: roofWaterproofMaps.roughnessMap,
      roughness: 0.86,
      metalness: 0.04
    }),
    titaniumSilverRoof: new THREE.MeshStandardMaterial({
      map: metalRoofMaps.map,
      normalMap: metalRoofMaps.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: metalRoofMaps.roughnessMap,
      roughness: 0.38,
      metalness: 0.52,
      envMapIntensity: 0.68
    }),
    structuralSteelDark: new THREE.MeshStandardMaterial({
      color: 0x2e3740,
      roughness: 0.42,
      metalness: 0.64
    }),
    roofGardenLawn: new THREE.MeshStandardMaterial({
      map: grass.map,
      roughness: 0.92,
      metalness: 0.0,
      color: 0xd0e2c8
    }),
    hedgeFoliage: new THREE.MeshStandardMaterial({
      color: 0x2b4d25,
      normalMap: grass.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.9,
      metalness: 0.0
    }),
    bougainvilleaFlower: new THREE.MeshStandardMaterial({
      color: 0xb52663,
      roughness: 0.82,
      metalness: 0.02
    }),
    treeShadowAo: new THREE.MeshBasicMaterial({
      map: createSoftRadialAoTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.85
    }),

    facadeHumanities: makeFacadeMat(humPbr),
    facadeScience: makeFacadeMat(sciPbr),
    facadeModern2024: makeFacadeMat(mod2024Pbr),
    facadeDormWarm: makeFacadeMat(dormWarmPbr),
    facadeDormCool: makeFacadeMat(dormCoolPbr),
    facadeDormPlum: makeFacadeMat(dormPlumPbr),
    facadeAdmin: makeFacadeMat(adminPbr),

    curtainGlassCoated: new THREE.MeshPhysicalMaterial({
      map: createCurtainWallMap(),
      color: 0x8da8ba,
      roughness: 0.14,
      metalness: 0.2,
      reflectivity: 0.84,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.68,
      emissive: new THREE.Color(0x1b3244),
      emissiveIntensity: 0.05
    }),
    balconyGlass: new THREE.MeshPhysicalMaterial({
      color: 0x8fa8b8,
      roughness: 0.18,
      metalness: 0.16,
      transparent: true,
      opacity: 0.68,
      envMapIntensity: 0.52
    }),
    lobbyWarmGlass: new THREE.MeshStandardMaterial({
      color: 0xd4c5ae,
      emissive: new THREE.Color(0xf6c376),
      emissiveIntensity: 0.18,
      roughness: 0.22,
      metalness: 0.22
    }),
    shopfrontLit: new THREE.MeshStandardMaterial({
      color: 0xe6d7be,
      emissive: new THREE.Color(0xffca7a),
      emissiveIntensity: 0.24,
      roughness: 0.24,
      metalness: 0.18
    }),

    trackSyntheticRed: new THREE.MeshStandardMaterial({ color: 0x964034, roughness: 0.84, metalness: 0.02 }),
    footballTurf: new THREE.MeshStandardMaterial({ map: createFootballTurfMap(), roughness: 0.9, metalness: 0.0 }),
    basketballCourt: new THREE.MeshStandardMaterial({ map: createCourtMap(), roughness: 0.84, metalness: 0.02 }),
    swimmingPoolWater: new THREE.MeshPhysicalMaterial({
      color: 0x1e7898,
      normalMap: riverWaterNorm,
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 0.45,
      envMapIntensity: 0.48
    }),
    teakTimber: new THREE.MeshStandardMaterial({ map:woodgrain, roughness: 0.82, metalness: 0.02 }),
    streetLampEmissive: new THREE.MeshStandardMaterial({
      color: 0xfef9eb,
      emissive: new THREE.Color(0xfcd38d),
      emissiveIntensity: 0.18
    }),

    setWetness(wetFactor: number) {
      const w = THREE.MathUtils.clamp(wetFactor, 0, 1);
      lib.asphaltArterial.roughness = THREE.MathUtils.lerp(0.85, 0.22, w);
      lib.asphaltCampus.roughness = THREE.MathUtils.lerp(0.87, 0.24, w);
      lib.asphaltPlain.roughness = THREE.MathUtils.lerp(0.86, 0.23, w);
      lib.concreteRoad.roughness = THREE.MathUtils.lerp(0.84, 0.26, w);
      lib.parkingLotAsphalt.roughness = THREE.MathUtils.lerp(0.86, 0.23, w);
      lib.greenwayRedAsphalt.roughness = THREE.MathUtils.lerp(0.84, 0.24, w);
      lib.crosswalkMarking.roughness = THREE.MathUtils.lerp(0.82, 0.25, w);
      lib.fireLaneMarking.roughness = THREE.MathUtils.lerp(0.82, 0.25, w);
      lib.granitePlaza.roughness = THREE.MathUtils.lerp(0.78, 0.2, w);
      lib.plazaInlayGranite.roughness = THREE.MathUtils.lerp(0.75, 0.2, w);
      lib.warmSandstonePlaza.roughness = THREE.MathUtils.lerp(0.77, 0.22, w);
      lib.courtyardPaver.roughness = THREE.MathUtils.lerp(0.82, 0.25, w);
      lib.sidewalkTile.roughness = THREE.MathUtils.lerp(0.82, 0.26, w);
      lib.brickWalkway.roughness = THREE.MathUtils.lerp(0.84, 0.26, w);
      lib.curbGranite.roughness = THREE.MathUtils.lerp(0.76, 0.24, w);

      const darken = THREE.MathUtils.lerp(1.0, 0.76, w);
      lib.asphaltArterial.color.setScalar(darken);
      lib.asphaltCampus.color.setScalar(darken);
      lib.asphaltPlain.color.setScalar(darken);
      lib.concreteRoad.color.setScalar(THREE.MathUtils.lerp(1.0, 0.8, w));
      lib.parkingLotAsphalt.color.setScalar(darken);
      lib.greenwayRedAsphalt.color.setScalar(THREE.MathUtils.lerp(1.0, 0.8, w));
      lib.brickWalkway.color.setScalar(THREE.MathUtils.lerp(1.0, 0.82, w));
      lib.granitePlaza.color.setScalar(THREE.MathUtils.lerp(1.0, 0.84, w));
      lib.plazaInlayGranite.color.setScalar(THREE.MathUtils.lerp(1.0, 0.84, w));
      lib.warmSandstonePlaza.color.setScalar(THREE.MathUtils.lerp(1.0, 0.84, w));
      lib.courtyardPaver.color.setScalar(THREE.MathUtils.lerp(1.0, 0.83, w));
    },

    setNightIllumination(nightFactor: number) {
      const n = THREE.MathUtils.clamp(nightFactor, 0, 1);
      for (const f of [
        lib.facadeHumanities,
        lib.facadeScience,
        lib.facadeModern2024,
        lib.facadeDormWarm,
        lib.facadeDormCool,
        lib.facadeDormPlum,
        lib.facadeAdmin
      ]) {
        f.emissiveIntensity = THREE.MathUtils.lerp(0.03, 0.94, n);
      }
      lib.readingRoomGlass.emissiveIntensity=.46*n;
      lib.lobbyWarmGlass.emissiveIntensity = THREE.MathUtils.lerp(0.18, 1.38, n);
      lib.shopfrontLit.emissiveIntensity = THREE.MathUtils.lerp(0.24, 1.68, n);
      lib.curtainGlassCoated.emissiveIntensity = THREE.MathUtils.lerp(0.05, 0.4, n);
      lib.streetLampEmissive.emissiveIntensity = THREE.MathUtils.lerp(0.18, 2.8, n);
    }
  };

  return lib;
}
