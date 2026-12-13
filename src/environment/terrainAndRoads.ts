import * as THREE from 'three';
import { BUILDING_MAP, BUILDING_REGISTRY, TEACHING_AXIS_ANGLE } from '../data/buildingRegistry';
import {
  CAMPUS_BUS_STOPS,
  CAMPUS_CROSSWALKS,
  CAMPUS_FIRE_LANES,
  CAMPUS_ROAD_SIGNS,
  CAMPUS_ROADS,
  CAMPUS_SPEED_BUMPS,
  getBuildingEntryPoint,
  RoadPolyline
} from '../data/roadNetwork';
import {
  getArchitecturalPlaqueMaterial,
  getCampusRoadSignMaterial,
  PbrMaterialLibrary
} from '../materials/pbrLibrary';
import { CollisionWorld } from '../navigation/collisionWorld';
import { tagBuildingPickable } from '../buildings/glbLoader';

export interface AnimatedSwan {
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
}

export interface MovingTraffic {
  mesh: THREE.Group;
  path: THREE.CatmullRomCurve3;
  t: number;
  speedT: number;
  laneOffset: number;
}

export interface SampledCarriageway {
  id: string;
  halfWidth: number;
  samples: Array<[number, number]>;
}

/**
 * 合益围涌 1390m 真实“明涌+地下暗涵”水系主干坐标（与 public/geo/waterways.geojson 严格同源）
 * - 明涌段（菊兰溪）：星光下道 -> 菊二宿舍/菊苑饭堂东后方与兰苑之间 -> 菊苑饭堂东南暗涵入地口 [368, -202]
 * - 地下暗涵段：沿菊苑饭堂南 -> 广大商业中心北侧（大学城广大路正下方） -> 横穿中环西路地下 -> 至善湖北湾出水口 [-106, -126]
 */
export const HEYIWEI_UPSTREAM_PTS: Array<[number, number]> = [
  [558, -424],
  [496, -384],
  [446, -344],
  [412, -304],
  [388, -268], // 菊二宿舍与菊苑饭堂正后方，东岸隔菊兰步桥正对兰苑1栋(7-11)！
  [377, -226],
  [368, -202]  // 菊苑饭堂东南青石暗涵洞口（在此转入广大路地下箱涵，外层100%完整展示广大路！）
];

export const HEYIWEI_CULVERT_PTS: Array<[number, number]> = [
  [368, -202],
  [348, -175],
  [296, -167],
  [218, -145],
  [146, -118],
  [32, -132],
  [-106, -126]
];

export const HEYIWEI_TEACHING_INLET_PTS: Array<[number, number]> = [
  [-106, -126],
  [-113, -123],
  [-117.6, -120.5]
];

export const HEYIWEI_WEST_OUTFALL_PTS: Array<[number, number]> = [
  [-138, -8],
  [-164, -10],
  [-218, -28],
  [-272, -48],
  [-332, -64],
  [-402, -64],
  [-482, -66],
  [-518, -68]
];

function distToPolylineSamples(px: number, pz: number, samples: Array<[number, number]>): number {
  let bestSq = Infinity;
  for (let i = 0; i < samples.length - 1; i++) {
    const [ax, az] = samples[i];
    const [bx, bz] = samples[i + 1];
    const vx = bx - ax;
    const vz = bz - az;
    const wx = px - ax;
    const wz = pz - az;
    const lenSq = vx * vx + vz * vz;
    let t = lenSq > 1e-4 ? (wx * vx + wz * vz) / lenSq : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const dx = px - (ax + t * vx);
    const dz = pz - (az + t * vz);
    const dSq = dx * dx + dz * dz;
    if (dSq < bestSq) bestSq = dSq;
  }
  return Math.sqrt(bestSq);
}

/**
 * 对任意非凸多边形（如 21 湾至善湖）进行自适应三角形长边细分，并按顶点到真实岸线的欧氏距离写入
 * “近岸浅水蓝青 (#348ba6) -> 中水天空蔚蓝 (#1d689c) -> 湖心深邃宝蓝 (#0e4372)” 顶点颜色与 16m 世界尺度水波 UV！
 */
function createShoreGradatedLakeWaterGeometry(
  innerPts2D: Array<THREE.Vector2>,
  shorePtsXZ: Array<[number, number]>,
  worldOriginX: number,
  worldOriginZ: number,
  maxEdgeMeters = 5.6
): THREE.BufferGeometry {
  const shape = new THREE.Shape(innerPts2D);
  shape.closePath();
  const baseGeo = new THREE.ShapeGeometry(shape, 48);
  baseGeo.rotateX(-Math.PI / 2);

  const nonIdx = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo;
  const srcPos = nonIdx.attributes.position;
  let tris: Array<[number, number, number, number, number, number]> = [];
  for (let i = 0; i < srcPos.count; i += 3) {
    tris.push([
      srcPos.getX(i), srcPos.getZ(i),
      srcPos.getX(i + 1), srcPos.getZ(i + 1),
      srcPos.getX(i + 2), srcPos.getZ(i + 2)
    ]);
  }
  baseGeo.dispose();
  if (nonIdx !== baseGeo) nonIdx.dispose();

  // 5 轮最长边二分细分，为湖心与各水湾生成均匀内部顶点，使岸线水深渐变完全贴合非规则湖岸！
  const maxSq = maxEdgeMeters * maxEdgeMeters;
  for (let pass = 0; pass < 5; pass++) {
    const nextTris: Array<[number, number, number, number, number, number]> = [];
    let splitAny = false;
    for (const tri of tris) {
      const [ax, az, bx, bz, cx, cz] = tri;
      const dab = (ax - bx) * (ax - bx) + (az - bz) * (az - bz);
      const dbc = (bx - cx) * (bx - cx) + (bz - cz) * (bz - cz);
      const dca = (cx - ax) * (cx - ax) + (cz - az) * (cz - az);
      if (dab >= dbc && dab >= dca && dab > maxSq) {
        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        nextTris.push([ax, az, mx, mz, cx, cz], [mx, mz, bx, bz, cx, cz]);
        splitAny = true;
      } else if (dbc >= dab && dbc >= dca && dbc > maxSq) {
        const mx = (bx + cx) * 0.5;
        const mz = (bz + cz) * 0.5;
        nextTris.push([bx, bz, mx, mz, ax, az], [mx, mz, cx, cz, ax, az]);
        splitAny = true;
      } else if (dca > maxSq) {
        const mx = (cx + ax) * 0.5;
        const mz = (cz + az) * 0.5;
        nextTris.push([cx, cz, mx, mz, bx, bz], [mx, mz, ax, az, bx, bz]);
        splitAny = true;
      } else {
        nextTris.push(tri);
      }
    }
    tris = nextTris;
    if (!splitAny) break;
  }

  const vCount = tris.length * 3;
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const colors = new Float32Array(vCount * 3);

  const cShallow = new THREE.Color(0x338ca8); // 近岸清透浅水蓝绿
  const cMidShallow = new THREE.Color(0x2174a8); // 晴空反射蔚蓝
  const cMidDeep = new THREE.Color(0x165a90); // 湖中深蔚蓝
  const cDeep = new THREE.Color(0x0d4270); // 湖心深邃宝蓝
  const tmp = new THREE.Color();

  let ptr = 0;
  for (const [ax, az, bx, bz, cx, cz] of tris) {
    for (const [vx, vz] of [
      [ax, az],
      [bx, bz],
      [cx, cz]
    ]) {
      const d = distToPolylineSamples(vx, vz, shorePtsXZ);
      if (d < 3.2) {
        tmp.lerpColors(cShallow, cMidShallow, d / 3.2);
      } else if (d < 9.5) {
        tmp.lerpColors(cMidShallow, cMidDeep, (d - 3.2) / 6.3);
      } else {
        tmp.lerpColors(cMidDeep, cDeep, Math.min(1, (d - 9.5) / 10.0));
      }

      positions[ptr * 3] = vx;
      positions[ptr * 3 + 1] = 0;
      positions[ptr * 3 + 2] = vz;

      normals[ptr * 3] = 0;
      normals[ptr * 3 + 1] = 1;
      normals[ptr * 3 + 2] = 0;

      uvs[ptr * 2] = (worldOriginX + vx) / 16.0;
      uvs[ptr * 2 + 1] = (worldOriginZ + vz) / 16.0;

      colors[ptr * 3] = tmp.r;
      colors[ptr * 3 + 1] = tmp.g;
      colors[ptr * 3 + 2] = tmp.b;
      ptr++;
    }
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return out;
}

/**
 * 构建横向 5 节点岸浅中深的连续弯曲河涌水体网格（用于合益围涌全线，两岸浅蓝青平滑过渡到河心蔚蓝深水！）
 */
function isUnderAnyRoadSurface(
  px: number,
  pz: number,
  carriageways?: SampledCarriageway[],
  extraMargin = 3.8
): boolean {
  if (!carriageways || carriageways.length === 0) return false;
  for (const cw of carriageways) {
    if (cw.id === 'julan-footbridge-connector') continue;
    if (distToPolylineSamples(px, pz, cw.samples) < cw.halfWidth + extraMargin) {
      return true;
    }
  }
  return false;
}

function createStreamWaterRibbonGeometry(
  pts2d: Array<[number, number]>,
  waterWidth: number,
  yWater: number,
  carriageways?: SampledCarriageway[]
): { geo: THREE.BufferGeometry; curve: THREE.CatmullRomCurve3 } {
  const curve = new THREE.CatmullRomCurve3(
    pts2d.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.26
  );
  const totalLen = curve.getLength();
  const divs = Math.max(28, Math.ceil(totalLen / 2.6));

  const offsets = [-0.5, -0.28, 0.0, 0.28, 0.5];
  const colBank = new THREE.Color(0x368da6);
  const colMid = new THREE.Color(0x2173a4);
  const colCenter = new THREE.Color(0x135386);
  const stripColors = [colBank, colMid, colCenter, colMid, colBank];

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= divs; i++) {
    const u = i / divs;
    const pt = curve.getPoint(u);
    const tan = curve.getTangent(u).setY(0).normalize();
    const nx = -tan.z;
    const nz = tan.x;
    // 【路面绝对优先外层展示】：凡河涌穿越任何车行道/步道下方，水体自动潜入路面以下 y=-0.18m！
    const underRoad = isUnderAnyRoadSurface(pt.x, pt.z, carriageways, 4.2);
    const localWaterY = underRoad ? -0.18 : yWater;

    for (let j = 0; j < 5; j++) {
      const off = offsets[j] * waterWidth;
      const vx = pt.x + nx * off;
      const vz = pt.z + nz * off;
      positions.push(vx, localWaterY, vz);
      normals.push(0, 1, 0);
      uvs.push(vx / 12.0, vz / 12.0);
      const c = stripColors[j];
      colors.push(c.r, c.g, c.b);
    }

    if (i < divs) {
      const rowA = i * 5;
      const rowB = (i + 1) * 5;
      for (let j = 0; j < 4; j++) {
        indices.push(rowA + j, rowA + j + 1, rowB + j);
        indices.push(rowA + j + 1, rowB + j + 1, rowB + j);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return { geo, curve };
}

function createExtrudedRibbonGeometry(opts: {
  pts2d: Array<[number, number]>;
  width: number;
  yTop: number;
  yBottom?: number;
  lateralOffset?: number;
  isSmooth?: boolean;
  uvTileLength?: number;
  depressAtCarriageways?: SampledCarriageway[];
  depressTargetY?: number;
  depressExtraMargin?: number;
  selfRoadId?: string;
}): { geo: THREE.BufferGeometry; curve: THREE.CatmullRomCurve3; samples: Array<[number, number]> } {
  const {
    pts2d,
    width,
    yTop,
    yBottom = -0.02,
    lateralOffset = 0,
    isSmooth = true,
    uvTileLength,
    depressAtCarriageways,
    depressTargetY = 0.08,
    depressExtraMargin = 0.5,
    selfRoadId
  } = opts;

  const vecs = pts2d.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(
    vecs,
    false,
    'catmullrom',
    isSmooth ? 0.28 : 0.02
  );
  const totalLen = curve.getLength();
  const divisions = Math.max(20, Math.ceil(totalLen / 3.0));

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const samples: Array<[number, number]> = [];

  const halfW = width * 0.5;
  const tileLen = uvTileLength ?? Math.max(10, width * 1.35);
  let accLen = 0;
  let prevPt = curve.getPoint(0);

  const leftPts: Array<[number, number, number]> = [];
  const rightPts: Array<[number, number, number]> = [];
  const leftNormals: Array<[number, number]> = [];
  const vCoords: number[] = [];

  for (let i = 0; i <= divisions; i++) {
    const u = i / divisions;
    const pt = curve.getPoint(u);
    if (i > 0) accLen += pt.distanceTo(prevPt);
    prevPt = pt;
    samples.push([pt.x, pt.z]);

    const tangent = curve.getTangent(u).setY(0).normalize();
    const nx = -tangent.z;
    const nz = tangent.x;

    const cx = pt.x + nx * lateralOffset;
    const cz = pt.z + nz * lateralOffset;
    const lx = cx - nx * halfW;
    const lz = cz - nz * halfW;
    const rx = cx + nx * halfW;
    const rz = cz + nz * halfW;

    let localY = yTop;
    if (depressAtCarriageways && depressAtCarriageways.length > 0) {
      for (const other of depressAtCarriageways) {
        if (other.id === selfRoadId || other.id === 'julan-footbridge-connector') continue;
        const dMid = distToPolylineSamples(cx, cz, other.samples);
        if (dMid < other.halfWidth + width * 0.55 + depressExtraMargin) {
          localY = depressTargetY;
          break;
        }
      }
    }

    leftPts.push([lx, localY, lz]);
    rightPts.push([rx, localY, rz]);
    leftNormals.push([-nx, -nz]);
    vCoords.push(accLen / tileLen);
  }

  for (let i = 0; i <= divisions; i++) {
    const [lx, ly, lz] = leftPts[i];
    const [rx, ry, rz] = rightPts[i];
    positions.push(lx, ly, lz, rx, ry, rz);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, vCoords[i], 1, vCoords[i]);

    if (i < divisions) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  if (yTop - yBottom > 0.025) {
    const leftBaseOffset = positions.length / 3;
    for (let i = 0; i <= divisions; i++) {
      const [lx, ly, lz] = leftPts[i];
      const [lnx, lnz] = leftNormals[i];
      positions.push(lx, ly, lz, lx, yBottom, lz);
      normals.push(lnx, 0, lnz, lnx, 0, lnz);
      uvs.push(0, vCoords[i], 0.15, vCoords[i]);
      if (i < divisions) {
        const b = leftBaseOffset + i * 2;
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const rightBaseOffset = positions.length / 3;
    for (let i = 0; i <= divisions; i++) {
      const [rx, ry, rz] = rightPts[i];
      const [lnx, lnz] = leftNormals[i];
      positions.push(rx, ry, rz, rx, yBottom, rz);
      normals.push(-lnx, 0, -lnz, -lnx, 0, -lnz);
      uvs.push(0.85, vCoords[i], 1, vCoords[i]);
      if (i < divisions) {
        const b = rightBaseOffset + i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return { geo, curve, samples };
}

function addTiledPavingZone(
  parent: THREE.Object3D,
  x: number,
  z: number,
  w: number,
  d: number,
  rotY: number,
  yTop: number,
  baseMat: THREE.MeshStandardMaterial,
  curbMat?: THREE.MeshStandardMaterial,
  tileMeters = 11
): THREE.Mesh {
  if (curbMat) {
    const curbH = yTop + 0.02;
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.75, Math.max(0.05, curbH * 0.94), d + 0.75),
      curbMat
    );
    curb.position.set(x, yTop - curbH * 0.5, z);
    curb.rotation.y = rotY;
    curb.receiveShadow = true;
    parent.add(curb);
  }

  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv;
  const repX = Math.max(1, w / tileMeters);
  const repZ = Math.max(1, d / tileMeters);
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * repX, uv.getY(i) * repZ);
  }
  const m = baseMat.clone();
  if (baseMat.map) {
    m.map = baseMat.map.clone();
    m.map.needsUpdate = true;
    m.map.repeat.set(1, 1);
  }
  if (baseMat.normalMap) {
    m.normalMap = baseMat.normalMap.clone();
    m.normalMap.needsUpdate = true;
    m.normalMap.repeat.set(1, 1);
  }
  if (baseMat.roughnessMap) {
    m.roughnessMap = baseMat.roughnessMap.clone();
    m.roughnessMap.needsUpdate = true;
    m.roughnessMap.repeat.set(1, 1);
  }

  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, yTop, z);
  mesh.rotation.y = rotY;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCurbedGreenBed(
  parent: THREE.Object3D,
  x: number,
  z: number,
  w: number,
  d: number,
  rotY: number,
  pbr: PbrMaterialLibrary,
  withPerimeterHedge = true
) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), pbr.graniteWarm);
  rim.position.y = 0.15;
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);

  const turf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.85, 0.34, d - 0.85), pbr.roofGardenLawn);
  turf.position.y = 0.18;
  turf.receiveShadow = true;
  g.add(turf);

  if (withPerimeterHedge && w >= 5 && d >= 5) {
    for (const sz of [-(d * 0.5 - 0.85), d * 0.5 - 0.85]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(w - 1.5, 0.52, 0.85), pbr.hedgeFoliage);
      h.position.set(0, 0.45, sz);
      h.castShadow = true;
      g.add(h);
    }
  }
  parent.add(g);
}

function createBlackSwanMesh(): THREE.Group {
  const swan = new THREE.Group();
  const featherMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.55 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), featherMat);
  body.scale.set(0.75, 0.58, 1.35);
  body.position.y = 0.14;
  swan.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 0.58, 8), featherMat);
  neck.position.set(0, 0.44, 0.36);
  neck.rotation.x = 0.22;
  swan.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), featherMat);
  head.position.set(0, 0.72, 0.44);
  swan.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), beakMat);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, 0.71, 0.56);
  swan.add(beak);

  return swan;
}

function createLowSatVehicle(
  colorHex: number,
  kind: 'bus' | 'car' | 'shuttle',
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.28 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.86 });

  if (kind === 'bus') {
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.45, 10.4), bodyMat);
    lower.position.y = 1.1;
    lower.castShadow = true;
    g.add(lower);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.44, 1.35, 10.2), pbr.graniteLight);
    upper.position.y = 2.35;
    upper.castShadow = true;
    g.add(upper);

    const win = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.05, 9.4), pbr.curtainGlassCoated);
    win.position.y = 2.25;
    g.add(win);
  } else if (kind === 'shuttle') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.62, 4.7), bodyMat);
    chassis.position.y = 0.56;
    chassis.castShadow = true;
    g.add(chassis);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.12, 4.5), pbr.graniteLight);
    roof.position.y = 2.08;
    roof.castShadow = true;
    g.add(roof);

    for (const px of [-0.7, 0.7]) {
      for (const pz of [-1.9, 0, 1.9]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.06), pbr.structuralSteelDark);
        post.position.set(px, 1.45, pz);
        g.add(post);
      }
    }
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.95, 0.08), pbr.balconyGlass);
    windshield.position.set(0, 1.35, 2.15);
    g.add(windshield);
  } else {
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.68, 4.6), bodyMat);
    lower.position.y = 0.62;
    lower.castShadow = true;
    g.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.58, 2.4), pbr.curtainGlassCoated);
    cabin.position.set(0, 1.18, -0.15);
    g.add(cabin);
  }

  const r = kind === 'bus' ? 0.48 : kind === 'shuttle' ? 0.28 : 0.34;
  const wheelGeo = new THREE.CylinderGeometry(r, r, 0.24, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const zOff = kind === 'bus' ? 3.2 : kind === 'shuttle' ? 1.55 : 1.42;
  const xOff = kind === 'bus' ? 1.2 : kind === 'shuttle' ? 0.74 : 0.9;
  for (const [wx, wz] of [
    [-xOff, zOff],
    [xOff, zOff],
    [-xOff, -zOff],
    [xOff, -zOff]
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, r, wz);
    g.add(w);
  }
  return g;
}

function buildCampusRoadSignPost(
  roadName: string,
  enName: string,
  dirHint: string,
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 3.15, 8), pbr.structuralSteelDark);
  pole.position.y = 1.58;
  pole.castShadow = true;
  g.add(pole);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.32), pbr.graniteWarm);
  plinth.position.y = 0.12;
  g.add(plinth);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.84, 0.07), pbr.structuralSteelDark);
  frame.position.y = 2.74;
  frame.castShadow = true;
  g.add(frame);

  const signMat = getCampusRoadSignMaterial(roadName, enName, dirHint);
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.78), signMat);
    face.position.set(0, 2.74, side * 0.042);
    if (side < 0) face.rotation.y = Math.PI;
    g.add(face);
  }
  return g;
}

function buildHemcBusStopShelter(
  stationName: string,
  routesLabel: string,
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const platform = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.2, 2.8), pbr.sidewalkTile);
  platform.position.y = 0.1;
  platform.receiveShadow = true;
  g.add(platform);

  for (const px of [-3.8, -1.2, 1.2, 3.8]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.85, 0.14), pbr.structuralSteelDark);
    col.position.set(px, 1.5, -0.85);
    col.castShadow = true;
    g.add(col);
  }
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.14, 2.35), pbr.titaniumSilverRoof);
  canopy.position.set(0, 2.95, -0.15);
  canopy.castShadow = true;
  g.add(canopy);

  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.1, 0.06), pbr.balconyGlass);
  backGlass.position.set(-1.3, 1.45, -0.85);
  g.add(backGlass);

  const lightboxFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.65, 0.14), pbr.structuralSteelDark);
  lightboxFrame.position.set(2.45, 1.55, -0.85);
  g.add(lightboxFrame);

  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.62),
    getArchitecturalPlaqueMaterial(stationName, routesLabel, '#1b4b82', '#f8fafc')
  );
  signFace.position.set(2.45, 1.92, -0.76);
  g.add(signFace);

  const mapFace = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 0.82), pbr.shopfrontLit);
  mapFace.position.set(2.45, 1.18, -0.76);
  g.add(mapFace);

  const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.44), pbr.teakTimber);
  bench.position.set(-1.3, 0.62, -0.42);
  bench.castShadow = true;
  g.add(bench);
  for (const lx of [-2.6, -1.3, 0.0]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.36), pbr.structuralSteelDark);
    leg.position.set(lx, 0.35, -0.42);
    g.add(leg);
  }

  return g;
}

function buildSurfaceParkingLot(
  x: number,
  z: number,
  rotY: number,
  lotW: number,
  lotD: number,
  carPattern: number[],
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const curb = new THREE.Mesh(new THREE.BoxGeometry(lotW + 1.2, 0.16, lotD + 1.2), pbr.curbGranite);
  curb.position.y = 0.08;
  curb.receiveShadow = true;
  g.add(curb);

  const padMat = pbr.parkingLotAsphalt.clone();
  padMat.map = pbr.parkingLotAsphalt.map!.clone();
  padMat.map.needsUpdate = true;
  padMat.map.repeat.set(Math.max(1, Math.round(lotW / 16)), 1);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(lotW, lotD), padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.168;
  pad.receiveShadow = true;
  g.add(pad);

  for (const side of [-1, 1]) {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.58, 0.9), pbr.hedgeFoliage);
    hedge.position.set(0, 0.36, side * (lotD * 0.5 + 0.65));
    hedge.castShadow = true;
    g.add(hedge);
  }

  const pSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    getArchitecturalPlaqueMaterial('P', 'PARKING', '#1b4b82', '#ffffff')
  );
  pSign.position.set(-lotW * 0.5 + 1.2, 2.0, lotD * 0.5 + 0.5);
  g.add(pSign);
  const pPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), pbr.structuralSteelDark);
  pPole.position.set(-lotW * 0.5 + 1.2, 1.0, lotD * 0.5 + 0.46);
  g.add(pPole);

  const carColors = [0xeef2f6, 0x374151, 0x94a3b8, 0x1e3a5f, 0x6b2737, 0x1f2937];
  const slots = Math.floor(lotW / 3.1);
  for (let i = 0; i < slots; i++) {
    const hash = (i * 7 + carPattern[i % carPattern.length]) % 5;
    if (hash < 3) {
      const car1 = createLowSatVehicle(carColors[(i + hash) % carColors.length], 'car', pbr);
      car1.position.set(-lotW * 0.5 + 1.8 + i * 3.1, 0.17, -lotD * 0.28);
      g.add(car1);
    }
    if ((hash + i) % 3 !== 0) {
      const car2 = createLowSatVehicle(carColors[(i * 2 + 1) % carColors.length], 'car', pbr);
      car2.position.set(-lotW * 0.5 + 1.8 + i * 3.1, 0.17, lotD * 0.28);
      car2.rotation.y = Math.PI;
      g.add(car2);
    }
  }

  return g;
}

function buildRedCultureGallery(pbr: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const galleryPts: Array<[number, number, number]> = [
    [94, 212, -0.22],
    [90, 186, -0.18],
    [86, 160, -0.14],
    [82, 134, -0.12],
    [79, 110, -0.08]
  ];
  for (const [gx, gz, rot] of galleryPts) {
    const bay = new THREE.Group();
    bay.position.set(gx, 0.12, gz);
    bay.rotation.y = rot;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 16.5), pbr.graniteWarm);
    plinth.position.y = 0.09;
    plinth.receiveShadow = true;
    bay.add(plinth);

    for (const pz of [-6.8, -2.3, 2.3, 6.8]) {
      for (const px of [-1.1, 1.1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.1, 0.22), pbr.crimsonCorridor);
        col.position.set(px, 1.65, pz);
        col.castShadow = true;
        bay.add(col);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.22, 0.24), pbr.crimsonCorridor);
      beam.position.set(0, 3.22, pz);
      bay.add(beam);
    }
    const topLouver = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 15.8), pbr.crimsonCorridor);
    topLouver.position.y = 3.38;
    topLouver.castShadow = true;
    bay.add(topLouver);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1.48, 11.2),
      getArchitecturalPlaqueMaterial('党建红色文化长廊', '百年校史 · 博学笃行 · 立德树人', '#7c1d21', '#f7dfa0')
    );
    board.position.set(0.95, 1.78, 0);
    board.castShadow = true;
    bay.add(board);

    g.add(bay);
  }
  return g;
}

/**
 * 构建跨至善湖核心人文景观桥 —— 【博雅桥】（五跨微拱 + 50条横向主梁肋 + 桥心双侧观景台 + 东西花岗岩桥头广场衔接）
 */
function buildBoyaLakeBridge(pbr: PbrMaterialLibrary): THREE.Group {
  const bridge = new THREE.Group();
  const eastX = -70.2;
  const eastZ = -19.5;
  const westX = -127.6;
  const westZ = -21.5;

  const midX = (eastX + westX) * 0.5;
  const midZ = (eastZ + westZ) * 0.5;
  const dx = eastX - westX;
  const dz = eastZ - westZ;
  const totalSpan = Math.hypot(dx, dz);
  const angleY = Math.atan2(dz, dx);

  bridge.position.set(midX, 0, midZ);
  bridge.rotation.y = -angleY;

  const archElevation = (uNorm: number): number => {
    return 0.68 + 1.24 * Math.sin(Math.PI * uNorm);
  };

  for (const uPier of [0.19, 0.39, 0.61, 0.81]) {
    const px = (uPier - 0.5) * totalSpan;
    const py = archElevation(uPier);
    const footing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.46, 6.5), pbr.graniteWarm);
    footing.position.set(px, 0.36, 0);
    footing.castShadow = true;
    bridge.add(footing);

    for (const pz of [-2.15, 2.15]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, py - 0.15, 12), pbr.graniteLight);
      col.position.set(px, (py + 0.15) * 0.5, pz);
      col.castShadow = true;
      bridge.add(col);
    }
    const capBeam = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.38, 6.2), pbr.graniteWarm);
    capBeam.position.set(px, py - 0.36, 0);
    capBeam.castShadow = true;
    bridge.add(capBeam);
  }

  for (let bIdx = 0; bIdx < 50; bIdx++) {
    const u = (bIdx + 0.5) / 50;
    const bx = (u - 0.5) * (totalSpan - 2.0);
    const by = archElevation(u) - 0.16;
    const isCenterBay = Math.abs(u - 0.5) < 0.075;
    const beamLen = isCenterBay ? 8.9 : 6.15;
    const crossBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, beamLen),
      bIdx % 5 === 0 ? pbr.structuralSteelDark : pbr.teakTimber
    );
    crossBeam.position.set(bx, by, 0);
    crossBeam.castShadow = true;
    bridge.add(crossBeam);
  }

  const chordCount = 16;
  for (let i = 0; i < chordCount; i++) {
    const u0 = i / chordCount;
    const u1 = (i + 1) / chordCount;
    const um = (u0 + u1) * 0.5;
    const x0 = (u0 - 0.5) * totalSpan;
    const x1 = (u1 - 0.5) * totalSpan;
    const y0 = archElevation(u0);
    const y1 = archElevation(u1);
    const pitchZ = Math.atan2(y1 - y0, x1 - x0);
    const chordLen = Math.hypot(x1 - x0, y1 - y0) + 0.06;

    const segG = new THREE.Group();
    segG.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, 0);
    segG.rotation.z = pitchZ;

    const timberDeck = new THREE.Mesh(new THREE.BoxGeometry(chordLen, 0.18, 4.5), pbr.teakTimber);
    timberDeck.castShadow = true;
    timberDeck.receiveShadow = true;
    segG.add(timberDeck);

    for (const side of [-1, 1]) {
      const stoneEdge = new THREE.Mesh(new THREE.BoxGeometry(chordLen, 0.22, 0.68), pbr.graniteLight);
      stoneEdge.position.set(0, 0.01, side * 2.58);
      stoneEdge.receiveShadow = true;
      segG.add(stoneEdge);

      const archGirder = new THREE.Mesh(new THREE.BoxGeometry(chordLen, 0.34, 0.32), pbr.graniteWarm);
      archGirder.position.set(0, -0.22, side * 2.42);
      archGirder.castShadow = true;
      segG.add(archGirder);

      const isViewingBay = Math.abs(um - 0.5) < 0.068;
      if (!isViewingBay) {
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(chordLen, 0.11, 0.18), pbr.graniteLight);
        topRail.position.set(0, 0.98, side * 2.74);
        segG.add(topRail);

        const midPanel = new THREE.Mesh(new THREE.BoxGeometry(chordLen * 0.88, 0.52, 0.08), pbr.graniteWarm);
        midPanel.position.set(0, 0.52, side * 2.74);
        segG.add(midPanel);

        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.08, 0.24), pbr.graniteLight);
        post.position.set(-chordLen * 0.48, 0.55, side * 2.74);
        post.castShadow = true;
        segG.add(post);
      }
    }

    bridge.add(segG);
  }

  const crownY = archElevation(0.5);
  for (const side of [-1, 1]) {
    const bayZ = side * 3.68;
    const bayDeck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 1.65), pbr.warmSandstonePlaza);
    bayDeck.position.set(0, crownY, bayZ);
    bayDeck.castShadow = true;
    bayDeck.receiveShadow = true;
    bridge.add(bayDeck);

    const outerRail = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.96, 0.18), pbr.graniteLight);
    outerRail.position.set(0, crownY + 0.52, side * 4.44);
    bridge.add(outerRail);
    for (const ex of [-3.5, 3.5]) {
      const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.96, 1.65), pbr.graniteLight);
      sideRail.position.set(ex, crownY + 0.52, bayZ);
      bridge.add(sideRail);
      const cornerPost = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.18, 0.28), pbr.graniteWarm);
      cornerPost.position.set(ex, crownY + 0.62, side * 4.44);
      bridge.add(cornerPost);
    }
    const viewBench = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 0.45), pbr.teakTimber);
    viewBench.position.set(0, crownY + 0.48, side * 4.02);
    bridge.add(viewBench);
  }

  for (const uLamp of [0.22, 0.5, 0.78]) {
    const lx = (uLamp - 0.5) * totalSpan;
    const ly = archElevation(uLamp);
    const lzOff = Math.abs(uLamp - 0.5) < 0.05 ? 4.44 : 2.74;
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.85, 8), pbr.structuralSteelDark);
      pole.position.set(lx, ly + 1.15, side * lzOff);
      bridge.add(pole);
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.34), pbr.streetLampEmissive);
      lantern.position.set(lx, ly + 2.15, side * lzOff);
      bridge.add(lantern);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 4), pbr.structuralSteelDark);
      cap.position.set(lx, ly + 2.46, side * lzOff);
      cap.rotation.y = Math.PI * 0.25;
      bridge.add(cap);
    }
  }

  for (const endSign of [-1, 1]) {
    const abutmentX = endSign * (totalSpan * 0.5 + 1.2);
    const abutment = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.72, 7.2), pbr.graniteWarm);
    abutment.position.set(abutmentX, 0.36, 0);
    abutment.receiveShadow = true;
    bridge.add(abutment);

    for (let st = 0; st < 3; st++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.18 * (3 - st), 6.4),
        pbr.graniteLight
      );
      step.position.set(abutmentX + endSign * (1.5 + st * 0.85), 0.12 + 0.09 * (3 - st), 0);
      step.receiveShadow = true;
      bridge.add(step);
    }

    const stele = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.15, 0.95), pbr.graniteWarm);
    stele.position.set(abutmentX + endSign * 0.6, 1.25, 3.65);
    stele.castShadow = true;
    bridge.add(stele);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.78, 1.55),
      getArchitecturalPlaqueMaterial('博雅桥', 'BOYA BRIDGE', '#7a2224', '#f7e5b4')
    );
    plaque.position.set(abutmentX + endSign * 0.9, 1.32, 3.65);
    plaque.rotation.y = endSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    bridge.add(plaque);
  }

  return bridge;
}

/**
 * 构建至善湖西岸博雅桥畔独立高精景观节点 —— 【德馨亭】（含连接博雅桥西桥头的临湖石砌连廊平台）
 */
function buildDexinPavilionNode(pbr: PbrMaterialLibrary): THREE.Group {
  const node = new THREE.Group();
  const rec = BUILDING_MAP.get('dexin-pavilion')!;
  node.position.set(rec.meterPos.x, 0, rec.meterPos.z);

  // 1. 临水突出石砌观景岬角大平台 + 向北直连博雅桥西桥头的桥亭连台（确保桥与亭无缝衔接！）
  const terrace = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 11.4, 0.56, 12), pbr.warmSandstonePlaza);
  terrace.position.y = 0.28;
  terrace.receiveShadow = true;
  node.add(terrace);

  const linkWalk = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.48, 13.5), pbr.warmSandstonePlaza);
  linkWalk.position.set(1.8, 0.24, 9.8);
  linkWalk.rotation.y = -0.18;
  linkWalk.receiveShadow = true;
  node.add(linkWalk);

  for (let i = -2; i <= 4; i++) {
    const a0 = (i / 12) * Math.PI * 2;
    const a1 = ((i + 1) / 12) * Math.PI * 2;
    const x0 = Math.cos(a0) * 10.3;
    const z0 = Math.sin(a0) * 10.3;
    const x1 = Math.cos(a1) * 10.3;
    const z1 = Math.sin(a1) * 10.3;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.92, 0.24), pbr.graniteLight);
    p.position.set(x0, 0.96, z0);
    node.add(p);
    if (i < 4) {
      const segL = Math.hypot(x1 - x0, z1 - z0);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, segL), pbr.graniteWarm);
      bar.position.set((x0 + x1) * 0.5, 1.24, (z0 + z1) * 0.5);
      bar.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      node.add(bar);
    }
  }

  const p1 = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.8, 0.28, 6), pbr.graniteWarm);
  p1.position.y = 0.68;
  p1.receiveShadow = true;
  node.add(p1);
  const p2 = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.1, 0.26, 6), pbr.graniteLight);
  p2.position.y = 0.94;
  p2.receiveShadow = true;
  node.add(p2);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 4.65;
    const cz = Math.sin(a) * 4.65;

    const drumBase = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.28, 12), pbr.graniteLight);
    drumBase.position.set(cx, 1.2, cz);
    node.add(drumBase);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 3.65, 12), pbr.crimsonCorridor);
    col.position.set(cx, 3.12, cz);
    col.castShadow = true;
    node.add(col);

    if (i !== 0 && i !== 1 && i !== 4) {
      const ma = a + Math.PI / 6;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.14, 0.48), pbr.teakTimber);
      seat.position.set(Math.cos(ma) * 4.02, 1.54, Math.sin(ma) * 4.02);
      seat.rotation.y = -ma + Math.PI / 2;
      node.add(seat);

      const backrest = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.42, 0.1), pbr.crimsonCorridor);
      backrest.position.set(Math.cos(ma) * 4.24, 1.85, Math.sin(ma) * 4.24);
      backrest.rotation.y = -ma + Math.PI / 2;
      backrest.rotation.x = 0.16;
      node.add(backrest);
    }

    const ma = a + Math.PI / 6;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.34, 0.24), pbr.crimsonCorridor);
    lintel.position.set(Math.cos(ma) * 4.02, 4.78, Math.sin(ma) * 4.02);
    lintel.rotation.y = -ma + Math.PI / 2;
    node.add(lintel);
  }

  const tablePed = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.72, 10), pbr.graniteWarm);
  tablePed.position.y = 1.42;
  node.add(tablePed);
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.12, 16), pbr.graniteLight);
  tableTop.position.y = 1.82;
  tableTop.castShadow = true;
  node.add(tableTop);
  for (let s = 0; s < 4; s++) {
    const sa = (s / 4) * Math.PI * 2 + 0.4;
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.46, 10), pbr.graniteWarm);
    stool.position.set(Math.cos(sa) * 1.75, 1.3, Math.sin(sa) * 1.75);
    node.add(stool);
  }

  const tileRoofMat = new THREE.MeshStandardMaterial({
    color: 0x333c46,
    roughness: 0.58,
    metalness: 0.18
  });
  const goldFinialMat = new THREE.MeshStandardMaterial({
    color: 0xd9a84e,
    roughness: 0.28,
    metalness: 0.72
  });

  const lowerEave = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 7.45, 1.35, 6), tileRoofMat);
  lowerEave.position.y = 5.56;
  lowerEave.castShadow = true;
  node.add(lowerEave);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hip = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.18, 0.2), pbr.graniteWarm);
    hip.position.set(Math.cos(a) * 5.55, 5.52, Math.sin(a) * 5.55);
    hip.rotation.y = -a;
    hip.rotation.z = -0.32;
    node.add(hip);

    const upturnTip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 5), tileRoofMat);
    upturnTip.position.set(Math.cos(a) * 7.52, 5.15, Math.sin(a) * 7.52);
    upturnTip.rotation.z = -Math.cos(a) * 0.45;
    upturnTip.rotation.x = Math.sin(a) * 0.45;
    node.add(upturnTip);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.35, 0.78, 6), pbr.crimsonCorridor);
  neck.position.y = 6.45;
  node.add(neck);

  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(4.95, 1.85, 6), tileRoofMat);
  upperRoof.position.y = 7.62;
  upperRoof.castShadow = true;
  node.add(upperRoof);

  const finialBase = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), goldFinialMat);
  finialBase.position.y = 8.62;
  node.add(finialBase);
  const finialSpire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 8), goldFinialMat);
  finialSpire.position.y = 9.02;
  node.add(finialSpire);

  const pavPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.45, 0.78),
    getArchitecturalPlaqueMaterial('德 馨 亭', '惟 吾 德 馨', '#6e191c', '#f8d88c')
  );
  pavPlaque.position.set(4.15, 4.78, 1.15);
  pavPlaque.rotation.y = 1.32;
  node.add(pavPlaque);

  const outTable = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.65, 12), pbr.graniteLight);
  outTable.position.set(-6.8, 0.82, 4.6);
  node.add(outTable);
  for (const [rx, rz, sc] of [
    [-7.8, -5.2, 1.2],
    [6.5, -6.8, 0.95]
  ]) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 0), pbr.graniteWarm);
    rock.scale.set(1.3, 0.8, 1.0);
    rock.position.set(rx, 0.75, rz);
    rock.castShadow = true;
    node.add(rock);
  }

  return node;
}

/**
 * 构建横跨菊二宿舍/菊苑饭堂与兰苑之间合益围涌的校园拱形景观人行桥 —— 【菊兰步桥】
 * （专门为宿舍生活区溪流设计的岭南单孔青石拱券 + 防滑木栈面 + 石望柱栏杆 + 两岸桥头平台，显著区别于博雅桥与跨街钢天桥）
 */
function buildJulanCreekFootbridge(pbr: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.position.set(388.0, 0, -268.0);
  g.rotation.y = 0.0;

  const span = 22.0;
  const deckW = 4.6;

  // 两岸花岗岩桥台与扇形亲水桥头小广场
  for (const s of [-1, 1]) {
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.24, 16), pbr.warmSandstonePlaza);
    plaza.position.set(s * (span * 0.5 + 1.8), 0.12, 0);
    plaza.receiveShadow = true;
    g.add(plaza);

    const abut = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.76, deckW + 1.2), pbr.graniteWarm);
    abut.position.set(s * (span * 0.5 - 0.5), 0.38, 0);
    abut.castShadow = true;
    g.add(abut);
  }

  // 单孔微拱青石拱圈 + 10 段木石结合桥面与雕花石栏杆
  const segs = 10;
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs;
    const u1 = (i + 1) / segs;
    const x0 = (u0 - 0.5) * span;
    const x1 = (u1 - 0.5) * span;
    const y0 = 0.58 + 0.86 * Math.sin(Math.PI * u0);
    const y1 = 0.58 + 0.86 * Math.sin(Math.PI * u1);
    const clen = Math.hypot(x1 - x0, y1 - y0) + 0.06;
    const pitch = Math.atan2(y1 - y0, x1 - x0);

    const seg = new THREE.Group();
    seg.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, 0);
    seg.rotation.z = pitch;

    const stoneArch = new THREE.Mesh(new THREE.BoxGeometry(clen, 0.32, deckW + 0.7), pbr.graniteWarm);
    stoneArch.position.y = -0.18;
    stoneArch.castShadow = true;
    seg.add(stoneArch);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(clen, 0.14, deckW), pbr.teakTimber);
    deck.receiveShadow = true;
    seg.add(deck);

    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(clen, 0.18, 0.38), pbr.graniteLight);
      curb.position.set(0, 0.02, side * (deckW * 0.5 + 0.15));
      seg.add(curb);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(clen, 0.1, 0.16), pbr.graniteLight);
      rail.position.set(0, 0.92, side * (deckW * 0.5 + 0.22));
      seg.add(rail);

      const baluster = new THREE.Mesh(new THREE.BoxGeometry(clen * 0.82, 0.48, 0.08), pbr.graniteWarm);
      baluster.position.set(0, 0.48, side * (deckW * 0.5 + 0.22));
      seg.add(baluster);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.04, 0.22), pbr.graniteLight);
      post.position.set(-clen * 0.48, 0.52, side * (deckW * 0.5 + 0.22));
      seg.add(post);
    }
    g.add(seg);
  }

  // 四角暖光庭院灯与“菊兰步桥”石刻铭牌
  for (const sx of [-span * 0.44, span * 0.44]) {
    for (const sz of [-(deckW * 0.5 + 0.22), deckW * 0.5 + 0.22]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.65, 8), pbr.structuralSteelDark);
      pole.position.set(sx, 1.45, sz);
      g.add(pole);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), pbr.streetLampEmissive);
      lamp.position.set(sx, 2.32, sz);
      g.add(lamp);
    }
  }
  const stele = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 0.72), pbr.graniteWarm);
  stele.position.set(-span * 0.5 - 0.4, 0.88, deckW * 0.5 + 0.8);
  g.add(stele);
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 1.15),
    getArchitecturalPlaqueMaterial('菊兰步桥', 'HEYIWEI CREEK', '#274c5e', '#f8fafc')
  );
  plaque.position.set(-span * 0.5 - 0.62, 0.95, deckW * 0.5 + 0.8);
  plaque.rotation.y = -Math.PI * 0.5;
  g.add(plaque);

  return g;
}

/**
 * 构建平顺外层路面两侧的石质跨涌涵桥护栏（路面本身保持连续平顺展示在最外层，两侧人行道外缘设花岗岩望柱护栏！）
 */
function buildFlushCulvertRoadParapets(
  x: number,
  z: number,
  rotY: number,
  culvertSpan: number,
  roadW: number,
  sidewalkW: number,
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const outerHalf = roadW * 0.5 + sidewalkW + 0.48;
  for (const side of [-1, 1]) {
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, culvertSpan), pbr.graniteWarm);
    railBase.position.set(side * outerHalf, 0.25, 0);
    railBase.castShadow = true;
    g.add(railBase);

    const railWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, culvertSpan - 0.4), pbr.graniteLight);
    railWall.position.set(side * outerHalf, 0.78, 0);
    railWall.castShadow = true;
    g.add(railWall);

    for (const pz of [-culvertSpan * 0.5, 0, culvertSpan * 0.5]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.06, 0.36), pbr.graniteWarm);
      post.position.set(side * outerHalf, 0.68, pz);
      post.castShadow = true;
      g.add(post);
    }
  }
  return g;
}

/**
 * 构建 1390 米【合益围涌】“明涌（菊兰溪）+ 广大路/商中北地下暗涵 + 至善湖连湖入江”水系
 * 严格遵循用户校准：商中北侧至菊苑饭堂南段为连续广大路路面（河涌在地下暗涵），且全校所有道路跨越水系处路面绝对优先展示在外层！
 */
function buildHeyiweiCompleteWaterwaySystem(
  root: THREE.Group,
  pbr: PbrMaterialLibrary,
  pickables: THREE.Object3D[],
  carriageways: SampledCarriageway[],
  collisions?: CollisionWorld
) {
  const streamRoot = new THREE.Group();

  const buildChannelSegment = (
    pts: Array<[number, number]>,
    waterW: number,
    withRailingOnSides: boolean
  ) => {
    // 1. 两侧阶梯生态石砌护岸与压顶石（凡遇道路自动潜入路面下 y=-0.16m，绝不切割路面！）
    for (const side of [-1, 1]) {
      const { geo: bankGeo, curve } = createExtrudedRibbonGeometry({
        pts2d: pts,
        width: 1.35,
        yTop: 0.44,
        yBottom: -0.22,
        lateralOffset: side * (waterW * 0.5 + 0.62),
        isSmooth: true,
        uvTileLength: 5,
        depressAtCarriageways: carriageways,
        depressTargetY: -0.16,
        depressExtraMargin: 3.6
      });
      const bankMesh = new THREE.Mesh(bankGeo, pbr.graniteWarm);
      bankMesh.castShadow = true;
      bankMesh.receiveShadow = true;
      streamRoot.add(bankMesh);

      if (withRailingOnSides) {
        const totalL = curve.getLength();
        const steps = Math.floor(totalL / 6.5);
        for (let i = 1; i < steps; i++) {
          const u = i / steps;
          const pt = curve.getPoint(u);
          const tan = curve.getTangent(u).setY(0).normalize();
          const nx = -tan.z;
          const nz = tan.x;
          const rx = pt.x + nx * side * (waterW * 0.5 + 0.95);
          const rz = pt.z + nz * side * (waterW * 0.5 + 0.95);

          const nearBridgeOrRoad =
            Math.hypot(rx - 388, rz + 268) < 9.0 ||
            Math.hypot(rx - 368, rz + 202) < 7.5 ||
            isUnderAnyRoadSurface(rx, rz, carriageways, 4.8);
          if (nearBridgeOrRoad) continue;

          const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.78, 0.2), pbr.graniteLight);
          post.position.set(rx, 0.82, rz);
          streamRoot.add(post);

          const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 6.2), pbr.graniteWarm);
          railBar.position.set(rx + tan.x * 3.0, 1.08, rz + tan.z * 3.0);
          railBar.rotation.y = Math.atan2(tan.x, tan.z);
          streamRoot.add(railBar);
        }
      }
    }

    // 2. 水下青石鹅卵石河床底衬（遇路面自动压入路基下 y=-0.22m）
    const { geo: bedGeo } = createExtrudedRibbonGeometry({
      pts2d: pts,
      width: waterW + 0.4,
      yTop: 0.27,
      yBottom: -0.24,
      isSmooth: true,
      uvTileLength: 8,
      depressAtCarriageways: carriageways,
      depressTargetY: -0.22,
      depressExtraMargin: 3.8
    });
    const bedMesh = new THREE.Mesh(bedGeo, pbr.lakeShallowBed);
    streamRoot.add(bedMesh);

    // 3. 横向 5 节点岸浅中深蔚蓝/蓝青流动溪水网格（遇任何路面自动潜入 y=-0.18m！）
    const { geo: streamGeo, curve: waterCurve } = createStreamWaterRibbonGeometry(
      pts,
      waterW,
      0.335,
      carriageways
    );
    const streamMesh = new THREE.Mesh(streamGeo, pbr.streamWater);
    streamRoot.add(streamMesh);

    // 4. 溪岸水生菖蒲簇与景石点缀（严格避让所有道路）
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x3d6830, roughness: 0.88 });
    const cLen = waterCurve.getLength();
    const plantSteps = Math.floor(cLen / 24);
    for (let k = 1; k < plantSteps; k++) {
      const pt = waterCurve.getPoint(k / plantSteps);
      if (isUnderAnyRoadSurface(pt.x, pt.z, carriageways, 5.5)) continue;
      const tan = waterCurve.getTangent(k / plantSteps).setY(0).normalize();
      const side = k % 2 === 0 ? 1 : -1;
      const px = pt.x - tan.z * side * (waterW * 0.41);
      const pz = pt.z + tan.x * side * (waterW * 0.41);
      const reed = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.25, 6), reedMat);
      reed.position.set(px, 0.68, pz);
      streamRoot.add(reed);

      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), pbr.graniteWarm);
      rock.scale.set(1.3, 0.65, 1.0);
      rock.position.set(px - tan.z * side * 0.35, 0.42, pz + tan.x * side * 0.35);
      streamRoot.add(rock);
    }
  };

  // A. 上游生活区明涌段（星光下道 -> 菊二宿舍/菊苑饭堂后方与兰苑之间 -> 菊苑饭堂东南入涵口 [368, -202]）
  buildChannelSegment(HEYIWEI_UPSTREAM_PTS, 9.6, true);
  // B. 至善湖北进水短明渠段（从中环西侧出水涵口 [-106, -126] 汇入至善湖）
  buildChannelSegment(HEYIWEI_TEACHING_INLET_PTS, 9.8, false);
  // C. 至善湖西出水口 -> 格物路暗渠涵道 -> 理学北绿廊 -> 环校西路 -> 外环西路水闸 -> 珠江段
  buildChannelSegment(HEYIWEI_WEST_OUTFALL_PTS, 8.4, true);

  // D. 菊苑饭堂东南入地暗涵洞口 [368, -202]、至善湖北暗涵出水口 [-106, -126] 与星光下道上游水门（青石八字挡墙+拦污铁栅+石护栏）
  const grateMat = new THREE.MeshStandardMaterial({ color: 0x222b34, roughness: 0.65, metalness: 0.72 });
  for (const [hx, hz, ry, labelTitle] of [
    [368, -202, -0.32, '合益围涌 · 广大路暗涵入口'],
    [-106, -126, 2.35, '合益围涌 · 至善湖出水涵口'],
    [556, -423, 0.65, '合益围涌 · 上游生态水门']
  ] as Array<[number, number, number, string]>) {
    const portal = new THREE.Group();
    portal.position.set(hx, 0, hz);
    portal.rotation.y = ry;
    const headwall = new THREE.Mesh(new THREE.BoxGeometry(12.8, 1.38, 1.6), pbr.graniteWarm);
    headwall.position.y = 0.69;
    headwall.castShadow = true;
    portal.add(headwall);
    const coping = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.22, 1.9), pbr.graniteLight);
    coping.position.y = 1.46;
    portal.add(coping);
    const archVoid = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.78, 1.78),
      new THREE.MeshStandardMaterial({ color: 0x0b1c2a, roughness: 0.92 })
    );
    archVoid.position.y = 0.42;
    portal.add(archVoid);
    for (let gx = -3.6; gx <= 3.6; gx += 0.9) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.82, 6), grateMat);
      bar.position.set(gx, 0.42, 0.86);
      portal.add(bar);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.72, 0.16), pbr.graniteLight);
    topRail.position.set(0, 1.88, -0.55);
    portal.add(topRail);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.56),
      getArchitecturalPlaqueMaterial(labelTitle, 'UNDERGROUND BOX CULVERT', '#244558', '#f8fafc')
    );
    plaque.position.set(0, 1.08, 0.84);
    portal.add(plaque);
    streamRoot.add(portal);
  }

  // E. 广大路（广大商业中心北侧暗涵段）外层路面市政细节：齐平铸铁暗涵检查井盖与路缘雨水篦（既保持路面100%优先完整，又真实体现地下暗涵工程细节）
  const manholeMat = new THREE.MeshStandardMaterial({ color: 0x2b313a, roughness: 0.58, metalness: 0.62 });
  for (const [mx, mz] of [
    [336, -173],
    [296, -167],
    [256, -156],
    [218, -145],
    [180, -131]
  ]) {
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.02, 16), manholeMat);
    cover.position.set(mx, 0.139, mz);
    streamRoot.add(cover);
  }

  // 外环西路珠江口防潮水闸龙门架
  const sluice = new THREE.Group();
  sluice.position.set(-496, 0, -67);
  for (const sz of [-4.6, 4.6]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.2, 1.2), pbr.graniteWarm);
    pier.position.set(0, 2.1, sz);
    pier.castShadow = true;
    sluice.add(pier);
  }
  const sluiceBeam = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 11.2), pbr.titaniumSilverRoof);
  sluiceBeam.position.y = 4.45;
  sluice.add(sluiceBeam);
  streamRoot.add(sluice);

  tagBuildingPickable(streamRoot, 'heyiwei-stream', pickables);
  root.add(streamRoot);

  // F. 挂载独立可点击的【菊兰步桥】（菊二宿舍/菊苑饭堂 ↔ 兰苑1栋 7-11）
  const julanFootbridge = buildJulanCreekFootbridge(pbr);
  tagBuildingPickable(julanFootbridge, 'julan-bridge', pickables);
  root.add(julanFootbridge);
  if (collisions) {
    collisions.addBoxCollider(388.0, -268.0, 25.0, 5.6, 0.0, 1.48, true, 0);
  }

  // G. 道路平顺跨过明涌处的路侧石质涵桥护栏（无凸起桥坡、不遮挡外层路面，支持第一人称直接通行！）
  const flushCulvertCrossings: Array<[number, number, number, number, number, number]> = [
    [446, -344, 1.38, 13.5, 10.6, 2.4], // 菊兰北路跨越合益围涌明涌
    [-164, -10, 0.04, 12.5, 11.5, 2.8], // 格物路跨越合益围涌西出水渠
    [-402, -64, 0.05, 12.5, 12.5, 2.8]  // 环校西路跨越合益围涌西出水渠
  ];
  for (const [bx, bz, bry, bspan, brw, bsw] of flushCulvertCrossings) {
    root.add(buildFlushCulvertRoadParapets(bx, bz, bry, bspan, brw, bsw, pbr));
    if (collisions) {
      collisions.addBoxCollider(bx, bz, brw + bsw * 2 + 1.5, bspan + 6.0, bry, 0.16, true, -0.2);
    }
  }
}

export function buildTerrainWaterAndRoads(
  root: THREE.Group,
  pbr: PbrMaterialLibrary,
  pickables: THREE.Object3D[],
  collisions?: CollisionWorld
): { swans: AnimatedSwan[]; traffic: MovingTraffic[]; carriagewaySamples: SampledCarriageway[] } {
  const swans: AnimatedSwan[] = [];
  const traffic: MovingTraffic[] = [];

  // 1. 远景珠江沥滘水道基底
  const riverPlane = new THREE.Mesh(new THREE.PlaneGeometry(4400, 4400), pbr.pearlRiverWater);
  riverPlane.rotation.x = -Math.PI / 2;
  riverPlane.position.set(150, -1.35, 120);
  root.add(riverPlane);

  // 2. 小谷围岛西南扇区非矩形生态绿地基底
  // 【关键底层修复】：精确计算 ExtrudeGeometry(含 bevelThickness=0.25) 旋转后的最高顶点 topY，
  // 将陆地草坪顶面严格对齐到 y = -0.02m（低于全部广场 y=0.04~0.09m 与道路 y=0.11~0.16m），彻底消除草地吞没马路问题！
  const islandPts: Array<[number, number]> = [
    [-465, -650],
    [1180, -650],
    [1220, 320],
    [935, 378],
    [695, 456],
    [422, 506],
    [186, 528],
    [22, 526],
    [-136, 498],
    [-296, 402],
    [-424, 236],
    [-498, 42],
    [-510, -115],
    [-496, -330]
  ];
  const landShape = new THREE.Shape();
  islandPts.forEach(([x, z], idx) => {
    if (idx === 0) landShape.moveTo(x, -z);
    else landShape.lineTo(x, -z);
  });
  landShape.closePath();

  const landGeo = new THREE.ExtrudeGeometry(landShape, {
    depth: 1.45,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 1.8,
    bevelSegments: 2
  });
  landGeo.rotateX(-Math.PI / 2);
  landGeo.computeBoundingBox();
  const landMaxY = landGeo.boundingBox ? landGeo.boundingBox.max.y : 1.7;
  landGeo.translate(0, -landMaxY - 0.02, 0);

  const posAttr = landGeo.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    uvArr[i * 2] = posAttr.getX(i) * 0.0008;
    uvArr[i * 2 + 1] = posAttr.getZ(i) * 0.0008;
  }
  landGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

  const landMesh = new THREE.Mesh(landGeo, pbr.terrainLawn);
  landMesh.receiveShadow = true;
  root.add(landMesh);

  // 滨江花岗岩防洪堤岸压顶步道
  const seawallPts: Array<[number, number]> = [
    [-492, -320],
    [-504, -110],
    [-495, 38],
    [-422, 232],
    [-294, 397],
    [-135, 493],
    [22, 521],
    [185, 523],
    [420, 501],
    [690, 450]
  ];
  const { geo: boardwalkGeo } = createExtrudedRibbonGeometry({
    pts2d: seawallPts,
    width: 3.6,
    yTop: 0.22,
    yBottom: -0.04,
    uvTileLength: 8
  });
  const boardwalk = new THREE.Mesh(boardwalkGeo, pbr.curbGranite);
  boardwalk.receiveShadow = true;
  root.add(boardwalk);

  // =========================================================================
  // 3. 全校分区差异化硬质铺地与院落广场系统
  //    严格单调高程层级：绿地草坪 y=-0.02m < 组团透水砖院落 y=0.045~0.062m < 主石材广场 y=0.078~0.095m
  //                      < 浅灰水泥车行道 y=0.118m < 透水步道 y=0.122m < 深灰沥青机动车道 y=0.136~0.152m
  // =========================================================================

  // 3.1 图书馆前、后、左、右四向差异化硬质空间
  addTiledPavingZone(root, 2, 52, 142, 68, TEACHING_AXIS_ANGLE, 0.088, pbr.plazaInlayGranite, pbr.curbGranite, 12);
  for (const sx of [-48, -32, 32, 48]) {
    for (const sz of [36, 62]) {
      addCurbedGreenBed(root, sx, sz, 4.2, 4.2, TEACHING_AXIS_ANGLE, pbr, false);
    }
  }
  addTiledPavingZone(root, -61, -6, 24, 98, TEACHING_AXIS_ANGLE, 0.086, pbr.warmSandstonePlaza, pbr.curbGranite, 10);
  const eastBridgeheadDisc = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 14.2, 0.2, 28), pbr.warmSandstonePlaza);
  eastBridgeheadDisc.position.set(-67.5, 0.1, -19.5);
  eastBridgeheadDisc.receiveShadow = true;
  root.add(eastBridgeheadDisc);

  // 博雅桥西桥头集散石盘（无缝连接博雅桥西端、德馨亭北栈台与格物路斑马线！）
  const westBridgeheadDisc = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10.2, 0.2, 24), pbr.warmSandstonePlaza);
  westBridgeheadDisc.position.set(-129.8, 0.1, -21.5);
  westBridgeheadDisc.receiveShadow = true;
  root.add(westBridgeheadDisc);

  addTiledPavingZone(root, 68, 22, 46, 86, TEACHING_AXIS_ANGLE, 0.076, pbr.courtyardPaver, pbr.curbGranite, 10);
  addCurbedGreenBed(root, 63, 4, 10, 18, TEACHING_AXIS_ANGLE, pbr, true);
  addCurbedGreenBed(root, 76, -10, 9, 14, TEACHING_AXIS_ANGLE, pbr, true);
  addTiledPavingZone(root, 6, -50, 118, 26, TEACHING_AXIS_ANGLE, 0.078, pbr.granitePlaza, pbr.curbGranite, 11);
  addTiledPavingZone(root, 84, -14, 34, 28, -0.45, 0.086, pbr.warmSandstonePlaza, pbr.curbGranite, 9);

  // 3.2 校训塔（钟楼）复合景观广场 + 临湖观景大平台 + 孔子圣像院落
  addTiledPavingZone(root, -72, 62, 74, 44, TEACHING_AXIS_ANGLE, 0.076, pbr.warmSandstonePlaza, pbr.curbGranite, 10);
  addCurbedGreenBed(root, -52, 46, 14, 6.5, TEACHING_AXIS_ANGLE, pbr, true);
  addCurbedGreenBed(root, -52, 76, 14, 6.5, TEACHING_AXIS_ANGLE, pbr, true);

  const towerPlazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(28.5, 29.2, 0.19, 48), pbr.plazaInlayGranite);
  towerPlazaDisc.position.set(-88, 0.095, 60.4);
  towerPlazaDisc.receiveShadow = true;
  root.add(towerPlazaDisc);
  const towerOuterRing = new THREE.Mesh(new THREE.RingGeometry(24.5, 27.8, 48), pbr.terracottaCladding);
  towerOuterRing.rotation.x = -Math.PI / 2;
  towerOuterRing.position.set(-88, 0.194, 60.4);
  root.add(towerOuterRing);
  const towerInnerRing = new THREE.Mesh(new THREE.RingGeometry(15.2, 17.0, 44), pbr.terracottaCladding);
  towerInnerRing.rotation.x = -Math.PI / 2;
  towerInnerRing.position.set(-88, 0.196, 60.4);
  root.add(towerInnerRing);

  addTiledPavingZone(root, -88, 33.5, 28, 15, TEACHING_AXIS_ANGLE, 0.098, pbr.plazaInlayGranite, pbr.curbGranite, 8);
  addTiledPavingZone(root, -126, 46, 36, 28, TEACHING_AXIS_ANGLE, 0.075, pbr.courtyardPaver, pbr.curbGranite, 9);
  addCurbedGreenBed(root, -138, 56, 8, 12, TEACHING_AXIS_ANGLE, pbr, true);

  const confuciusGroup = new THREE.Group();
  confuciusGroup.position.set(-126, 0, 42);
  const confPad = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.4, 0.26, 8), pbr.plazaInlayGranite);
  confPad.position.y = 0.13;
  confPad.receiveShadow = true;
  confuciusGroup.add(confPad);
  const confPedestal = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.4), pbr.graniteWarm);
  confPedestal.position.y = 1.24;
  confPedestal.castShadow = true;
  confuciusGroup.add(confPedestal);
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.42, metalness: 0.65 });
  const confBody = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 2.65, 14), bronzeMat);
  confBody.position.y = 3.64;
  confBody.castShadow = true;
  confuciusGroup.add(confBody);
  const confHead = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), bronzeMat);
  confHead.position.y = 5.2;
  confHead.castShadow = true;
  confuciusGroup.add(confHead);
  root.add(confuciusGroup);

  // 3.3 中轴礼仪广场群 + 党建红色文化长廊 + 正门升旗广场
  const centralSquareGroup = new THREE.Group();
  centralSquareGroup.position.set(6.2, 0, 154);
  centralSquareGroup.rotation.y = TEACHING_AXIS_ANGLE;
  addTiledPavingZone(centralSquareGroup, 0, 0, 134, 128, 0, 0.082, pbr.plazaInlayGranite, pbr.curbGranite, 13);
  for (const sx of [-38, 38]) {
    for (const sz of [-31, 31]) {
      addCurbedGreenBed(centralSquareGroup, sx, sz, 36, 46, 0, pbr, true);
    }
  }
  root.add(centralSquareGroup);

  root.add(buildRedCultureGallery(pbr));

  addTiledPavingZone(root, 11, 276, 248, 92, TEACHING_AXIS_ANGLE, 0.078, pbr.plazaInlayGranite, pbr.curbGranite, 14);
  addCurbedGreenBed(root, -42, 314, 24, 12, TEACHING_AXIS_ANGLE, pbr, true);
  addCurbedGreenBed(root, 64, 314, 24, 12, TEACHING_AXIS_ANGLE, pbr, true);
  addTiledPavingZone(root, 22, 456, 86, 40, TEACHING_AXIS_ANGLE, 0.086, pbr.plazaInlayGranite, pbr.curbGranite, 11);

  const southWelcomeGroup = new THREE.Group();
  southWelcomeGroup.position.set(16.5, 0, 368);
  southWelcomeGroup.rotation.y = TEACHING_AXIS_ANGLE;
  addTiledPavingZone(southWelcomeGroup, 0, 0, 56, 52, 0, 0.078, pbr.granitePlaza, pbr.curbGranite, 10);
  const welcomeRing = new THREE.Mesh(new THREE.CylinderGeometry(16, 17, 0.36, 36), pbr.graniteWarm);
  welcomeRing.position.y = 0.18;
  welcomeRing.receiveShadow = true;
  southWelcomeGroup.add(welcomeRing);
  const welcomeLawn = new THREE.Mesh(new THREE.CylinderGeometry(13.8, 13.8, 0.44, 36), pbr.hedgeFoliage);
  welcomeLawn.position.y = 0.22;
  southWelcomeGroup.add(welcomeLawn);
  const welcomeFlowers = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 0.5, 32), pbr.bougainvilleaFlower);
  welcomeFlowers.position.y = 0.25;
  southWelcomeGroup.add(welcomeFlowers);
  const flagPedestal = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 4.2), pbr.graniteLight);
  flagPedestal.position.y = 0.62;
  southWelcomeGroup.add(flagPedestal);
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 18.5, 10), pbr.titaniumSilverRoof);
  flagPole.position.y = 9.8;
  flagPole.castShadow = true;
  southWelcomeGroup.add(flagPole);
  const redFlag = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 1.85, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xc81d25, roughness: 0.6 })
  );
  redFlag.position.set(1.45, 17.8, 0);
  southWelcomeGroup.add(redFlag);
  root.add(southWelcomeGroup);

  const ribbonSculpt = new THREE.Group();
  ribbonSculpt.position.set(102, 0, 248);
  addTiledPavingZone(ribbonSculpt, 0, 0, 22, 22, 0, 0.084, pbr.warmSandstonePlaza, pbr.curbGranite, 7);
  const sculptPlinth = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 0.65, 24), pbr.graniteWarm);
  sculptPlinth.position.y = 0.32;
  ribbonSculpt.add(sculptPlinth);
  const globeCore = new THREE.Mesh(new THREE.SphereGeometry(2.05, 20, 16), pbr.graniteLight);
  globeCore.position.y = 2.85;
  globeCore.castShadow = true;
  ribbonSculpt.add(globeCore);
  const redRibbon1 = new THREE.Mesh(
    new THREE.TorusGeometry(2.55, 0.38, 10, 32, Math.PI * 1.45),
    pbr.crimsonCorridor
  );
  redRibbon1.position.y = 2.85;
  redRibbon1.rotation.set(0.58, 0.35, -0.42);
  redRibbon1.castShadow = true;
  ribbonSculpt.add(redRibbon1);
  root.add(ribbonSculpt);

  // 3.4 广大商业中心（广大商中）与东西两座跨街天桥桥头全硬质广场（北缘退让合益围涌南岸生态绿带）
  addTiledPavingZone(root, 122, -56, 38, 34, 0.34, 0.088, pbr.warmSandstonePlaza, pbr.curbGranite, 9);
  addTiledPavingZone(root, 232, -82, 148, 96, 0.34, 0.072, pbr.warmSandstonePlaza, pbr.curbGranite, 11);
  addCurbedGreenBed(root, 178, -42, 16, 5.5, 0.34, pbr, true);
  addCurbedGreenBed(root, 274, -36, 18, 5.5, 0.34, pbr, true);
  addTiledPavingZone(root, 327, -225, 72, 52, 0.34, 0.07, pbr.courtyardPaver, pbr.curbGranite, 10);
  // 学2门（东天桥）南北桥头广场
  addTiledPavingZone(root, 378, 22, 32, 24, -0.14, 0.084, pbr.warmSandstonePlaza, pbr.curbGranite, 9);
  addTiledPavingZone(root, 381, 72, 32, 24, -0.14, 0.084, pbr.warmSandstonePlaza, pbr.curbGranite, 9);

  // 3.5 文科组团、理科组团、体育区及校准后的梅兰竹菊四大U型宿舍组团硬质院落（留出合益围涌生态溪岸绿廊！）
  addTiledPavingZone(root, 272, 245, 295, 175, TEACHING_AXIS_ANGLE, 0.052, pbr.courtyardPaver, pbr.curbGranite, 13);
  addCurbedGreenBed(root, 210, 292, 22, 16, TEACHING_AXIS_ANGLE, pbr, true);
  addCurbedGreenBed(root, 336, 292, 22, 16, TEACHING_AXIS_ANGLE, pbr, true);
  addCurbedGreenBed(root, 268, 192, 28, 14, TEACHING_AXIS_ANGLE, pbr, true);
  addTiledPavingZone(root, 558, 355, 145, 96, -0.18, 0.064, pbr.warmSandstonePlaza, pbr.curbGranite, 12);
  addTiledPavingZone(root, 572, 170, 210, 96, -0.32, 0.058, pbr.courtyardPaver, pbr.curbGranite, 12);
  addCurbedGreenBed(root, 572, 168, 26, 14, -0.32, pbr, true);

  addTiledPavingZone(root, -208, 88, 122, 152, TEACHING_AXIS_ANGLE, 0.054, pbr.courtyardPaver, pbr.curbGranite, 12);
  addCurbedGreenBed(root, -208, 88, 38, 12, TEACHING_AXIS_ANGLE, pbr, true);
  addTiledPavingZone(root, -328, -13.5, 108, 66, 0.12, 0.054, pbr.courtyardPaver, pbr.curbGranite, 11);
  addTiledPavingZone(root, -238, -104, 114, 72, 0.12, 0.054, pbr.courtyardPaver, pbr.curbGranite, 11);
  addTiledPavingZone(root, -148, -184, 126, 86, 0.18, 0.064, pbr.granitePlaza, pbr.curbGranite, 11);
  addTiledPavingZone(root, -238, -296, 138, 94, 0.22, 0.06, pbr.granitePlaza, pbr.curbGranite, 12);

  addTiledPavingZone(root, 165, -438, 126, 102, -0.35, 0.064, pbr.granitePlaza, pbr.curbGranite, 12);
  addTiledPavingZone(root, -16, -422, 196, 142, -0.22, 0.052, pbr.courtyardPaver, pbr.curbGranite, 14);

  // 生活区六大居住组团院落透水砖铺装（严格退让红棉路、广大路、菊兰北路与合益围涌明涌滨水绿廊）
  addTiledPavingZone(root, 275.8, -297.3, 154, 114, 0.18, 0.048, pbr.courtyardPaver, pbr.curbGranite, 12); // 菊苑1–5栋
  addTiledPavingZone(root, 285.1, -418.0, 118, 72, 0.14, 0.052, pbr.warmSandstonePlaza, pbr.curbGranite, 11); // 学4门研究生宿舍区(B21-B23)
  addTiledPavingZone(root, 528.0, -275.2, 158, 116, 0.16, 0.048, pbr.courtyardPaver, pbr.curbGranite, 12); // 兰苑1–5栋
  addTiledPavingZone(root, 600.8, -106.8, 138, 52, -0.08, 0.052, pbr.warmSandstonePlaza, pbr.curbGranite, 10); // 榕轩研究生/教工公寓区
  addTiledPavingZone(root, 415.3, -51.5, 158, 110, -0.08, 0.048, pbr.courtyardPaver, pbr.curbGranite, 12); // 竹苑1–5栋
  addTiledPavingZone(root, 636.7, -0.6, 212, 104, -0.08, 0.048, pbr.courtyardPaver, pbr.curbGranite, 12); // 梅苑1–4/7–10栋

  addTiledPavingZone(root, 439.9, -184.4, 52, 34, -0.06, 0.072, pbr.granitePlaza, pbr.curbGranite, 9); // 校医室
  addTiledPavingZone(root, 491.1, -182.2, 42, 26, -0.06, 0.068, pbr.granitePlaza, pbr.curbGranite, 8); // 中快递驿站
  addTiledPavingZone(root, 582.4, -199.8, 86, 58, 0.34, 0.072, pbr.warmSandstonePlaza, pbr.curbGranite, 10); // 兰苑饭堂
  addTiledPavingZone(root, 818.2, -20.9, 76, 54, -0.38, 0.072, pbr.warmSandstonePlaza, pbr.curbGranite, 10); // 梅苑饭堂
  addTiledPavingZone(root, 374.3, -388.1, 46, 28, 0.14, 0.068, pbr.granitePlaza, pbr.curbGranite, 8); // 北快递驿站

  // =========================================================================
  // 4. 广州大学 1:1 五级立体校道系统（深灰沥青干道 + 浅灰拉毛水泥混凝土道 + 盲道步道 + 透水红砖碧道）
  // =========================================================================
  const trafficCurves = new Map<string, THREE.CatmullRomCurve3>();
  const carriagewaySamples: SampledCarriageway[] = [];

  const roadConfigs: Array<{ road: RoadPolyline; yRoad: number }> = [];
  for (const road of CAMPUS_ROADS) {
    const isSmooth = road.isCurveSmooth !== false;
    const mat =
      road.type === 'pedestrian_axis'
        ? pbr.plazaInlayGranite
        : road.type === 'warm_plaza_walk'
          ? pbr.warmSandstonePlaza
          : road.type === 'campus_walkway'
            ? pbr.brickWalkway
            : road.type === 'concrete_lane'
              ? pbr.concreteRoad
              : road.type === 'greenway'
                ? pbr.greenwayRedAsphalt
                : road.type === 'municipal_arterial' || road.type === 'municipal_ring'
                  ? pbr.asphaltArterial
                  : pbr.asphaltCampus;

    const yRoad =
      road.type === 'municipal_arterial'
        ? 0.148
        : road.type === 'municipal_ring'
          ? 0.142
          : road.type === 'campus_main'
            ? 0.136
            : road.type === 'campus_loop'
              ? 0.132
              : road.type === 'greenway'
                ? 0.152
                : road.type === 'warm_plaza_walk'
                  ? 0.124
                  : road.type === 'campus_walkway'
                    ? 0.12
                    : road.type === 'concrete_lane'
                      ? 0.116
                      : 0.112;

    const { geo, curve, samples } = createExtrudedRibbonGeometry({
      pts2d: road.points,
      width: road.width,
      yTop: yRoad,
      yBottom: -0.02,
      isSmooth,
      uvTileLength:
        road.type === 'campus_walkway' || road.type === 'warm_plaza_walk'
          ? 8
          : road.type === 'concrete_lane'
            ? 11
            : road.type === 'greenway'
              ? 10
              : Math.max(16, road.width * 1.4)
    });

    const roadMesh = new THREE.Mesh(geo, mat);
    roadMesh.receiveShadow = true;
    root.add(roadMesh);

    trafficCurves.set(road.id, curve);
    carriagewaySamples.push({
      id: road.id,
      halfWidth: road.width * 0.5,
      samples
    });
    roadConfigs.push({ road, yRoad });

    if (road.hasMedian) {
      const medW = road.width >= 30 ? 3.6 : 2.0;
      const { geo: medCurbGeo } = createExtrudedRibbonGeometry({
        pts2d: road.points,
        width: medW + 0.45,
        yTop: yRoad + 0.15,
        yBottom: yRoad,
        isSmooth,
        uvTileLength: 6
      });
      const medCurb = new THREE.Mesh(medCurbGeo, pbr.curbGranite);
      medCurb.castShadow = true;
      medCurb.receiveShadow = true;
      root.add(medCurb);

      const { geo: medLawnGeo } = createExtrudedRibbonGeometry({
        pts2d: road.points,
        width: medW,
        yTop: yRoad + 0.24,
        yBottom: yRoad + 0.12,
        isSmooth,
        uvTileLength: 12
      });
      const medLawn = new THREE.Mesh(medLawnGeo, pbr.hedgeFoliage);
      medLawn.receiveShadow = true;
      root.add(medLawn);
    }
  }

  for (const { road, yRoad } of roadConfigs) {
    const isSmooth = road.isCurveSmooth !== false;
    const sw = road.sidewalkWidth ?? 0;

    if (road.hasCurb) {
      const curbW = 0.3;
      const curbY = yRoad + 0.058;
      for (const side of [-1, 1]) {
        const { geo: curbGeo } = createExtrudedRibbonGeometry({
          pts2d: road.points,
          width: curbW,
          yTop: curbY,
          yBottom: -0.02,
          lateralOffset: side * (road.width * 0.5 + curbW * 0.5),
          isSmooth,
          uvTileLength: 4,
          depressAtCarriageways: carriagewaySamples,
          selfRoadId: road.id
        });
        const curbMesh = new THREE.Mesh(curbGeo, pbr.curbGranite);
        curbMesh.castShadow = true;
        curbMesh.receiveShadow = true;
        root.add(curbMesh);
      }
    }

    if (sw > 0.2) {
      const swY = yRoad + 0.048;
      const curbOffset = road.hasCurb ? 0.3 : 0;
      for (const side of [-1, 1]) {
        const { geo: swGeo } = createExtrudedRibbonGeometry({
          pts2d: road.points,
          width: sw,
          yTop: swY,
          yBottom: -0.02,
          lateralOffset: side * (road.width * 0.5 + curbOffset + sw * 0.5),
          isSmooth,
          uvTileLength: 5,
          depressAtCarriageways: carriagewaySamples,
          selfRoadId: road.id
        });
        const swMesh = new THREE.Mesh(swGeo, pbr.sidewalkTile);
        swMesh.receiveShadow = true;
        root.add(swMesh);
      }
    }
  }

  // 道路交叉口转弯导流圆角盘（顶面精确对齐 y=0.133m，配 polygonOffset 防闪烁）
  const endpointBuckets = new Map<string, { x: number; z: number; maxW: number; count: number }>();
  for (const road of CAMPUS_ROADS) {
    const isAsphalt =
      road.type === 'municipal_arterial' ||
      road.type === 'municipal_ring' ||
      road.type === 'campus_main' ||
      road.type === 'campus_loop';
    if (!isAsphalt) continue;
    for (const [px, pz] of [road.points[0], road.points[road.points.length - 1]]) {
      const key = `${Math.round(px / 5) * 5}_${Math.round(pz / 5) * 5}`;
      const prev = endpointBuckets.get(key);
      if (prev) {
        prev.count += 1;
        prev.maxW = Math.max(prev.maxW, road.width);
      } else {
        endpointBuckets.set(key, { x: px, z: pz, maxW: road.width, count: 1 });
      }
    }
  }
  for (const junc of endpointBuckets.values()) {
    const r = junc.count >= 2 ? junc.maxW * 0.78 : junc.maxW * 0.54;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.133, 28), pbr.asphaltPlain);
    disc.position.set(junc.x, 0.0665, junc.z);
    disc.receiveShadow = true;
    root.add(disc);
  }

  // =========================================================================
  // 5. 全校建筑门前硬质入户铺装 + 底部接触阴影 (Contact AO)
  // =========================================================================
  const skipApronIds = new Set([
    'zhishan-lake',
    'heyiwei-stream',
    'dexin-pavilion',
    'boya-bridge',
    'julan-bridge',
    'zhonghuan-overpass',
    'east-zhonghuan-overpass',
    'motto-tower',
    'main-gate',
    'west-gate',
    'south1-gate',
    'xue4-gate'
  ]);

  for (const b of BUILDING_REGISTRY) {
    if (skipApronIds.has(b.id)) continue;

    const aoDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(b.dimensions.length + 18, b.dimensions.width + 18),
      pbr.treeShadowAo
    );
    aoDisc.rotation.x = -Math.PI / 2;
    aoDisc.rotation.z = -b.rotationY;
    aoDisc.position.set(b.meterPos.x, 0.032, b.meterPos.z);
    root.add(aoDisc);

    // 宿舍苑区已由上方大尺度院落与内部水泥内街精细覆盖，避免重复整块盖住组团水泥内街！
    if (b.zone !== 'living_dorm') {
      const padW = Math.min(b.dimensions.length * 0.96, b.dimensions.length + 10);
      const padD = Math.min(b.dimensions.width * 0.96, b.dimensions.width + 10);
      addTiledPavingZone(
        root,
        b.meterPos.x,
        b.meterPos.z,
        padW,
        padD,
        b.rotationY,
        0.082,
        b.zone === 'commerce_service' ? pbr.warmSandstonePlaza : pbr.granitePlaza,
        pbr.curbGranite,
        9
      );
    }

    const entry = getBuildingEntryPoint(b.id);
    if (!entry) continue;

    let nearestX = entry.x;
    let nearestZ = entry.z;
    let bestDist = Infinity;

    for (const cw of carriagewaySamples) {
      if (cw.id === 'middle-ring-west' || cw.id === 'outer-ring-west' || cw.id === 'riverside-greenway') {
        continue;
      }
      for (const [sx, sz] of cw.samples) {
        const d = Math.hypot(sx - entry.x, sz - entry.z);
        if (d < bestDist) {
          bestDist = d;
          nearestX = sx;
          nearestZ = sz;
        }
      }
    }

    if (bestDist > 3.0 && bestDist < 72 && b.zone !== 'living_dorm') {
      const connW = b.priority === 1 ? 10.2 : 7.4;
      const { geo: connGeo } = createExtrudedRibbonGeometry({
        pts2d: [
          [b.meterPos.x * 0.25 + entry.x * 0.75, b.meterPos.z * 0.25 + entry.z * 0.75],
          [entry.x, entry.z],
          [nearestX, nearestZ]
        ],
        width: connW,
        yTop: 0.114,
        yBottom: -0.02,
        isSmooth: false,
        uvTileLength: 7
      });
      const connMesh = new THREE.Mesh(
        connGeo,
        b.zone === 'living_canteen' ? pbr.concreteRoad : pbr.warmSandstonePlaza
      );
      connMesh.receiveShadow = true;
      root.add(connMesh);
    }
  }

  // =========================================================================
  // 6. 校道交通工程细节（26处斑马线、6处消防通道禁停黄格、减速带、路名指路牌、公交站亭、4座划线停车场）
  // =========================================================================
  for (const cw of CAMPUS_CROSSWALKS) {
    const cwMesh = new THREE.Mesh(new THREE.PlaneGeometry(cw.width, cw.length), pbr.crosswalkMarking);
    cwMesh.rotation.x = -Math.PI / 2;
    cwMesh.rotation.z = cw.rotY;
    cwMesh.position.set(cw.x, 0.156, cw.z);
    cwMesh.receiveShadow = true;
    root.add(cwMesh);
  }

  for (const fl of CAMPUS_FIRE_LANES) {
    const flMesh = new THREE.Mesh(new THREE.PlaneGeometry(fl.width, fl.length), pbr.fireLaneMarking);
    flMesh.rotation.x = -Math.PI / 2;
    flMesh.rotation.z = fl.rotY;
    flMesh.position.set(fl.x, 0.146, fl.z);
    flMesh.receiveShadow = true;
    root.add(flMesh);
  }

  const bumpBlackMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.78 });
  const bumpYellowMat = new THREE.MeshStandardMaterial({ color: 0xdca028, roughness: 0.65 });
  for (const sb of CAMPUS_SPEED_BUMPS) {
    const bg = new THREE.Group();
    bg.position.set(sb.x, 0.138, sb.z);
    bg.rotation.y = sb.rotY;
    const segCount = Math.max(6, Math.floor(sb.width / 0.85));
    const segW = sb.width / segCount;
    for (let i = 0; i < segCount; i++) {
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(segW * 0.94, 0.055, 0.38),
        i % 2 === 0 ? bumpYellowMat : bumpBlackMat
      );
      seg.position.set(-sb.width * 0.5 + (i + 0.5) * segW, 0.025, 0);
      seg.castShadow = true;
      bg.add(seg);
    }
    root.add(bg);
  }

  for (const rs of CAMPUS_ROAD_SIGNS) {
    const post = buildCampusRoadSignPost(rs.roadName, rs.enName, rs.dirHint, pbr);
    post.position.set(rs.x, 0.12, rs.z);
    post.rotation.y = rs.rotY;
    root.add(post);
  }

  for (const bs of CAMPUS_BUS_STOPS) {
    const shelter = buildHemcBusStopShelter(bs.stationName, bs.routesLabel, pbr);
    shelter.position.set(bs.x, 0.12, bs.z);
    shelter.rotation.y = bs.rotY;
    root.add(shelter);
  }

  root.add(buildSurfaceParkingLot(-136, 260, 0.046, 28, 15, [1, 3, 2, 4], pbr));
  root.add(buildSurfaceParkingLot(-205, -158, 0.14, 31, 15, [2, 1, 4, 0], pbr));
  root.add(buildSurfaceParkingLot(206, -482, -0.35, 30, 14, [0, 2, 3, 1], pbr));
  root.add(buildSurfaceParkingLot(658, -204, 0.05, 28, 15, [3, 0, 2, 1], pbr));

  // =========================================================================
  // 7. 【至善湖（中心湖）非规则 21 湾岸线 + 岸线距离深浅蓝色水体 + 博雅桥 + 德馨亭】
  // =========================================================================
  const lakeRec = BUILDING_MAP.get('zhishan-lake')!;
  const lakeGroup = new THREE.Group();
  lakeGroup.position.set(lakeRec.meterPos.x, 0, lakeRec.meterPos.z);

  const lakeShoreLocalXZ: Array<[number, number]> = [
    [39.5, 58.0],
    [38.2, 36.0],
    [35.8, 17.4],   // 博雅桥东桥头
    [38.8, 1.0],
    [43.5, -24.0],  // 东北荷花大湾
    [38.0, -54.0],
    [16.0, -73.0],
    [4.5, -84.0],   // 合益围涌北进水口东岸
    [-1.5, -104.0],
    [-15.5, -104.0],
    [-16.5, -83.0], // 合益围涌北进水口西岸
    [-33.5, -68.0],
    [-38.5, -42.0],
    [-31.0, -16.0],
    [-19.2, 3.0],   // 德馨亭突出岬角
    [-18.0, 15.5],  // 博雅桥西桥头收窄腰
    [-30.5, 31.0],  // 西出水口与垂榕生态水湾
    [-27.5, 55.0],
    [-8.0, 66.5],
    [19.5, 60.5],
    [33.0, 64.0]
  ];

  const lakeSpline2D = new THREE.SplineCurve(
    lakeShoreLocalXZ.map(([lx, lz]) => new THREE.Vector2(lx, -lz))
  );
  const smoothShorePts = lakeSpline2D.getPoints(160);
  const lakeShape = new THREE.Shape(smoothShorePts);
  lakeShape.closePath();

  // 7.1 花岗岩压顶与青石水位线双层驳岸
  const rimGeo = new THREE.ExtrudeGeometry(lakeShape, {
    depth: 0.46,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 1.85,
    bevelSegments: 2
  });
  rimGeo.rotateX(-Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, pbr.graniteWarm);
  rimMesh.position.y = 0.02;
  rimMesh.receiveShadow = true;
  lakeGroup.add(rimMesh);

  // 7.2 近岸水下青石鹅卵石浅水滩衬底 (y = 0.425m)
  const shallowGeo = new THREE.ShapeGeometry(lakeShape, 64);
  shallowGeo.rotateX(-Math.PI / 2);
  const sPos = shallowGeo.attributes.position;
  const sUv = new Float32Array(sPos.count * 2);
  for (let i = 0; i < sPos.count; i++) {
    sUv[i * 2] = sPos.getX(i) / 8.0;
    sUv[i * 2 + 1] = sPos.getZ(i) / 8.0;
  }
  shallowGeo.setAttribute('uv', new THREE.BufferAttribute(sUv, 2));
  const shallowMesh = new THREE.Mesh(shallowGeo, pbr.lakeShallowBed);
  shallowMesh.position.y = 0.425;
  lakeGroup.add(shallowMesh);

  // 7.3 主湖面：基于岸线距离自动细分的浅蓝青 -> 晴空蔚蓝 -> 深邃宝蓝真实水体网格 (y = 0.475m)
  const innerWaterPts = smoothShorePts.map((pt) => new THREE.Vector2(pt.x * 0.962, pt.y * 0.974));
  const shoreSamplesXZ: Array<[number, number]> = smoothShorePts.map((pt) => [pt.x * 0.962, -pt.y * 0.974]);
  shoreSamplesXZ.push(shoreSamplesXZ[0]);
  const waterGeo = createShoreGradatedLakeWaterGeometry(
    innerWaterPts,
    shoreSamplesXZ,
    lakeRec.meterPos.x,
    lakeRec.meterPos.z,
    5.6
  );
  const waterMesh = new THREE.Mesh(waterGeo, pbr.lakeWater);
  waterMesh.position.y = 0.475;
  lakeGroup.add(waterMesh);

  // 7.4 北端合益围涌连湖水口单孔青石拱涵桥
  const northCulvert = new THREE.Group();
  northCulvert.position.set(-8.5, 0, -86.5);
  const culvertDeck = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.36, 6.8), pbr.graniteLight);
  culvertDeck.position.y = 0.88;
  culvertDeck.castShadow = true;
  culvertDeck.receiveShadow = true;
  northCulvert.add(culvertDeck);
  for (const sideZ of [-3.15, 3.15]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.78, 0.24), pbr.graniteWarm);
    rail.position.set(0, 1.34, sideZ);
    northCulvert.add(rail);
  }
  lakeGroup.add(northCulvert);

  // 7.5 图书馆西岸亲水柚木观景台 & 北湾挑台
  const eastTimberDeck = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.26, 32), pbr.teakTimber);
  eastTimberDeck.position.set(37.6, 0.6, 34);
  eastTimberDeck.receiveShadow = true;
  lakeGroup.add(eastTimberDeck);

  const northViewDeck = new THREE.Mesh(new THREE.BoxGeometry(18, 0.26, 6.4), pbr.teakTimber);
  northViewDeck.position.set(22, 0.6, -68);
  northViewDeck.receiveShadow = true;
  lakeGroup.add(northViewDeck);

  // 7.6 东/南岸雕花石质望柱护栏 & 西北岸自然黄蜡景石
  const perimeterSampleCount = 84;
  for (let i = 0; i < perimeterSampleCount; i++) {
    const p0 = smoothShorePts[Math.floor((i / perimeterSampleCount) * smoothShorePts.length)];
    const p1 =
      smoothShorePts[
        Math.floor((((i + 1) % perimeterSampleCount) / perimeterSampleCount) * smoothShorePts.length)
      ];
    const lx0 = p0.x * 1.035;
    const lz0 = -p0.y * 1.025;
    const lx1 = p1.x * 1.035;
    const lz1 = -p1.y * 1.025;

    const atEastBridgeOpening = Math.abs(lz0 - 17.4) < 5.5 && lx0 > 20;
    const atWestBridgeOpening = Math.abs(lz0 - 15.5) < 6.5 && lx0 < -5;
    const atNorthCanal = lz0 < -80;
    const atWestOutfall = Math.abs(lz0 - 29) < 5.5 && lx0 < -20;
    if (atEastBridgeOpening || atWestBridgeOpening || atNorthCanal || atWestOutfall) continue;

    if (lx0 > 14 || lz0 > 52) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.96, 0.26), pbr.graniteLight);
      post.position.set(lx0, 0.92, lz0);
      post.castShadow = true;
      lakeGroup.add(post);

      const segLen = Math.hypot(lx1 - lx0, lz1 - lz0);
      if (segLen < 14) {
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, segLen), pbr.graniteWarm);
        topBar.position.set((lx0 + lx1) * 0.5, 1.22, (lz0 + lz1) * 0.5);
        topBar.rotation.y = Math.atan2(lx1 - lx0, lz1 - lz0);
        lakeGroup.add(topBar);

        const lowBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, segLen), pbr.graniteWarm);
        lowBar.position.set((lx0 + lx1) * 0.5, 0.78, (lz0 + lz1) * 0.5);
        lowBar.rotation.y = Math.atan2(lx1 - lx0, lz1 - lz0);
        lakeGroup.add(lowBar);
      }
    } else if (i % 2 === 0 && lx0 < -18) {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.85 + (i % 3) * 0.38, 0),
        pbr.graniteWarm
      );
      rock.scale.set(1.35, 0.68, 1.1);
      rock.position.set(lx0 * 0.97, 0.56, lz0 * 0.97);
      rock.castShadow = true;
      lakeGroup.add(rock);
    }
  }

  // 7.7 湖湾浅水睡莲荷叶与菖蒲群落
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x2f6338, roughness: 0.72 });
  const flowerDotMat = new THREE.MeshStandardMaterial({ color: 0xe68ab8, roughness: 0.6 });
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x466d35, roughness: 0.88 });
  const lotusClusters: Array<[number, number]> = [
    [35, -24],
    [31, -44],
    [-29, -46],
    [-24, -22],
    [-24, 38],
    [-8, 58],
    [29, 52]
  ];
  for (const [lx, lz] of lotusClusters) {
    for (let k = 0; k < 8; k++) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.55 + (k % 3) * 0.24, 10), lilyMat);
      pad.rotation.x = -Math.PI / 2;
      const px = lx + Math.cos(k * 1.1) * (1.2 + k * 0.36);
      const pz = lz + Math.sin(k * 1.3) * (1.2 + k * 0.36);
      pad.position.set(px, 0.49, pz);
      lakeGroup.add(pad);
      if (k % 3 === 0) {
        const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), flowerDotMat);
        lotus.position.set(px, 0.55, pz);
        lakeGroup.add(lotus);
      }
    }
    const reed = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.75, 7), reedMat);
    reed.position.set(lx * 1.05, 0.98, lz * 1.03);
    lakeGroup.add(reed);
  }

  tagBuildingPickable(lakeGroup, 'zhishan-lake', pickables);
  root.add(lakeGroup);

  // 7.8 加载跨湖【博雅桥】与西岸【德馨亭】
  const boyaLakeBridge = buildBoyaLakeBridge(pbr);
  tagBuildingPickable(boyaLakeBridge, 'boya-bridge', pickables);
  root.add(boyaLakeBridge);
  if (collisions) {
    collisions.addBoxCollider(-98.9, -20.5, 60, 7.2, -0.035, 1.85, true, 0);
  }

  const dexinPavilion = buildDexinPavilionNode(pbr);
  tagBuildingPickable(dexinPavilion, 'dexin-pavilion', pickables);
  root.add(dexinPavilion);

  // 7.9 构建 1390m【合益围涌】“明涌（菊兰溪）+ 广大路暗涵 + 至善湖连湖”水系（路面绝对优先展示在外层！）
  buildHeyiweiCompleteWaterwaySystem(root, pbr, pickables, carriagewaySamples, collisions);

  // 7.10 至善湖黑天鹅群
  const swanConfigs: Array<[number, number, number, number, number, number]> = [
    [-6, -34, 11, 14, 0.17, 0],
    [-1, -28, 10, 12, 0.17, 0.48],
    [8, 36, 11, 12, -0.15, 1.8],
    [13, 40, 9, 10, -0.15, 2.3]
  ];
  for (const [cx, cz, rx, rz, spd, ph] of swanConfigs) {
    const sMesh = createBlackSwanMesh();
    sMesh.position.set(lakeRec.meterPos.x + cx, 0.475, lakeRec.meterPos.z + cz);
    root.add(sMesh);
    swans.push({
      group: sMesh,
      centerX: lakeRec.meterPos.x + cx,
      centerZ: lakeRec.meterPos.z + cz,
      radiusX: rx,
      radiusZ: rz,
      speed: spd,
      phase: ph
    });
  }

  // 8. 市政环路公交车 + 校内通勤电瓶车
  const midCurve = trafficCurves.get('middle-ring-west');
  const outCurve = trafficCurves.get('outer-ring-west');
  const guangdaCurve = trafficCurves.get('guangda-road');
  const southRingCurve = trafficCurves.get('campus-ring-south');

  if (midCurve) {
    for (const [t0, spd, hex, kind, off] of [
      [0.12, 0.015, 0x2f5d50, 'bus', 6.2],
      [0.52, -0.014, 0x3b5978, 'bus', -6.2],
      [0.28, 0.024, 0x4b5563, 'car', 9.8],
      [0.74, -0.022, 0xcbd5e1, 'car', -9.8]
    ] as Array<[number, number, number, 'bus' | 'car', number]>) {
      const m = createLowSatVehicle(hex, kind, pbr);
      root.add(m);
      traffic.push({ mesh: m, path: midCurve, t: t0, speedT: spd, laneOffset: off });
    }
  }
  if (outCurve) {
    for (const [t0, spd, hex, kind, off] of [
      [0.22, 0.013, 0x7c3f38, 'bus', 4.8],
      [0.64, -0.019, 0x334155, 'car', -4.8]
    ] as Array<[number, number, number, 'bus' | 'car', number]>) {
      const m = createLowSatVehicle(hex, kind, pbr);
      root.add(m);
      traffic.push({ mesh: m, path: outCurve, t: t0, speedT: spd, laneOffset: off });
    }
  }
  if (guangdaCurve) {
    const shuttle1 = createLowSatVehicle(0x1f5a73, 'shuttle', pbr);
    root.add(shuttle1);
    traffic.push({ mesh: shuttle1, path: guangdaCurve, t: 0.18, speedT: 0.014, laneOffset: 3.1 });
  }
  if (southRingCurve) {
    const shuttle2 = createLowSatVehicle(0x882c38, 'shuttle', pbr);
    root.add(shuttle2);
    traffic.push({ mesh: shuttle2, path: southRingCurve, t: 0.35, speedT: 0.011, laneOffset: 2.8 });
  }

  return { swans, traffic, carriagewaySamples };
}
