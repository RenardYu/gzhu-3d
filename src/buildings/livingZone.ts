import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BUILDING_MAP, BuildingRecord } from '../data/buildingRegistry';
import {
  PbrMaterialLibrary,
  getArchitecturalPlaqueMaterial,
  getShopSignMaterial
} from '../materials/pbrLibrary';
import { CollisionWorld } from '../navigation/collisionWorld';
import { tagBuildingPickable } from './glbLoader';

function box(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

let cachedDormTileMat: THREE.MeshStandardMaterial | null = null;
let cachedCorridorWallMat: THREE.MeshStandardMaterial | null = null;
let cachedStainlessRailMat: THREE.MeshStandardMaterial | null = null;
let cachedSoffitWhiteMat: THREE.MeshStandardMaterial | null = null;
let cachedCourtyardCanopyGeo: THREE.BufferGeometry | null = null;
let cachedCourtyardCanopyMat: THREE.MeshStandardMaterial | null = null;
let cachedCourtyardTrunkMat: THREE.MeshStandardMaterial | null = null;

/**
 * 依据菊二宿舍楼实拍照片像素级还原：浅灰白竖向细条马赛克外墙瓷砖 PBR 材质
 */
function getDormVerticalStripTileMaterial(): THREE.MeshStandardMaterial {
  if (cachedDormTileMat) return cachedDormTileMat;

  const size = 512;
  const c = document.createElement('canvas');
  const n = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = n.width = r.width = size;
  c.height = n.height = r.height = size;
  const ctx = c.getContext('2d')!;
  const nCtx = n.getContext('2d')!;
  const rCtx = r.getContext('2d')!;

  ctx.fillStyle = '#d3d7d5';
  ctx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, size, size);

  // 实拍菊二宿舍楼特有的细密竖贴浅灰白条砖分格与微色差
  const cols = 64;
  const rows = 24;
  const cw = size / cols;
  const ch = size / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const sh = ((x * 31 + y * 47) % 15) - 7;
      ctx.fillStyle =
        sh >= 0 ? `rgba(255,255,255,${sh * 0.006})` : `rgba(30,38,40,${-sh * 0.007})`;
      ctx.fillRect(x * cw, y * ch, cw, ch);
    }
  }

  // 雨水轻微风化垂痕
  for (let i = 0; i < 4000; i++) {
    const a = Math.random() * 0.04;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(28,34,36,${a})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 3);
  }

  ctx.strokeStyle = 'rgba(72, 78, 76, 0.34)';
  ctx.lineWidth = 1.1;
  nCtx.strokeStyle = 'rgb(104, 104, 240)';
  nCtx.lineWidth = 1.3;
  for (let i = 0; i <= cols; i++) {
    const px = i * cw;
    for (const t of [ctx, nCtx]) {
      t.beginPath();
      t.moveTo(px, 0);
      t.lineTo(px, size);
      t.stroke();
    }
  }
  for (let j = 0; j <= rows; j++) {
    const py = j * ch;
    for (const t of [ctx, nCtx]) {
      t.beginPath();
      t.moveTo(0, py);
      t.lineTo(size, py);
      t.stroke();
    }
  }

  const wrap = (cv: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 2);
    tex.anisotropy = 8;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  cachedDormTileMat = new THREE.MeshStandardMaterial({
    map: wrap(c, true),
    normalMap: wrap(n, false),
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughnessMap: wrap(r, false),
    roughness: 0.68,
    metalness: 0.05
  });
  return cachedDormTileMat;
}

/**
 * 菊二宿舍楼实拍内廊后墙贴图：白瓷砖墙面 + 白色宿舍入户门 + 门顶方形小气窗 + 绿色发光“安全出口”指示牌 + 走廊暖白吸顶灯
 */
function getDormInnerCorridorWallMaterial(): THREE.MeshStandardMaterial {
  if (cachedCorridorWallMat) return cachedCorridorWallMat;

  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  const e = document.createElement('canvas');
  c.width = e.width = w;
  c.height = e.height = h;
  const ctx = c.getContext('2d')!;
  const eCtx = e.getContext('2d')!;

  ctx.fillStyle = '#c2c7c5';
  ctx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // 细瓷砖底纹
  ctx.strokeStyle = 'rgba(70,76,74,0.22)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // 走廊顶部阴影压暗渐变
  const topShade = ctx.createLinearGradient(0, 0, 0, 72);
  topShade.addColorStop(0, 'rgba(18,22,26,0.42)');
  topShade.addColorStop(1, 'rgba(18,22,26,0.0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, w, 72);

  // 6 间宿舍单元（每间含：白色入户门 + 门侧与门顶方形开启小高窗 + 局部绿色发光安全出口牌）
  const rooms = 6;
  const rw = w / rooms;
  for (let i = 0; i < rooms; i++) {
    const rx = i * rw;
    // 宿舍白色入户门
    ctx.fillStyle = '#dfe3e2';
    ctx.fillRect(rx + 14, 72, 30, 178);
    ctx.strokeStyle = '#7b8280';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx + 14, 72, 30, 178);

    // 门上通风百叶与观察小窗
    ctx.fillStyle = '#24323b';
    ctx.fillRect(rx + 21, 92, 16, 20);

    // 实拍菊二走廊标志性的门顶高处成对【白框深色方形上悬小气窗】
    for (const wx of [rx + 16, rx + 50, rx + 66]) {
      if (wx + 14 < rx + rw - 2) {
        ctx.fillStyle = '#eef2f2';
        ctx.fillRect(wx, 24, 15, 22);
        ctx.fillStyle = '#1b262e';
        ctx.fillRect(wx + 2.5, 26.5, 10, 17);
      }
    }

    // 走廊吸顶圆灯微光
    if (i % 2 === 0) {
      eCtx.fillStyle = '#fff3d6';
      eCtx.fillRect(rx + 36, 6, 14, 6);
    }
    // 实拍照片中醒目的走廊绿色发光【安全出口】LED 指示灯牌！
    if (i === 1 || i === 4) {
      ctx.fillStyle = '#10b981';
      ctx.fillRect(rx + 48, 66, 16, 8);
      eCtx.fillStyle = '#10f59b';
      eCtx.fillRect(rx + 48, 66, 16, 8);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 5);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;

  const emissiveMap = new THREE.CanvasTexture(e);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.repeat.set(2, 5);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  cachedCorridorWallMat = new THREE.MeshStandardMaterial({
    map,
    emissive: new THREE.Color(0xffffff),
    emissiveMap,
    emissiveIntensity: 0.65,
    roughness: 0.76,
    metalness: 0.06
  });
  return cachedCorridorWallMat;
}

function getStainlessSteelRailMaterial(): THREE.MeshStandardMaterial {
  if (!cachedStainlessRailMat) {
    cachedStainlessRailMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2e8,
      roughness: 0.18,
      metalness: 0.88,
      envMapIntensity: 1.05
    });
  }
  return cachedStainlessRailMat;
}

function getWhiteSoffitMaterial(): THREE.MeshStandardMaterial {
  if (!cachedSoffitWhiteMat) {
    cachedSoffitWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xeef1f0,
      roughness: 0.55,
      metalness: 0.04
    });
  }
  return cachedSoffitWhiteMat;
}

/**
 * 构建菊二 U 型内院中央标志性的高大亚热带乔木树冠（直达 4–5 楼走道高度，还原实拍图内院参天大树景观）
 */
function buildCourtyardTallTree(heightM: number): THREE.Group {
  if (!cachedCourtyardCanopyGeo) {
    const blobs: Array<[number, number, number, number]> = [
      [0, 0, 0, 4.4],
      [-2.4, -1.6, 1.4, 3.5],
      [2.5, -1.4, -1.2, 3.6],
      [0.4, -3.2, 1.8, 3.4],
      [-1.8, -3.4, -1.6, 3.2],
      [0.2, 2.3, -0.3, 3.1]
    ];
    const parts: THREE.BufferGeometry[] = [];
    for (const [cx, cy, cz, rad] of blobs) {
      const g = new THREE.IcosahedronGeometry(rad, 1);
      g.scale(1.05, 0.78, 1.05);
      g.translate(cx, cy, cz);
      parts.push(g);
    }
    cachedCourtyardCanopyGeo = mergeGeometries(parts, false)!;
    cachedCourtyardCanopyMat = new THREE.MeshStandardMaterial({
      color: 0x2d4c27,
      roughness: 0.88
    });
    cachedCourtyardTrunkMat = new THREE.MeshStandardMaterial({
      color: 0x4b3c30,
      roughness: 0.94
    });
  }

  const tree = new THREE.Group();
  const trunkH = heightM * 0.62;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.44, trunkH, 7),
    cachedCourtyardTrunkMat!
  );
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  tree.add(trunk);

  const crown = new THREE.Mesh(cachedCourtyardCanopyGeo!, cachedCourtyardCanopyMat!);
  crown.position.y = heightM - 2.6;
  crown.castShadow = true;
  crown.receiveShadow = true;
  tree.add(crown);
  return tree;
}

/**
 * 构建朝向 U 型内院的 5 层敞开式走廊【白瓷砖矮翻边 + 白色横向梁底装饰带 + 亮面五横杆不锈钢管栏杆】
 */
function addUInnerOpenCorridors(
  parent: THREE.Object3D,
  spanLen: number,
  cx: number,
  cz: number,
  rotY: number,
  floors: number,
  pilotisH: number,
  floorH: number
) {
  const tileMat = getDormVerticalStripTileMaterial();
  const whiteBandMat = getWhiteSoffitMaterial();
  const steelMat = getStainlessSteelRailMaterial();

  const corrGroup = new THREE.Group();
  corrGroup.position.set(cx, 0, cz);
  corrGroup.rotation.y = rotY;

  for (let f = 0; f < floors - 1; f++) {
    const fy = pilotisH + f * floorH;
    // 1. 走廊地面挑板与贴白条砖矮翻边梁 (实拍图走廊底部约 0.42m 瓷砖矮台)
    box(corrGroup, spanLen, 0.46, 0.34, 0, fy + 0.12, 0, tileMat);
    // 2. 走廊上方白色平滑梁底装饰横带（实拍菊二极具辨识度的白条带！）
    box(corrGroup, spanLen, 0.42, 0.38, 0, fy + floorH - 0.38, 0.02, whiteBandMat);
    // 3. 亮面不锈钢管主扶手 + 3道水平横杆（实拍近景特写的不锈钢横杆栏杆！）
    box(corrGroup, spanLen, 0.065, 0.065, 0, fy + 1.08, 0.04, steelMat);
    box(corrGroup, spanLen, 0.036, 0.036, 0, fy + 0.88, 0.04, steelMat);
    box(corrGroup, spanLen, 0.036, 0.036, 0, fy + 0.68, 0.04, steelMat);
    box(corrGroup, spanLen, 0.036, 0.036, 0, fy + 0.50, 0.04, steelMat);
  }

  // 不锈钢栏杆竖向立柱（合并跨层立柱控制 Draw Call）
  const totalCorrH = (floors - 1) * floorH - 0.5;
  const postStep = 3.4;
  for (let px = -spanLen * 0.46; px <= spanLen * 0.46; px += postStep) {
    box(corrGroup, 0.055, totalCorrH, 0.055, px, pilotisH + totalCorrH * 0.5 + 0.15, 0.05, steelMat);
  }

  parent.add(corrGroup);
}

/**
 * 1:1 真实广州大学经典 U 型围合内院学生宿舍楼（基于用户菊二宿舍楼实拍照片精确重构！）
 * 核心特征：
 * 1. U型三翼合院平面（总宽 52m × 进深 42m，围合出宽 27m × 深 29m 的生态内院）
 * 2. 全楼浅灰白竖向细条马赛克外墙砖 + 每层走廊上方白色横向梁底装饰带
 * 3. 朝向 U 型内院的 2–6F 敞开式单侧走道 + 亮面多横杆不锈钢管护栏 + 白色宿舍门/方形高气窗/绿色安全出口灯
 * 4. U 型开口两端对称拔高 2.8m 的方形楼梯/水箱塔楼 + 标志性大挑檐平顶帽板 + 侧面敞开楼梯间
 * 5. U 型内院种植直达 4–5 楼高度的茂密亚热带参天大树
 * 6. 屋顶女儿墙顶部避雷金属细栏杆 + 右翼屋顶不锈钢圆柱保温热水箱、排气管与通信基站天线杆
 * 7. 首层 3.6m 岭南全通透架空柱廊与“五室一站”社区玻璃房；U 型外侧立面设学生独立生活阳台与外挂空调机
 */
function buildGzhuUShapedDormBuilding(
  parent: THREE.Object3D,
  x: number,
  z: number,
  rotY: number,
  buildingCode: string,
  hasTelecomMast: boolean,
  outerFacadeMat: THREE.Material,
  pbr: PbrMaterialLibrary
) {
  const uBldg = new THREE.Group();
  uBldg.position.set(x, 0, z);
  uBldg.rotation.y = rotY;

  const tileMat = getDormVerticalStripTileMaterial();
  const corrWallMat = getDormInnerCorridorWallMaterial();
  const steelMat = getStainlessSteelRailMaterial();

  const totalW = 41.2;   // U型总宽（实拍校准内院紧凑比例）
  const totalD = 43.0;   // U型总进深
  const wingT = 12.0;    // 单翼进深（含外阳台+宿舍房间+内走道）
  const innerW = totalW - wingT * 2; // 内院净宽 17.2m（两侧五横杆不锈钢走廊在视野中对称收敛）
  const floors = 6;
  const pilotisH = 3.6;
  const floorH = 3.32;
  const upperH = (floors - 1) * floorH; // 16.6m
  const roofY = pilotisH + upperH;      // 20.2m
  const parapetH = 1.35;                // 屋顶实心白瓷砖女儿墙高

  // 0. 基底散水与 U 型内院花坛草地
  box(uBldg, totalW + 3.0, 0.22, totalD + 3.0, 0, 0.11, 0, pbr.sidewalkTile);
  box(uBldg, innerW - 2.6, 0.34, totalD - wingT - 5.0, 0, 0.22, 4.0, pbr.graniteWarm);
  box(uBldg, innerW - 3.8, 0.42, totalD - wingT - 6.4, 0, 0.28, 4.0, pbr.roofGardenLawn);

  // 1. 首层 3.6m 岭南通透架空层柱廊 + “五室一站”玻璃社区空间
  const leftWingX = -totalW * 0.5 + wingT * 0.5;
  const rightWingX = totalW * 0.5 - wingT * 0.5;
  const baseWingZ = -totalD * 0.5 + wingT * 0.5;

  for (let pz = -totalD * 0.44; pz <= totalD * 0.38; pz += 5.4) {
    box(uBldg, 0.72, pilotisH, 0.72, leftWingX - 4.2, pilotisH * 0.5, pz, tileMat);
    box(uBldg, 0.72, pilotisH, 0.72, leftWingX + 4.2, pilotisH * 0.5, pz, tileMat);
    box(uBldg, 0.72, pilotisH, 0.72, rightWingX - 4.2, pilotisH * 0.5, pz, tileMat);
    box(uBldg, 0.72, pilotisH, 0.72, rightWingX + 4.2, pilotisH * 0.5, pz, tileMat);
  }
  for (let px = -innerW * 0.42; px <= innerW * 0.42; px += 5.4) {
    box(uBldg, 0.72, pilotisH, 0.72, px, pilotisH * 0.5, baseWingZ - 4.2, tileMat);
    box(uBldg, 0.72, pilotisH, 0.72, px, pilotisH * 0.5, baseWingZ + 4.2, tileMat);
  }
  // 一楼架空层宿管门禁与“五室一站”暖光玻璃房
  box(uBldg, 13.0, pilotisH - 0.15, 8.8, 0, pilotisH * 0.5, baseWingZ, pbr.lobbyWarmGlass);
  box(uBldg, 8.2, pilotisH - 0.15, 11.0, leftWingX, pilotisH * 0.5, 2.0, pbr.graniteWarm);
  box(uBldg, 8.2, pilotisH - 0.15, 11.0, rightWingX, pilotisH * 0.5, 2.0, pbr.graniteWarm);

  // 2. U型三翼 2–6F 宿舍主体（外侧采用带阳台空调窗列的宿舍外立面，内侧后退 2.0m 形成敞开式内廊！）
  const sideWingLen = totalD - wingT - 5.6; // 留出开口端给拔高楼梯方塔
  const sideWingCenterZ = baseWingZ + wingT * 0.5 + sideWingLen * 0.5;
  const roomDepth = wingT - 2.0;

  // 左翼主体 + 内廊门窗墙 + 屋顶白条砖女儿墙
  box(uBldg, roomDepth, upperH, sideWingLen, leftWingX - 1.0, pilotisH + upperH * 0.5, sideWingCenterZ, outerFacadeMat);
  box(uBldg, 0.45, upperH, sideWingLen, leftWingX + roomDepth * 0.5 - 1.1, pilotisH + upperH * 0.5, sideWingCenterZ, corrWallMat);
  box(uBldg, wingT + 0.3, parapetH, sideWingLen + 0.4, leftWingX, roofY + parapetH * 0.5, sideWingCenterZ, tileMat);

  // 右翼主体 + 内廊门窗墙 + 屋顶白条砖女儿墙
  box(uBldg, roomDepth, upperH, sideWingLen, rightWingX + 1.0, pilotisH + upperH * 0.5, sideWingCenterZ, outerFacadeMat);
  box(uBldg, 0.45, upperH, sideWingLen, rightWingX - roomDepth * 0.5 + 1.1, pilotisH + upperH * 0.5, sideWingCenterZ, corrWallMat);
  box(uBldg, wingT + 0.3, parapetH, sideWingLen + 0.4, rightWingX, roofY + parapetH * 0.5, sideWingCenterZ, tileMat);

  // 底部横翼（连接翼，即实拍照片拍摄者站立的一侧！）
  box(uBldg, totalW, upperH, roomDepth, 0, pilotisH + upperH * 0.5, baseWingZ - 1.0, outerFacadeMat);
  box(uBldg, innerW + 0.6, upperH, 0.45, 0, pilotisH + upperH * 0.5, baseWingZ + roomDepth * 0.5 - 1.1, corrWallMat);
  box(uBldg, totalW + 0.4, parapetH, wingT + 0.3, 0, roofY + parapetH * 0.5, baseWingZ, tileMat);
  box(uBldg, 2.2, upperH + parapetH, wingT + 0.4, -totalW * 0.5 + 1.1, pilotisH + (upperH + parapetH) * 0.5, baseWingZ, tileMat);
  box(uBldg, 2.2, upperH + parapetH, wingT + 0.4, totalW * 0.5 - 1.1, pilotisH + (upperH + parapetH) * 0.5, baseWingZ, tileMat);

  // 3. 朝向 U 型内院的三面 2–6F 敞开走道与亮面五横杆不锈钢管栏杆
  const innerLeftX = leftWingX + wingT * 0.5 - 0.18;
  const innerRightX = rightWingX - wingT * 0.5 + 0.18;
  const innerBaseZ = baseWingZ + wingT * 0.5 - 0.18;

  addUInnerOpenCorridors(uBldg, sideWingLen, innerLeftX, sideWingCenterZ, Math.PI * 0.5, floors, pilotisH, floorH);
  addUInnerOpenCorridors(uBldg, sideWingLen, innerRightX, sideWingCenterZ, -Math.PI * 0.5, floors, pilotisH, floorH);
  addUInnerOpenCorridors(uBldg, innerW, 0, innerBaseZ, 0, floors, pilotisH, floorH);

  // 4. U 型开口端两座标志性【拔高无窗白条砖剪力墙方塔 + 大挑檐平顶帽板 + 内窄侧半敞开楼梯休息平台】
  const towerH = roofY + 3.45;
  const towerZ = totalD * 0.5 - 3.4;
  for (const side of [-1, 1]) {
    const tx = side * (innerW * 0.5 - 1.0);
    // 朝向内院一面为整洁无窗竖贴白条砖实墙（严格还原菊二实拍照片！）
    box(uBldg, 6.2, towerH, 6.8, tx, towerH * 0.5, towerZ, tileMat);
    // 塔顶标志性大挑檐平顶帽板
    box(uBldg, 7.6, 0.34, 8.2, tx, towerH + 0.17, towerZ, tileMat);
    // 塔顶避雷金属细栏杆
    box(uBldg, 7.3, 0.05, 0.05, tx, towerH + 0.56, towerZ - 3.85, pbr.structuralSteelDark);
    // 仅在画面右侧塔楼（-X侧）朝向缺口窄侧面退进半开敞楼梯间采光口与不锈钢横杆（严格对应实拍图右塔左侧楼梯细节！）
    if (side === -1) {
      box(uBldg, 1.4, towerH - 0.8, 2.2, tx + 3.6, (towerH - 0.8) * 0.5, towerZ - 1.6, tileMat);
      for (let f = 1; f < floors; f++) {
        const ly = f * floorH + 0.8;
        box(uBldg, 0.3, 1.9, 1.6, tx + 3.05, ly + 0.8, towerZ + 0.6, pbr.structuralSteelDark);
        box(uBldg, 0.36, 0.85, 1.5, tx + 3.12, ly + 0.25, towerZ + 0.6, steelMat);
      }
    }
    box(uBldg, wingT - 3.6, roofY + parapetH, 5.8, side * (totalW * 0.5 - (wingT - 3.6) * 0.5), (roofY + parapetH) * 0.5, towerZ, tileMat);
  }

  // 5. U 型外侧立面：独立学生生活阳台混凝土挑板、分户隔墙与外挂白色分体空调机
  for (let f = 0; f < floors - 1; f++) {
    const fy = pilotisH + f * floorH;
    box(uBldg, 1.35, 0.22, sideWingLen - 2, leftWingX - wingT * 0.5 - 0.5, fy + 0.11, sideWingCenterZ, tileMat);
    box(uBldg, 0.1, 0.96, sideWingLen - 2.4, leftWingX - wingT * 0.5 - 1.1, fy + 0.7, sideWingCenterZ, pbr.balconyGlass);

    box(uBldg, 1.35, 0.22, sideWingLen - 2, rightWingX + wingT * 0.5 + 0.5, fy + 0.11, sideWingCenterZ, tileMat);
    box(uBldg, 0.1, 0.96, sideWingLen - 2.4, rightWingX + wingT * 0.5 + 1.1, fy + 0.7, sideWingCenterZ, pbr.balconyGlass);

    box(uBldg, totalW - 6, 0.22, 1.35, 0, fy + 0.11, baseWingZ - wingT * 0.5 - 0.5, tileMat);
    box(uBldg, totalW - 6.4, 0.96, 0.1, 0, fy + 0.7, baseWingZ - wingT * 0.5 - 1.1, pbr.balconyGlass);
  }

  // 6. 屋顶真实细节（完全对应实拍图右侧屋顶：女儿墙避雷金属细栏杆 + 不锈钢圆柱保温热水箱 + 竖向排气管 + 通信基站天线桅杆）
  const topY = roofY + parapetH;
  box(uBldg, 0.06, 0.06, sideWingLen, innerLeftX, topY + 0.35, sideWingCenterZ, pbr.structuralSteelDark);
  box(uBldg, 0.06, 0.06, sideWingLen, innerRightX, topY + 0.35, sideWingCenterZ, pbr.structuralSteelDark);
  box(uBldg, innerW, 0.06, 0.06, 0, topY + 0.35, innerBaseZ, pbr.structuralSteelDark);

  const hotTank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.2, 14), steelMat);
  hotTank.rotation.z = Math.PI * 0.5;
  hotTank.position.set(leftWingX + 1.2, topY + 0.65, sideWingCenterZ - 2.5);
  hotTank.castShadow = true;
  uBldg.add(hotTank);

  const ventPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.4, 8), pbr.structuralSteelDark);
  ventPipe.position.set(leftWingX + 2.2, topY + 1.1, sideWingCenterZ + 2.8);
  uBldg.add(ventPipe);

  for (const sz of [-8, 0, 8]) {
    const panel = box(uBldg, 2.8, 0.12, 4.8, rightWingX - 1.0, topY + 0.4, sideWingCenterZ + sz, pbr.curtainGlassCoated);
    panel.rotation.z = 0.26;
  }

  if (hasTelecomMast) {
    const mastX = leftWingX + 1.5;
    const mastZ = towerZ - 5.5;
    const mastPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 4.8, 8), pbr.structuralSteelDark);
    mastPole.position.set(mastX, topY + 2.2, mastZ);
    uBldg.add(mastPole);
    for (let a = 0; a < 3; a++) {
      const ang = (a / 3) * Math.PI * 2;
      const sector = box(
        uBldg,
        0.24,
        1.55,
        0.16,
        mastX + Math.cos(ang) * 0.36,
        topY + 3.6,
        mastZ + Math.sin(ang) * 0.36,
        tileMat
      );
      sector.rotation.y = -ang;
    }
  }

  // 7. U 型合院内部种植 3 棵高大繁茂的岭南乔木（树冠高 16.5m 直抵 5 楼走廊，1:1 还原菊二实拍图窗外大树！）
  const t1 = buildCourtyardTallTree(17.2);
  t1.position.set(-2.2, 0.2, 6.5);
  uBldg.add(t1);

  const t2 = buildCourtyardTallTree(14.0);
  t2.position.set(4.5, 0.2, 11.2);
  t2.rotation.y = 1.4;
  uBldg.add(t2);

  const t3 = buildCourtyardTallTree(12.2);
  t3.position.set(-5.0, 0.2, -1.5);
  t3.rotation.y = 2.6;
  uBldg.add(t3);

  // 楼栋标识牌匾（菊苑1栋 / 菊苑2栋 等）
  const codePlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.75),
    getArchitecturalPlaqueMaterial(buildingCode, 'GZHU STUDENT RESIDENCE', '#243240', '#f6f1e6')
  );
  codePlaque.position.set(0, roofY + 0.68, baseWingZ - wingT * 0.5 - 0.25);
  codePlaque.rotation.y = Math.PI;
  uBldg.add(codePlaque);

  parent.add(uBldg);
}

/**
 * 2024 新建梅苑东侧 8 层现代高层学生公寓（四人间/二人间电梯公寓，区别于一期经典 6 层 U 型宿舍楼）
 */
function buildModern2024HighRiseDorm(
  parent: THREE.Object3D,
  x: number,
  z: number,
  buildingCode: string,
  pbr: PbrMaterialLibrary
) {
  const slab = new THREE.Group();
  slab.position.set(x, 0, z);
  const L = 56.0;
  const D = 16.4;
  const pilotisH = 3.8;
  const upperH = 7 * 3.35;
  const totalH = pilotisH + upperH;

  box(slab, L + 2.6, 0.24, D + 2.6, 0, 0.12, 0, pbr.sidewalkTile);
  for (let px = -24; px <= 24; px += 6.0) {
    box(slab, 0.72, pilotisH, 0.72, px, pilotisH * 0.5, 6.4, pbr.graniteWarm);
    box(slab, 0.72, pilotisH, 0.72, px, pilotisH * 0.5, -6.4, pbr.graniteWarm);
  }
  box(slab, 18.0, pilotisH - 0.2, 11.2, 0, pilotisH * 0.5, 0, pbr.lobbyWarmGlass);
  box(slab, L, upperH, D - 1.4, 0, pilotisH + upperH * 0.5, 0, pbr.facadeModern2024);
  box(slab, 3.2, totalH + 0.8, D + 0.5, -L * 0.5 + 1.6, (totalH + 0.8) * 0.5, 0, pbr.terracottaCladding);
  box(slab, 3.2, totalH + 0.8, D + 0.5, L * 0.5 - 1.6, (totalH + 0.8) * 0.5, 0, pbr.terracottaCladding);
  box(slab, 6.2, totalH + 2.2, D + 1.0, 0, (totalH + 2.2) * 0.5, 0, pbr.graniteLight);

  for (let f = 0; f < 7; f++) {
    const fy = pilotisH + f * 3.35;
    box(slab, L - 6.4, 0.24, 1.5, 0, fy + 0.12, D * 0.5, pbr.graniteLight);
    box(slab, L - 6.8, 0.98, 0.12, 0, fy + 0.72, D * 0.5 + 0.68, pbr.balconyGlass);
  }
  box(slab, L + 1.6, 0.72, D + 1.6, 0, totalH + 0.36, 0, pbr.titaniumSilverRoof);

  const codePlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 1.75),
    getArchitecturalPlaqueMaterial(buildingCode, '2024 NEW RESIDENCE', '#7a2426', '#f8fafc')
  );
  codePlaque.position.set(0, totalH - 1.0, D * 0.5 + 0.65);
  slab.add(codePlaque);
  parent.add(slab);
}

/**
 * 生活区三大独立食堂（兰苑饭堂72m×46m / 梅苑饭堂58m×38m / 菊苑饭堂58m×38m）
 */
function buildLivingCanteen(
  rec: BuildingRecord,
  accentMat: THREE.Material,
  specialtyTitle: string,
  specialtySub: string,
  signBgHex: string,
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const L = rec.dimensions.length;
  const W = rec.dimensions.width;
  const H = rec.dimensions.height;

  box(g, L + 12, 0.32, W + 14, 0, 0.16, 2, pbr.plazaInlayGranite);
  box(g, L - 3, 4.5, W - 1.6, 0, 2.4, 0, pbr.shopfrontLit);
  box(g, L, H - 4.5, W, 0, 4.5 + (H - 4.5) * 0.5, 0, pbr.graniteLight);
  box(g, L - 6, H - 6.2, W + 0.7, 0, 4.5 + (H - 4.5) * 0.5, 0, pbr.curtainGlassCoated);

  for (let gx = -L * 0.42; gx <= L * 0.42; gx += 6.2) {
    box(g, 0.82, H + 0.2, W + 1.3, gx, H * 0.5 + 0.1, 0, accentMat);
  }
  box(g, L + 2.4, 0.88, W + 2.4, 0, H + 0.44, 0, pbr.graniteWarm);

  // 屋顶厨房油烟净化机组与银色排烟风管
  box(g, L * 0.52, 2.1, 7.5, -4, H + 1.85, -W * 0.24, pbr.titaniumSilverRoof);
  box(g, L * 0.48, 0.85, 1.4, -4, H + 1.3, -W * 0.05, pbr.titaniumSilverRoof);
  for (let fx = -L * 0.2; fx <= L * 0.16; fx += 7.5) {
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 2.4, 12),
      pbr.structuralSteelDark
    );
    exhaust.position.set(fx, H + 2.0, -W * 0.24);
    g.add(exhaust);
  }

  box(g, L * 0.48, 0.38, 5.6, 0, 4.55, W * 0.5 + 2.8, pbr.structuralSteelDark);
  box(g, L * 0.46, 0.16, 5.2, 0, 4.8, W * 0.5 + 2.8, pbr.balconyGlass);
  box(g, L * 0.44, 0.32, 3.4, 0, 0.32, W * 0.5 + 1.8, pbr.graniteWarm);

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(12.2, 2.5),
    getArchitecturalPlaqueMaterial(rec.shortName, rec.englishName.toUpperCase(), signBgHex, '#f8fafc')
  );
  plaque.position.set(0, 6.35, W * 0.5 + 0.82);
  g.add(plaque);

  const specSign = new THREE.Mesh(
    new THREE.PlaneGeometry(10.6, 1.55),
    getShopSignMaterial(specialtyTitle, specialtySub, signBgHex, '#ffffff', '#ffd166')
  );
  specSign.position.set(-L * 0.28, 3.85, W * 0.5 + 0.42);
  g.add(specSign);

  return g;
}

/**
 * 广大商业中心（广大商中 128m × 92m 多街区围合步行商业综合体 + 南街角弧形玻璃KFC圆楼 + 露天内广场）
 */
function buildCommercialCenter(pbr: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  box(g, 134, 0.35, 96, 0, 0.17, 0, pbr.plazaInlayGranite);

  // 1. 北主街综合楼（二三层美食中心、三创营众创空间与影院 + 首层连续发光餐饮铺面）
  box(g, 118, 4.6, 24, 0, 2.5, -31, pbr.shopfrontLit);
  box(g, 120, 11.2, 25, 0, 10.4, -31, pbr.facadeAdmin);
  box(g, 56, 10.2, 25.8, 0, 10.4, -31, pbr.curtainGlassCoated);
  box(g, 18, 12.2, 25.6, -46, 10.8, -31, pbr.terracottaCladding);
  box(g, 18, 12.2, 25.6, 46, 10.8, -31, pbr.terracottaCladding);
  box(g, 122, 0.88, 26.4, 0, 16.4, -31, pbr.graniteWarm);
  box(g, 22, 2.2, 8.5, 32, 17.8, -32, pbr.structuralSteelDark);
  box(g, 16, 2.0, 7.5, -34, 17.7, -32, pbr.titaniumSilverRoof);

  const mallShops: Array<[string, string, string, number, number]> = [
    ['广大美食中心', '30+ 各地风味小吃 · 快餐 · 夜宵广场', '#9e2a2b', -32, 4.8],
    ['广大生活超市', 'CAMPUS SUPERMARKET · 日用百货鲜果', '#1d6f42', 0, 4.8],
    ['众创空间 · 影院', 'B区三创营路演中心 & 休闲影院KTV', '#1e3a5f', 32, 4.8]
  ];
  for (const [title, sub, bg, sx, sy] of mallShops) {
    const s = new THREE.Mesh(
      new THREE.PlaneGeometry(18.5, 2.2),
      getShopSignMaterial(title, sub, bg, '#ffffff', '#ffd166')
    );
    s.position.set(sx, sy, -18.2);
    g.add(s);
  }

  // 2. 西商业骑楼街翼 & 东商业骑楼街翼
  for (const side of [-1, 1]) {
    const wx = side * 46;
    box(g, 24, 4.5, 54, wx, 2.45, 6, pbr.shopfrontLit);
    box(g, 25.4, 8.6, 55, wx, 9.0, 6, pbr.terracottaCladding);
    box(g, 22, 6.8, 55.8, wx, 9.0, 6, pbr.facadeHumanities);
    box(g, 26.6, 0.78, 56.4, wx, 13.6, 6, pbr.graniteLight);
    box(g, 4.4, 0.45, 54, wx - side * 14, 4.8, 6, pbr.graniteLight);
    box(g, 0.14, 1.05, 54, wx - side * 16.1, 5.5, 6, pbr.balconyGlass);
    for (let pz = -18; pz <= 30; pz += 12) {
      box(g, 0.65, 4.6, 0.65, wx - side * 15.6, 2.4, pz, pbr.graniteWarm);
    }
  }

  const sideSigns: Array<[string, string, string, number, number, number]> = [
    ['瑞幸咖啡 luckin', '生椰拿铁 · 自习提神咖啡', '#17377a', -33.7, -8, Math.PI / 2],
    ['茶百道 ChaPanda', '鲜果茶饮 · 广大学子人气奶茶', '#1e56a0', -33.7, 14, Math.PI / 2],
    ['图文快印 · 书店', '毕业论文装订 · 教材文具数码', '#3d5a45', 33.7, -8, -Math.PI / 2],
    ['烧腊糖水 · 烘焙', '广式烧鹅饭 · 鲜奶西点面包', '#b5542c', 33.7, 14, -Math.PI / 2]
  ];
  for (const [title, sub, bg, sx, sz, ry] of sideSigns) {
    const sm = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 1.85),
      getShopSignMaterial(title, sub, bg, '#ffffff', '#f4d35e')
    );
    sm.position.set(sx, 4.2, sz);
    sm.rotation.y = ry;
    g.add(sm);
  }

  // 3. 南街角弧形玻璃转角楼（首层 A1028 肯德基 KFC）
  const cornerRotunda = new THREE.Mesh(
    new THREE.CylinderGeometry(14.5, 14.5, 14.8, 28),
    pbr.curtainGlassCoated
  );
  cornerRotunda.position.set(-44, 7.6, 33);
  cornerRotunda.castShadow = true;
  g.add(cornerRotunda);
  const kfcBand = new THREE.Mesh(
    new THREE.CylinderGeometry(14.85, 14.85, 1.65, 28),
    new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.36 })
  );
  kfcBand.position.set(-44, 4.85, 33);
  g.add(kfcBand);
  const kfcSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 2.0),
    getShopSignMaterial('KFC 肯德基', '广大商业中心 A1028 餐厅', '#c8102e', '#ffffff', '#ffffff')
  );
  kfcSign.position.set(-40.5, 5.0, 47.6);
  kfcSign.rotation.y = 0.22;
  g.add(kfcSign);

  const cornerCap = new THREE.Mesh(
    new THREE.CylinderGeometry(15.5, 15.5, 0.95, 28),
    pbr.titaniumSilverRoof
  );
  cornerCap.position.set(-44, 15.35, 33);
  g.add(cornerCap);

  // 4. 二层连廊桥、绿岛花坛与商业内街露天遮阳伞餐桌椅
  box(g, 66, 0.65, 5.5, 0, 5.2, 4, pbr.titaniumSilverRoof);
  box(g, 66, 1.15, 0.14, 0, 6.1, 6.65, pbr.balconyGlass);
  box(g, 66, 1.15, 0.14, 0, 6.1, 1.35, pbr.balconyGlass);

  const island = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10.2, 0.7, 28), pbr.graniteWarm);
  island.position.set(0, 0.6, 19);
  g.add(island);
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 0.78, 28), pbr.hedgeFoliage);
  lawn.position.set(0, 0.66, 19);
  g.add(lawn);

  const parasolColors = [0xb83232, 0x2a6f4e, 0xd4a359, 0x26547c];
  const cafeCoords: Array<[number, number, number]> = [
    [-20, -10, 0],
    [-20, -2, 2],
    [20, -10, 1],
    [20, -2, 3],
    [-19, 26, 0],
    [-19, 34, 1],
    [19, 22, 2],
    [19, 30, 3]
  ];
  for (const [cx, cz, ci] of cafeCoords) {
    const pMat = new THREE.MeshStandardMaterial({ color: parasolColors[ci], roughness: 0.68 });
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 12), pbr.graniteLight);
    table.position.set(cx, 0.95, cz);
    g.add(table);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.45, 8), pbr.structuralSteelDark);
    pole.position.set(cx, 1.4, cz);
    g.add(pole);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.15, 0.75, 10), pMat);
    canopy.position.set(cx, 2.75, cz);
    canopy.castShadow = true;
    g.add(canopy);
  }

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(19, 3.7),
    getArchitecturalPlaqueMaterial('广大商业中心', 'GUANGZHOU UNIVERSITY COMMERCIAL PLAZA', '#7a2426', '#f8fafc')
  );
  sign.position.set(0, 14.3, -17.85);
  g.add(sign);

  return g;
}

export function buildLivingZone(
  root: THREE.Group,
  pbr: PbrMaterialLibrary,
  collisions: CollisionWorld,
  pickables: THREE.Object3D[],
  lods: THREE.LOD[]
) {
  const mount = (id: string, high: THREE.Object3D, addWholeBoxCollider = true) => {
    const rec = BUILDING_MAP.get(id);
    if (!rec) return;
    const lod = new THREE.LOD();
    lod.position.set(rec.meterPos.x, 0, rec.meterPos.z);
    lod.rotation.y = rec.rotationY;
    lod.addLevel(high, 0);

    const proxy = new THREE.Group();
    box(
      proxy,
      rec.dimensions.length * 0.9,
      rec.dimensions.height * 0.85,
      rec.dimensions.width * 0.88,
      0,
      rec.dimensions.height * 0.42,
      0,
      pbr.graniteWarm
    );
    lod.addLevel(proxy, 1200);

    tagBuildingPickable(lod, id, pickables);
    root.add(lod);
    lods.push(lod);

    if (addWholeBoxCollider) {
      collisions.addBoxCollider(
        rec.meterPos.x,
        rec.meterPos.z,
        rec.dimensions.length * 0.9,
        rec.dimensions.width * 0.86,
        rec.rotationY,
        rec.dimensions.height
      );
    }
  };

  // 1. 广大商业中心
  const commRec = BUILDING_MAP.get('commercial-center')!;
  mount('commercial-center', buildCommercialCenter(pbr), false);
  collisions.addBoxCollider(commRec.meterPos.x, commRec.meterPos.z - 28, 118, 25, commRec.rotationY, 17);

  // 2. 菊苑学生宿舍区（依据菊二实拍图重构为 4 组 1:1 真实 U 型围合内院宿舍楼，U 口两两对望，透过拔高楼梯双塔可见对面宿舍与内院参天大树！）
  const juyuanG = new THREE.Group();
  box(juyuanG, 152, 0.16, 122, -2, 0.08, 0, pbr.sidewalkTile);
  box(juyuanG, 146, 0.19, 8.5, -2, 0.1, 0, pbr.brickWalkway);
  box(juyuanG, 8.5, 0.19, 116, -2, 0.1, 0, pbr.brickWalkway);
  const juyuanUBlocks: Array<[number, number, number, string, boolean]> = [
    [-39, -31, 0, '菊苑 1栋 (菊一)', false],
    [35, -31, 0, '菊苑 2栋 (菊二)', true],
    [-39, 31, Math.PI, '菊苑 3栋 (菊三)', true],
    [35, 31, Math.PI, '菊苑 4栋 (菊四)', false]
  ];
  for (const [ox, oz, ry, code, mast] of juyuanUBlocks) {
    buildGzhuUShapedDormBuilding(juyuanG, ox, oz, ry, code, mast, pbr.facadeDormCool, pbr);
  }
  mount('juyuan-dorms', juyuanG, false);

  // 3. 竹苑学生宿舍区（4 组经典 U 型合院学生公寓，含竹苑 3 栋 B13 架空层，U 口朝向中央庭院绿道）
  const zhuyuanG = new THREE.Group();
  box(zhuyuanG, 146, 0.16, 112, -2, 0.08, 0, pbr.sidewalkTile);
  box(zhuyuanG, 140, 0.19, 8.2, -2, 0.1, 0, pbr.brickWalkway);
  box(zhuyuanG, 8.2, 0.19, 106, -2, 0.1, 0, pbr.brickWalkway);
  const zhuyuanUBlocks: Array<[number, number, number, string, boolean]> = [
    [-37, -29, 0, '竹苑 1栋 (B11)', false],
    [34, -29, 0, '竹苑 2栋 (B12)', true],
    [-37, 29, Math.PI, '竹苑 3栋 (B13)', false],
    [34, 29, Math.PI, '竹苑 4栋 (B14)', true]
  ];
  for (const [ox, oz, ry, code, mast] of zhuyuanUBlocks) {
    buildGzhuUShapedDormBuilding(zhuyuanG, ox, oz, ry, code, mast, pbr.facadeDormCool, pbr);
  }
  mount('zhuyuan-dorms', zhuyuanG, false);

  // 4. 兰苑学生宿舍区 & 榕轩公寓组团（4 组经典 U 型合院学生公寓，围合中央林荫步道）
  const lanyuanG = new THREE.Group();
  box(lanyuanG, 156, 0.16, 122, -2, 0.08, 0, pbr.sidewalkTile);
  box(lanyuanG, 148, 0.19, 8.5, -2, 0.1, 0, pbr.brickWalkway);
  box(lanyuanG, 8.5, 0.19, 116, -2, 0.1, 0, pbr.brickWalkway);
  const lanyuanUBlocks: Array<[number, number, number, string, boolean]> = [
    [-39, -31, 0, '兰苑 1栋 (B9)', true],
    [35, -31, 0, '兰苑 2栋 (B10)', false],
    [-39, 31, Math.PI, '兰苑 3栋 (B7)', false],
    [35, 31, Math.PI, '兰苑 5栋 · 榕轩', true]
  ];
  for (const [ox, oz, ry, code, mast] of lanyuanUBlocks) {
    buildGzhuUShapedDormBuilding(lanyuanG, ox, oz, ry, code, mast, pbr.facadeDormCool, pbr);
  }
  mount('lanyuan-dorms', lanyuanG, false);

  // 5. 梅苑学生宿舍区（西侧 2 组一期经典 6 层 U 型白条砖合院宿舍 + 东侧 3 栋 2024 新建 8 层现代高层公寓，真实展现新老两代宿舍天际线对比！）
  const meiyuanG = new THREE.Group();
  box(meiyuanG, 164, 0.16, 122, 0, 0.08, 0, pbr.sidewalkTile);
  box(meiyuanG, 156, 0.19, 8.5, 0, 0.1, 0, pbr.brickWalkway);
  buildGzhuUShapedDormBuilding(meiyuanG, -42, -31, 0, '梅苑 2栋 (宿管中心)', true, pbr.facadeDormCool, pbr);
  buildGzhuUShapedDormBuilding(meiyuanG, -42, 31, Math.PI, '梅苑 10栋', false, pbr.facadeDormCool, pbr);
  buildModern2024HighRiseDorm(meiyuanG, 38, -40, '梅苑 新1栋 (8F)', pbr);
  buildModern2024HighRiseDorm(meiyuanG, 38, 0, '梅苑 新2栋 (8F)', pbr);
  buildModern2024HighRiseDorm(meiyuanG, 38, 40, '梅苑 新3栋 (8F)', pbr);
  mount('meiyuan-dorms', meiyuanG, false);

  // 6. 兰苑、菊苑、梅苑三大独立食堂
  mount(
    'lanyuan-canteen',
    buildLivingCanteen(
      BUILDING_MAP.get('lanyuan-canteen')!,
      pbr.structuralSteelDark,
      '兰苑特色风味 · 汤粉面档',
      '广大规模最大食堂 · 9大风味窗口 · 深夜食堂',
      '#1e463c',
      pbr
    )
  );
  mount(
    'juyuan-canteen',
    buildLivingCanteen(
      BUILDING_MAP.get('juyuan-canteen')!,
      pbr.terracottaCladding,
      '原盅药膳炖汤 · 三楼清真餐厅',
      '白切鸡 · 老火炖品 · 新疆风味大盘菜',
      '#8a3b2c',
      pbr
    )
  );
  mount(
    'meiyuan-canteen',
    buildLivingCanteen(
      BUILDING_MAP.get('meiyuan-canteen')!,
      pbr.crimsonCorridor,
      '梅苑广式糖水 · 现磨豆浆',
      '二楼糖水宵夜胜地 · 一楼原磨五谷热饮',
      '#7d2432',
      pbr
    )
  );

  // 7. 广州大学门诊部 / 校医室
  const clinicG = new THREE.Group();
  const medCrossMat = new THREE.MeshStandardMaterial({
    color: 0xc92a2a,
    emissive: 0x5c1010,
    emissiveIntensity: 0.28,
    roughness: 0.38
  });
  const medTealMat = new THREE.MeshStandardMaterial({
    color: 0x2f6b78,
    roughness: 0.45,
    metalness: 0.15
  });

  box(clinicG, 48, 0.26, 31, 0, 0.13, 0, pbr.granitePlaza);
  box(clinicG, 26, 16.6, 15.2, -7, 8.3, -1, pbr.facadeAdmin);
  box(clinicG, 26.6, 0.52, 15.8, -7, 4.4, -1, medTealMat);
  box(clinicG, 26.6, 0.65, 15.8, -7, 16.85, -1, pbr.graniteLight);
  box(clinicG, 16, 13.6, 16.4, 13, 6.8, 0.5, pbr.facadeModern2024);
  box(clinicG, 16.5, 0.58, 17.0, 13, 13.85, 0.5, pbr.graniteLight);
  box(clinicG, 6.8, 13.2, 13.8, 2, 6.7, -0.5, pbr.curtainGlassCoated);

  box(clinicG, 11.5, 0.36, 5.2, -7, 4.25, 9.2, pbr.titaniumSilverRoof);
  for (const px of [-11.8, -2.2]) {
    box(clinicG, 0.35, 4.1, 0.35, px, 2.1, 11.3, pbr.structuralSteelDark);
  }
  const ramp = box(clinicG, 6.5, 0.24, 2.2, -15.5, 0.2, 8.2, pbr.sidewalkTile);
  ramp.rotation.z = 0.04;

  box(clinicG, 5.2, 3.8, 1.1, -7, 18.8, 6.2, pbr.graniteLight);
  box(clinicG, 2.5, 0.72, 1.32, -7, 18.9, 6.2, medCrossMat);
  box(clinicG, 0.72, 2.5, 1.32, -7, 18.9, 6.2, medCrossMat);
  box(clinicG, 1.9, 0.55, 0.3, 13, 10.8, 8.75, medCrossMat);
  box(clinicG, 0.55, 1.9, 0.3, 13, 10.8, 8.75, medCrossMat);

  const clinicSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 2.2),
    getArchitecturalPlaqueMaterial('广州大学门诊部（校医室）', 'GZHU CAMPUS CLINIC & HOSPITAL', '#1f5460', '#f8fafc')
  );
  clinicSign.position.set(-7, 5.7, 6.72);
  clinicG.add(clinicSign);

  const amb = new THREE.Group();
  amb.position.set(12.5, 0.26, 10.8);
  amb.rotation.y = 0.22;
  const ambWhite = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.3 });
  const ambBlueLight = new THREE.MeshStandardMaterial({
    color: 0x1d6fa5,
    emissive: 0x1d6fa5,
    emissiveIntensity: 0.55
  });
  box(amb, 2.0, 1.85, 5.1, 0, 1.25, 0, ambWhite);
  box(amb, 2.04, 0.24, 5.14, 0, 1.08, 0, medCrossMat);
  box(amb, 1.86, 0.68, 1.4, 0, 1.62, 1.92, pbr.curtainGlassCoated);
  box(amb, 1.1, 0.16, 0.36, 0, 2.25, 1.4, ambBlueLight);
  clinicG.add(amb);

  mount('campus-clinic', clinicG);

  // 8. 生活区北驿站 & 中驿站
  const expG = new THREE.Group();
  const parcelYellowMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.45 });
  const parcelBlueMat = new THREE.MeshStandardMaterial({ color: 0x1e5688, roughness: 0.48 });
  box(expG, 46, 0.22, 26, 0, 0.11, 0, pbr.sidewalkTile);
  box(expG, 24, 5.8, 12, -8, 2.9, 2, pbr.facadeModern2024);
  box(expG, 24.8, 0.45, 12.8, -8, 5.95, 2, pbr.titaniumSilverRoof);
  box(expG, 15, 5.4, 11, 13, 2.7, 2, pbr.graniteLight);
  box(expG, 15.6, 0.42, 11.6, 13, 5.55, 2, pbr.titaniumSilverRoof);
  box(expG, 41, 0.28, 5.6, 1, 4.15, -6.6, parcelBlueMat);
  for (let lx = -17; lx <= 19; lx += 6) {
    box(expG, 4.6, 2.2, 0.85, lx, 1.3, -4.4, lx % 12 === 0 ? parcelYellowMat : parcelBlueMat);
    box(expG, 0.16, 4.0, 0.16, lx, 2.1, -9.1, pbr.structuralSteelDark);
  }
  const expSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 2.1),
    getShopSignMaterial('生活区快递服务中心', '北驿站 · 中驿站 · 智能自助取件长廊', '#1e4b7a', '#ffffff', '#ffd166')
  );
  expSign.position.set(-8, 4.8, -4.15);
  expSign.rotation.y = Math.PI;
  expG.add(expSign);
  mount('parcel-stations', expG);
}
