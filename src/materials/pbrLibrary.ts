import * as THREE from 'three';

export interface PbrMaterialLibrary {
  terrainLawn: THREE.MeshStandardMaterial;
  granitePlaza: THREE.MeshStandardMaterial;
  sidewalkTile: THREE.MeshStandardMaterial;
  brickWalkway: THREE.MeshStandardMaterial;
  greenwayRedAsphalt: THREE.MeshStandardMaterial;
  curbGranite: THREE.MeshStandardMaterial;
  asphaltArterial: THREE.MeshStandardMaterial;
  asphaltCampus: THREE.MeshStandardMaterial;
  asphaltPlain: THREE.MeshStandardMaterial;
  crosswalkMarking: THREE.MeshStandardMaterial;
  pearlRiverWater: THREE.MeshPhysicalMaterial;
  lakeWater: THREE.MeshPhysicalMaterial;

  graniteLight: THREE.MeshStandardMaterial;
  graniteWarm: THREE.MeshStandardMaterial;
  terracottaCladding: THREE.MeshStandardMaterial;
  crimsonCorridor: THREE.MeshStandardMaterial;
  rawConcrete: THREE.MeshStandardMaterial;
  titaniumSilverRoof: THREE.MeshStandardMaterial;
  structuralSteelDark: THREE.MeshStandardMaterial;
  roofGardenLawn: THREE.MeshStandardMaterial;

  facadeHumanities: THREE.MeshStandardMaterial;
  facadeScience: THREE.MeshStandardMaterial;
  facadeModern2024: THREE.MeshStandardMaterial;
  facadeDormWarm: THREE.MeshStandardMaterial;
  facadeDormCool: THREE.MeshStandardMaterial;
  facadeAdmin: THREE.MeshStandardMaterial;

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

/**
 * 程序化生成带 BaseColor + NormalMap + RoughnessMap + AO 老化痕迹的高分辨率石材/地砖纹理组
 */
function createStonePbrMaps(
  baseHex: string,
  groutHex: string,
  gridX: number,
  gridY: number,
  repeat: number,
  accentHex?: string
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

  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  const stepX = size / gridX;
  const stepY = size / gridY;
  for (let gy = 0; gy < gridY; gy++) {
    for (let gx = 0; gx < gridX; gx++) {
      if (accentHex && (gx + gy) % 3 === 0) {
        ctx.fillStyle = accentHex;
        ctx.fillRect(gx * stepX, gy * stepY, stepX, stepY);
      }
      const shade = ((gx * 37 + gy * 53) % 17) - 8;
      ctx.fillStyle = shade >= 0 ? `rgba(255,255,255,${shade * 0.0045})` : `rgba(20,24,28,${-shade * 0.0055})`;
      ctx.fillRect(gx * stepX, gy * stepY, stepX, stepY);
    }
  }

  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = Math.random() * 0.06;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(25,28,32,${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = groutHex;
  ctx.lineWidth = 1.6;
  nCtx.strokeStyle = 'rgb(102,102,240)';
  nCtx.lineWidth = 2.0;
  rCtx.strokeStyle = '#efefef';
  rCtx.lineWidth = 2.0;

  for (let i = 0; i <= gridX; i++) {
    const px = i * stepX;
    for (const target of [ctx, nCtx, rCtx]) {
      target.beginPath();
      target.moveTo(px, 0);
      target.lineTo(px, size);
      target.stroke();
    }
  }
  for (let j = 0; j <= gridY; j++) {
    const py = j * stepY;
    for (const target of [ctx, nCtx, rCtx]) {
      target.beginPath();
      target.moveTo(0, py);
      target.lineTo(size, py);
      target.stroke();
    }
  }

  const wrap = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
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

/**
 * 岭南高校苑区与庭院慢行校道透水红灰拼花步砖 PBR 贴图（U 沿步道路宽，V 沿延伸方向）
 */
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

  // 中央红褐透水陶砖主带 + 两侧浅暖灰花岗岩压边收口带（极具广大校园林荫步道质感）
  ctx.fillStyle = '#9a5d4c';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#c4beb3';
  ctx.fillRect(0, 0, 56, size);
  ctx.fillRect(size - 56, 0, 56, size);
  // 盲道提示浅黄灰导引条带
  ctx.fillStyle = '#c8b27c';
  ctx.fillRect(62, 0, 16, size);

  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // 错缝工字铺透水砖纹理与砖块轻微色差
  const brickH = 16;
  const brickW = 32;
  for (let row = 0; row < size / brickH; row++) {
    const y = row * brickH;
    const xShift = (row % 2) * (brickW * 0.5);
    for (let col = -1; col <= size / brickW; col++) {
      const bx = col * brickW + xShift;
      if (bx + brickW <= 56 || bx >= size - 56) continue;
      const hash = ((row * 31 + col * 17) % 13) - 6;
      ctx.fillStyle = hash >= 0 ? `rgba(255,245,235,${hash * 0.008})` : `rgba(28,18,14,${-hash * 0.01})`;
      ctx.fillRect(Math.max(78, bx), y, Math.min(brickW - 1, size - 56 - Math.max(78, bx)), brickH - 1);
    }
    ctx.strokeStyle = 'rgba(52,42,38,0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    nCtx.strokeStyle = 'rgb(104,104,238)';
    nCtx.lineWidth = 1.4;
    nCtx.beginPath();
    nCtx.moveTo(0, y);
    nCtx.lineTo(size, y);
    nCtx.stroke();
  }

  for (let i = 0; i < 6500; i++) {
    const a = Math.random() * 0.06;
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

function createSubtropicalGrassMaps(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = r.width = size;
  c.height = r.height = size;
  const ctx = c.getContext('2d')!;
  const rCtx = r.getContext('2d')!;

  ctx.fillStyle = '#48623d';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e5e5e5';
  rCtx.fillRect(0, 0, size, size);

  const tones = ['#3e5735', '#4f6b43', '#577349', '#395031', '#5f764c'];
  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = tones[i % tones.length];
    ctx.globalAlpha = 0.2;
    const rad = 2 + Math.random() * 14;
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(64, 64);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(64, 64);
  return { map, roughnessMap };
}

/**
 * 写实多通道建筑外立面纹理
 */
function createArchitecturalFacadePbr(opts: {
  wallHex: string;
  spandrelHex: string;
  trimHex: string;
  cols: number;
  rows: number;
  hasBalcony?: boolean;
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
  rCtx.fillStyle = '#d6d6d6';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(0,0,0,0.045)';
  ctx.lineWidth = 1;
  for (let y = 0; y < size; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const cellW = size / opts.cols;
  const cellH = size / opts.rows;

  for (let r = 0; r < opts.rows; r++) {
    ctx.fillStyle = opts.spandrelHex;
    ctx.fillRect(0, r * cellH, size, cellH * 0.22);
    const aoGrad = ctx.createLinearGradient(0, r * cellH + cellH * 0.22, 0, r * cellH + cellH * 0.34);
    aoGrad.addColorStop(0, 'rgba(20,24,28,0.14)');
    aoGrad.addColorStop(1, 'rgba(20,24,28,0.0)');
    ctx.fillStyle = aoGrad;
    ctx.fillRect(0, r * cellH + cellH * 0.22, size, cellH * 0.12);

    ctx.fillStyle = opts.trimHex;
    ctx.fillRect(0, r * cellH + cellH * 0.19, size, 3);
    nCtx.fillStyle = 'rgb(128,165,245)';
    nCtx.fillRect(0, r * cellH + cellH * 0.19, size, 3);

    for (let c = 0; c < opts.cols; c++) {
      const marginX = opts.isModernCurtain ? 0.06 : 0.13;
      const wx = c * cellW + cellW * marginX;
      const wy = r * cellH + cellH * 0.24;
      const ww = cellW * (1 - marginX * 2);
      const wh = cellH * (opts.hasBalcony ? 0.68 : 0.6);

      ctx.fillStyle = '#192128';
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      nCtx.strokeStyle = 'rgb(96,96,235)';
      nCtx.lineWidth = 2;
      nCtx.strokeRect(wx, wy, ww, wh);

      const hash = (r * 23 + c * 41) % 11;
      const gGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (hash < 3) {
        gGrad.addColorStop(0, '#2e414c');
        gGrad.addColorStop(1, '#415560');
      } else if (hash < 7) {
        gGrad.addColorStop(0, '#20303a');
        gGrad.addColorStop(1, '#2f434f');
      } else {
        gGrad.addColorStop(0, '#1a2730');
        gGrad.addColorStop(1, '#273844');
      }
      ctx.fillStyle = gGrad;
      ctx.fillRect(wx, wy, ww, wh);

      ctx.strokeStyle = 'rgba(202, 210, 218, 0.52)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(wx + 0.5, wy + 0.5, ww - 1, wh - 1);
      ctx.beginPath();
      ctx.moveTo(wx + ww * 0.5, wy);
      ctx.lineTo(wx + ww * 0.5, wy + wh);
      ctx.moveTo(wx, wy + wh * 0.34);
      ctx.lineTo(wx + ww, wy + wh * 0.34);
      ctx.stroke();

      if (opts.hasBalcony) {
        ctx.fillStyle = 'rgba(176, 196, 206, 0.38)';
        ctx.fillRect(wx, wy + wh * 0.56, ww, wh * 0.44);
        ctx.fillStyle = '#534f4a';
        for (let lv = 0; lv < 5; lv++) {
          ctx.fillRect(wx + ww + 1.5, wy + 4 + lv * 5, cellW * 0.11, 2.5);
        }
      }

      rCtx.fillStyle = '#1c1c1c';
      rCtx.fillRect(wx, wy, ww, wh);

      if (hash === 1 || hash === 4 || hash === 8 || hash === 9) {
        eCtx.fillStyle = hash % 2 === 0 ? '#ffe4b5' : '#ffd28a';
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

/**
 * 真实纵向沥青道路 PBR 贴图
 * 注意：道路带状网格 UV 中 u(X: 0..w) 横跨路宽，v(Y: 0..h) 沿道路前进方向延伸！
 * 因此所有车行道边线、中央黄线、分道虚线与轮胎压痕均须沿纵向 (Y 轴) 绘制。
 */
function createAsphaltRoadMaps(mode: 'arterial' | 'campus' | 'plain' | 'greenway'): {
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
    mode === 'greenway' ? '#8c3f35' : mode === 'campus' ? '#363c44' : '#2d3239';
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, w, h);

  // 真实玄武岩沥青骨料颗粒与法线微凹凸
  for (let i = 0; i < 12000; i++) {
    const gx = Math.random() * w;
    const gy = Math.random() * h;
    if (mode === 'greenway') {
      const delta = Math.floor(Math.random() * 24) - 12;
      ctx.fillStyle = `rgb(${140 + delta},${63 + Math.floor(delta * 0.5)},${53 + Math.floor(delta * 0.5)})`;
    } else {
      const v = (mode === 'campus' ? 44 : 36) + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    }
    ctx.fillRect(gx, gy, 2, 2);

    const nz = 118 + Math.floor(Math.random() * 22);
    nCtx.fillStyle = `rgb(${nz},${128},${252})`;
    nCtx.fillRect(gx, gy, 2, 2);
  }

  if (mode !== 'plain') {
    // 纵向轮胎轮迹抛光带（粗糙度略低 + 微深色泽）
    ctx.fillStyle = 'rgba(18, 22, 26, 0.12)';
    rCtx.fillStyle = '#828282';
    for (const ux of [0.24, 0.34, 0.66, 0.76]) {
      ctx.fillRect(w * ux - 14, 0, 28, h);
      rCtx.fillRect(w * ux - 14, 0, 28, h);
    }
    // 路侧排水沟轻微雨水沉积暗带
    const leftGutter = ctx.createLinearGradient(0, 0, 28, 0);
    leftGutter.addColorStop(0, 'rgba(15,18,20,0.28)');
    leftGutter.addColorStop(1, 'rgba(15,18,20,0)');
    ctx.fillStyle = leftGutter;
    ctx.fillRect(0, 0, 28, h);

    const rightGutter = ctx.createLinearGradient(w - 28, 0, w, 0);
    rightGutter.addColorStop(0, 'rgba(15,18,20,0)');
    rightGutter.addColorStop(1, 'rgba(15,18,20,0.28)');
    ctx.fillStyle = rightGutter;
    ctx.fillRect(w - 28, 0, 28, h);
  }

  if (mode === 'arterial') {
    // 市政主干道（中环西路/外环西路）：纵向白色实边线 + 纵向中央双黄实线 + 多车道纵向白虚线
    ctx.fillStyle = 'rgba(236, 240, 244, 0.84)';
    ctx.fillRect(18, 0, 5, h);
    ctx.fillRect(w - 23, 0, 5, h);

    ctx.fillStyle = 'rgba(226, 172, 56, 0.90)';
    ctx.fillRect(w * 0.5 - 7, 0, 4.5, h);
    ctx.fillRect(w * 0.5 + 2.5, 0, 4.5, h);

    ctx.strokeStyle = 'rgba(236, 240, 244, 0.72)';
    ctx.lineWidth = 4;
    ctx.setLineDash([42, 34]);
    for (const lx of [w * 0.19, w * 0.34, w * 0.66, w * 0.81]) {
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, h);
      ctx.stroke();
    }
  } else if (mode === 'campus') {
    // 广大校内林荫校道（广大路/红棉路/环校路）：两侧非机动车慢行白实线 + 中央单黄虚线
    ctx.fillStyle = 'rgba(236, 240, 244, 0.82)';
    ctx.fillRect(26, 0, 4.5, h);
    ctx.fillRect(w - 30.5, 0, 4.5, h);

    // 路侧慢行自行车道暗红微着色提示带
    ctx.fillStyle = 'rgba(148, 72, 60, 0.22)';
    ctx.fillRect(4, 0, 22, h);
    ctx.fillRect(w - 26, 0, 22, h);

    ctx.strokeStyle = 'rgba(226, 174, 62, 0.84)';
    ctx.lineWidth = 4.5;
    ctx.setLineDash([36, 32]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
  } else if (mode === 'greenway') {
    // 珠江外环滨江骑行绿道：两侧白边线 + 中央白色骑行分道虚线
    ctx.fillStyle = 'rgba(244, 246, 248, 0.85)';
    ctx.fillRect(14, 0, 5, h);
    ctx.fillRect(w - 19, 0, 5, h);

    ctx.strokeStyle = 'rgba(244, 246, 248, 0.80)';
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

/**
 * 热熔反光人行横道斑马线与停止线贴图
 */
function createCrosswalkMap(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#333941';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 4000; i++) {
    const v = 42 + Math.floor(Math.random() * 20);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // 前后机动车道停止线
  ctx.fillStyle = 'rgba(240, 244, 248, 0.88)';
  ctx.fillRect(18, 12, w - 36, 9);
  ctx.fillRect(18, h - 21, w - 36, 9);

  // 高对比度斑马线条纹
  const stripes = 11;
  const margin = 26;
  const span = w - margin * 2;
  const unit = span / (stripes * 2 - 1);
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = 'rgba(242, 245, 248, 0.90)';
    ctx.fillRect(margin + i * 2 * unit, 38, unit * 1.12, h - 76);
  }

  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createWaterNormalMap(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const nx = Math.sin(u * 6 + Math.cos(v * 4)) * 0.5 + Math.sin(u * 15 - v * 11) * 0.28;
      const ny = Math.cos(v * 7 + Math.sin(u * 5)) * 0.5 + Math.cos(v * 14 + u * 6) * 0.25;
      const i = (y * size + x) * 4;
      img.data[i] = Math.floor((nx * 0.24 + 0.5) * 255);
      img.data[i + 1] = Math.floor((ny * 0.24 + 0.5) * 255);
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  return tex;
}

function createCurtainWallMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#203340');
  g.addColorStop(0.5, '#294050');
  g.addColorStop(1, '#1b2b36');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  for (let r = 0; r < 8; r++) {
    ctx.fillStyle = 'rgba(10, 18, 24, 0.45)';
    ctx.fillRect(0, r * 64, 512, 11);
  }
  ctx.strokeStyle = 'rgba(175, 190, 204, 0.34)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(145, 165, 180, 0.24)';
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

function createFootballTurfMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3a683b' : '#427243';
    ctx.fillRect(0, (i * 1024) / 16, 512, 1024 / 16 + 1);
  }
  ctx.strokeStyle = 'rgba(244,247,244,0.86)';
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

  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createCourtMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#34586a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#3b6856';
  ctx.fillRect(18, 18, 220, 220);
  ctx.strokeStyle = 'rgba(245,248,250,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 212, 212);
  ctx.beginPath();
  ctx.moveTo(22, 128);
  ctx.lineTo(234, 128);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 128, 26, 0, Math.PI * 2);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function getArchitecturalPlaqueMaterial(
  title: string,
  subtitle = '',
  bgHex = '#2a3038',
  fgHex = '#f2ede2'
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
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, 502, 118);

  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 42px "Songti SC", "STSong", "PingFang SC", serif';
  ctx.fillText(title, 256, subtitle ? 50 : 66);

  if (subtitle) {
    ctx.font = '500 15px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = 'rgba(235,232,224,0.76)';
    ctx.fillText(subtitle, 256, 94);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.44, metalness: 0.22 });
  signCache.set(key, mat);
  return mat;
}

/**
 * 广州大学国标蓝白校道路名牌 + 校园地标导视牌材质（第一人称漫游与低空航拍高辨识度细节）
 */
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

  // 上半部深蓝国标路名牌 + 下半部米白广州大学校园导视区
  ctx.fillStyle = '#1b4b82';
  ctx.fillRect(0, 0, 512, 158);
  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(0, 158, 512, 98);

  // 广大绛红品牌色细装饰带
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
  const plaza = createStonePbrMaps('#cbc5ba', 'rgba(82,78,72,0.24)', 8, 8, 36);
  const sidewalk = createStonePbrMaps('#c0bab0', 'rgba(72,68,62,0.28)', 8, 12, 4);
  const curb = createStonePbrMaps('#d2cdc3', 'rgba(60,58,54,0.42)', 2, 8, 1);
  const brickWalk = createCampusBrickWalkwayMaps();
  const arterialRoad = createAsphaltRoadMaps('arterial');
  const campusRoad = createAsphaltRoadMaps('campus');
  const plainRoad = createAsphaltRoadMaps('plain');
  const greenwayRoad = createAsphaltRoadMaps('greenway');
  const crosswalkTex = createCrosswalkMap();
  const waterNorm = createWaterNormalMap();
  const lakeNorm = waterNorm.clone();
  lakeNorm.needsUpdate = true;
  lakeNorm.repeat.set(8, 8);

  const humPbr = createArchitecturalFacadePbr({
    wallHex: '#dcd7cd',
    spandrelHex: '#c8c2b6',
    trimHex: '#e8e4dc',
    cols: 8,
    rows: 5
  });
  humPbr.map.repeat.set(3, 1);
  humPbr.normalMap.repeat.set(3, 1);
  humPbr.roughnessMap.repeat.set(3, 1);
  humPbr.emissiveMap.repeat.set(3, 1);

  const sciPbr = createArchitecturalFacadePbr({
    wallHex: '#d3d8de',
    spandrelHex: '#bcc3cc',
    trimHex: '#e2e6ea',
    cols: 8,
    rows: 6
  });
  sciPbr.map.repeat.set(3, 1);
  sciPbr.normalMap.repeat.set(3, 1);
  sciPbr.roughnessMap.repeat.set(3, 1);
  sciPbr.emissiveMap.repeat.set(3, 1);

  const mod2024Pbr = createArchitecturalFacadePbr({
    wallHex: '#dfe3e8',
    spandrelHex: '#9d5344',
    trimHex: '#cfd5dc',
    cols: 10,
    rows: 7,
    isModernCurtain: true
  });
  mod2024Pbr.map.repeat.set(2, 1);
  mod2024Pbr.normalMap.repeat.set(2, 1);
  mod2024Pbr.roughnessMap.repeat.set(2, 1);
  mod2024Pbr.emissiveMap.repeat.set(2, 1);

  const dormWarmPbr = createArchitecturalFacadePbr({
    wallHex: '#e3ddd1',
    spandrelHex: '#ccc4b6',
    trimHex: '#efeae0',
    cols: 8,
    rows: 5,
    hasBalcony: true
  });
  dormWarmPbr.map.repeat.set(2, 1);
  dormWarmPbr.normalMap.repeat.set(2, 1);
  dormWarmPbr.roughnessMap.repeat.set(2, 1);
  dormWarmPbr.emissiveMap.repeat.set(2, 1);

  const dormCoolPbr = createArchitecturalFacadePbr({
    wallHex: '#dedcd4',
    spandrelHex: '#b8c0bc',
    trimHex: '#eaebe6',
    cols: 8,
    rows: 5,
    hasBalcony: true
  });
  dormCoolPbr.map.repeat.set(2, 1);
  dormCoolPbr.normalMap.repeat.set(2, 1);
  dormCoolPbr.roughnessMap.repeat.set(2, 1);
  dormCoolPbr.emissiveMap.repeat.set(2, 1);

  const adminPbr = createArchitecturalFacadePbr({
    wallHex: '#d8dbe0',
    spandrelHex: '#bfc5cd',
    trimHex: '#e6e9ed',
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
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: pbr.roughnessMap,
      roughness: 0.86,
      metalness: 0.08,
      emissive: new THREE.Color(0xffdfa8),
      emissiveMap: pbr.emissiveMap,
      emissiveIntensity: 0.02
    });

  const lib: PbrMaterialLibrary = {
    terrainLawn: new THREE.MeshStandardMaterial({
      map: grass.map,
      roughnessMap: grass.roughnessMap,
      roughness: 0.94,
      metalness: 0.0
    }),
    granitePlaza: new THREE.MeshStandardMaterial({
      map: plaza.map,
      normalMap: plaza.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughnessMap: plaza.roughnessMap,
      roughness: 0.78,
      metalness: 0.04
    }),
    sidewalkTile: new THREE.MeshStandardMaterial({
      map: sidewalk.map,
      normalMap: sidewalk.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: sidewalk.roughnessMap,
      roughness: 0.82,
      metalness: 0.02
    }),
    brickWalkway: new THREE.MeshStandardMaterial({
      map: brickWalk.map,
      normalMap: brickWalk.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: brickWalk.roughnessMap,
      roughness: 0.84,
      metalness: 0.02
    }),
    greenwayRedAsphalt: new THREE.MeshStandardMaterial({
      map: greenwayRoad.map,
      normalMap: greenwayRoad.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughnessMap: greenwayRoad.roughnessMap,
      roughness: 0.84,
      metalness: 0.03
    }),
    curbGranite: new THREE.MeshStandardMaterial({
      map: curb.map,
      normalMap: curb.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: curb.roughnessMap,
      roughness: 0.76,
      metalness: 0.04
    }),
    asphaltArterial: new THREE.MeshStandardMaterial({
      map: arterialRoad.map,
      normalMap: arterialRoad.normalMap,
      normalScale: new THREE.Vector2(0.26, 0.26),
      roughnessMap: arterialRoad.roughnessMap,
      roughness: 0.85,
      metalness: 0.04
    }),
    asphaltCampus: new THREE.MeshStandardMaterial({
      map: campusRoad.map,
      normalMap: campusRoad.normalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: campusRoad.roughnessMap,
      roughness: 0.87,
      metalness: 0.03
    }),
    asphaltPlain: new THREE.MeshStandardMaterial({
      map: plainRoad.map,
      normalMap: plainRoad.normalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: plainRoad.roughnessMap,
      roughness: 0.86,
      metalness: 0.03
    }),
    crosswalkMarking: new THREE.MeshStandardMaterial({
      map: crosswalkTex,
      roughness: 0.82,
      metalness: 0.03
    }),
    pearlRiverWater: new THREE.MeshPhysicalMaterial({
      color: 0x1d464d,
      normalMap: waterNorm,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughness: 0.09,
      metalness: 0.12,
      reflectivity: 0.94,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12
    }),
    lakeWater: new THREE.MeshPhysicalMaterial({
      color: 0x1e4e56,
      normalMap: lakeNorm,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.07,
      metalness: 0.1,
      reflectivity: 0.96,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08
    }),

    graniteLight: new THREE.MeshStandardMaterial({ color: 0xe1ddd4, roughness: 0.72, metalness: 0.05 }),
    graniteWarm: new THREE.MeshStandardMaterial({ color: 0xcfc8bc, roughness: 0.76, metalness: 0.04 }),
    terracottaCladding: new THREE.MeshStandardMaterial({ color: 0x995546, roughness: 0.74, metalness: 0.04 }),
    crimsonCorridor: new THREE.MeshStandardMaterial({ color: 0x882c2c, roughness: 0.62, metalness: 0.08 }),
    rawConcrete: new THREE.MeshStandardMaterial({ color: 0xb6b3ac, roughness: 0.86, metalness: 0.04 }),
    titaniumSilverRoof: new THREE.MeshStandardMaterial({ color: 0xd8dde3, roughness: 0.36, metalness: 0.52 }),
    structuralSteelDark: new THREE.MeshStandardMaterial({ color: 0x343d46, roughness: 0.42, metalness: 0.62 }),
    roofGardenLawn: new THREE.MeshStandardMaterial({ color: 0x4d6841, roughness: 0.92, metalness: 0.0 }),

    facadeHumanities: makeFacadeMat(humPbr),
    facadeScience: makeFacadeMat(sciPbr),
    facadeModern2024: makeFacadeMat(mod2024Pbr),
    facadeDormWarm: makeFacadeMat(dormWarmPbr),
    facadeDormCool: makeFacadeMat(dormCoolPbr),
    facadeAdmin: makeFacadeMat(adminPbr),

    curtainGlassCoated: new THREE.MeshPhysicalMaterial({
      map: createCurtainWallMap(),
      color: 0x8aa3b5,
      roughness: 0.1,
      metalness: 0.2,
      reflectivity: 0.95,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      emissive: new THREE.Color(0x1b3244),
      emissiveIntensity: 0.04
    }),
    balconyGlass: new THREE.MeshPhysicalMaterial({
      color: 0x9fb5c2,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.65
    }),
    lobbyWarmGlass: new THREE.MeshStandardMaterial({
      color: 0xd8ccb8,
      emissive: new THREE.Color(0xf6c376),
      emissiveIntensity: 0.12,
      roughness: 0.2,
      metalness: 0.22
    }),
    shopfrontLit: new THREE.MeshStandardMaterial({
      color: 0xe8dcc8,
      emissive: new THREE.Color(0xffca7a),
      emissiveIntensity: 0.18,
      roughness: 0.22,
      metalness: 0.18
    }),

    trackSyntheticRed: new THREE.MeshStandardMaterial({ color: 0x9b4539, roughness: 0.84, metalness: 0.02 }),
    footballTurf: new THREE.MeshStandardMaterial({ map: createFootballTurfMap(), roughness: 0.9, metalness: 0.0 }),
    basketballCourt: new THREE.MeshStandardMaterial({ map: createCourtMap(), roughness: 0.84, metalness: 0.02 }),
    swimmingPoolWater: new THREE.MeshPhysicalMaterial({
      color: 0x26829e,
      normalMap: lakeNorm,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 0.95
    }),
    teakTimber: new THREE.MeshStandardMaterial({ color: 0x78573c, roughness: 0.82, metalness: 0.02 }),
    streetLampEmissive: new THREE.MeshStandardMaterial({
      color: 0xfef9eb,
      emissive: new THREE.Color(0xfcd38d),
      emissiveIntensity: 0.15
    }),

    setWetness(wetFactor: number) {
      const w = THREE.MathUtils.clamp(wetFactor, 0, 1);
      lib.asphaltArterial.roughness = THREE.MathUtils.lerp(0.85, 0.22, w);
      lib.asphaltCampus.roughness = THREE.MathUtils.lerp(0.87, 0.24, w);
      lib.asphaltPlain.roughness = THREE.MathUtils.lerp(0.86, 0.23, w);
      lib.greenwayRedAsphalt.roughness = THREE.MathUtils.lerp(0.84, 0.24, w);
      lib.crosswalkMarking.roughness = THREE.MathUtils.lerp(0.82, 0.25, w);
      lib.granitePlaza.roughness = THREE.MathUtils.lerp(0.78, 0.2, w);
      lib.sidewalkTile.roughness = THREE.MathUtils.lerp(0.82, 0.26, w);
      lib.brickWalkway.roughness = THREE.MathUtils.lerp(0.84, 0.26, w);
      lib.curbGranite.roughness = THREE.MathUtils.lerp(0.76, 0.24, w);

      const darken = THREE.MathUtils.lerp(1.0, 0.76, w);
      lib.asphaltArterial.color.setScalar(darken);
      lib.asphaltCampus.color.setScalar(darken);
      lib.asphaltPlain.color.setScalar(darken);
      lib.greenwayRedAsphalt.color.setScalar(THREE.MathUtils.lerp(1.0, 0.8, w));
      lib.brickWalkway.color.setScalar(THREE.MathUtils.lerp(1.0, 0.82, w));
      lib.granitePlaza.color.setScalar(THREE.MathUtils.lerp(1.0, 0.84, w));
    },

    setNightIllumination(nightFactor: number) {
      const n = THREE.MathUtils.clamp(nightFactor, 0, 1);
      for (const f of [
        lib.facadeHumanities,
        lib.facadeScience,
        lib.facadeModern2024,
        lib.facadeDormWarm,
        lib.facadeDormCool,
        lib.facadeAdmin
      ]) {
        f.emissiveIntensity = THREE.MathUtils.lerp(0.02, 0.92, n);
      }
      lib.lobbyWarmGlass.emissiveIntensity = THREE.MathUtils.lerp(0.12, 1.35, n);
      lib.shopfrontLit.emissiveIntensity = THREE.MathUtils.lerp(0.18, 1.65, n);
      lib.curtainGlassCoated.emissiveIntensity = THREE.MathUtils.lerp(0.04, 0.38, n);
      lib.streetLampEmissive.emissiveIntensity = THREE.MathUtils.lerp(0.15, 2.8, n);
    }
  };

  return lib;
}
