import { createLake } from './lake';
import { shore, lagoon, islet, island, upstream, culvert, inlet, outfall, boya, bridgeHeight } from '../data/campusSurvey';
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

export const HEYIWEI_UPSTREAM_PTS = upstream;
export const HEYIWEI_CULVERT_PTS = culvert;
export const HEYIWEI_TEACHING_INLET_PTS = inlet;
export const HEYIWEI_WEST_OUTFALL_PTS = outfall;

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
  shape.holes.push(new THREE.Path(islet.map(([x,z])=>new THREE.Vector2(x,-z))));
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

  const cShallow = new THREE.Color(0x547c70); // 近岸清透浅水蓝绿
  const cMidShallow = new THREE.Color(0x336b69); // 晴空反射蔚蓝
  const cMidDeep = new THREE.Color(0x275d64); // 湖中深蔚蓝
  const cDeep = new THREE.Color(0x1b4c58); // 湖心深邃宝蓝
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
  const colBank = new THREE.Color(0x648674);
  const colMid = new THREE.Color(0x527868);
  const colCenter = new THREE.Color(0x35645c);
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
 * 跨湖步桥采用分段曲线，桥西端北侧预留通往亭子的开口。
 */
function buildBoyaLakeBridge(pbr: PbrMaterialLibrary): THREE.Group {
  const bridge = new THREE.Group();
  const span = boya.east-boya.west;
  bridge.position.set((boya.west+boya.east)/2,0,boya.z);
  const concrete = new THREE.MeshStandardMaterial({color:0xd8d8cf, roughness:.82});
  const steel = new THREE.MeshStandardMaterial({color:0x788785, metalness:.56, roughness:.35});
  function beam(g: THREE.Group, w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material){
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
    m.position.set(x,y,z);g.add(m);
  }
  for(let i=0;i<40;i++){
    const y=bridgeHeight(i/40), next=bridgeHeight((i+1)/40);
    const segment=new THREE.Group();
    segment.position.set(span*((i+.5)/40-.5),(y+next)/2,0);
    segment.rotation.z=Math.atan2(next-y,span/40);
    const len=Math.hypot(span/40,next-y)+.009;
    beam(segment,len,.56,5.4,0,-.36,0,concrete);
    beam(segment,len,.09,5.02,0,-.044,0,pbr.teakTimber);
    for(const side of [-1,1]){
      if (side===-1 && i>=6 && i<=9) continue;
      beam(segment,.053,1.12,.06,-len/2,.53,side*2.45,steel);
      for(let k=1;k<=5;k++) beam(segment,len,.024,.024,0,k*.173,side*2.45,steel);
      beam(segment,len,.085,.095,0,1.08,side*2.45,pbr.teakTimber);
    }
    if([4,9,14,25,30,35].includes(i)) for(const z of [-1.88,1.88]){
      beam(bridge,.64,y,.68,segment.position.x,y/2-.46,z,concrete);
    }
    bridge.add(segment);
  }
  for(const side of [-1,1]){
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(3.2,.63),
      getArchitecturalPlaqueMaterial('博 雅 桥','BOYA BRIDGE','#252c31','#f3eee1'));
    plaque.position.set(0,bridgeHeight(.5)-.35,side*2.74);
    if(side<0) plaque.rotation.y=Math.PI;
    bridge.add(plaque);
    for(let i=0;i<5;i++) {
      const h=.76-.135*i;
      beam(bridge,.62,h,5.6,side*(span/2+.3+i*.62),h/2,0,concrete);
    }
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

  const wood=new THREE.MeshStandardMaterial({color:0x784638,roughness:.64});
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(7.4,7.4,.58,40),pbr.teakTimber);
  platform.position.y=.47;
  node.add(platform);
  const walk=new THREE.Mesh(new THREE.BoxGeometry(4.6,.5,10),pbr.teakTimber);
  walk.position.set(0,.51,8);
  node.add(walk);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    if (Math.cos(a)>.91) continue;
    const rail=new THREE.Group();
    rail.position.set(7.12*Math.sin(a),.76,7.12*Math.cos(a));
    rail.rotation.y=a;
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.045,.05,1.1,8),pbr.structuralSteelDark);
    post.position.y=.55;rail.add(post);
    for(let j=1;j<=5;j++){
      const bar=new THREE.Mesh(new THREE.BoxGeometry(1.45,j===5?.085:.035,.06),j===5?pbr.teakTimber:pbr.structuralSteelDark);
      bar.position.y=.21*j;rail.add(bar);
    }
    node.add(rail);
  }
  for(let j=-8;j<=8;j++){
    const plank=new THREE.Mesh(new THREE.BoxGeometry(.245,.046,5.5),pbr.teakTimber);
    plank.position.set(.25*j,.785,9.15);node.add(plank);
  }
  for(const sign of [-1,1]){
    for(let j=0;j<=3;j++){
      const upright=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1.1,8),pbr.structuralSteelDark);
      upright.position.set(sign*2.16,1.3,7+j*1.03);node.add(upright);
    }
    for(let j=1;j<=5;j++){
      const bar=new THREE.Mesh(new THREE.BoxGeometry(.06,j===5?.09:.028,3.25),j===5?wood:pbr.structuralSteelDark);
      bar.position.set(sign*2.16,.76+.21*j,8.52);node.add(bar);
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

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 3.65, 12), wood);
    col.position.set(cx, 3.12, cz);
    col.castShadow = true;
    node.add(col);

    if (i !== 0 && i !== 1 && i !== 4) {
      const ma = a + Math.PI / 6;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.14, 0.48), pbr.teakTimber);
      seat.position.set(Math.cos(ma) * 4.02, 1.54, Math.sin(ma) * 4.02);
      seat.rotation.y = -ma + Math.PI / 2;
      node.add(seat);

      const backrest = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.42, 0.1), wood);
      backrest.position.set(Math.cos(ma) * 4.24, 1.85, Math.sin(ma) * 4.24);
      backrest.rotation.y = -ma + Math.PI / 2;
      backrest.rotation.x = 0.16;
      node.add(backrest);
    }

    const ma = a + Math.PI / 6;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.34, 0.24), wood);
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
    color: 0x674537,
    roughness: 0.58,
    metalness: 0.18
  });
  const goldFinialMat = new THREE.MeshStandardMaterial({
    color: 0x69462f,
    roughness: 0.28,
    metalness: 0.72
  });

  const lowerEave = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 6.25, 1.35, 6), tileRoofMat);
  lowerEave.position.y = 5.56;
  lowerEave.rotation.y=Math.PI/6;
  lowerEave.castShadow = true;
  node.add(lowerEave);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hip = new THREE.Mesh(new THREE.BoxGeometry(2.81,.13,.17),wood);
    hip.position.set(Math.cos(a)*5.05,5.61,Math.sin(a)*5.05);
    hip.rotation.y=-a;hip.rotation.z=-.51;node.add(hip);
    const bay=new THREE.Group();
    bay.rotation.y=Math.PI/3*i;
    bay.position.set(2.69*Math.sin(bay.rotation.y),7.03,2.69*Math.cos(bay.rotation.y));
    for(let j=-3;j<=3;j++){
      const post=new THREE.Mesh(new THREE.BoxGeometry(.09,1.72,.1),wood);
      post.position.x=j*.51;
      bay.add(post);
    }
    for(const side of [-1,1]){
      const brace=new THREE.Mesh(new THREE.BoxGeometry(2.16,.085,.14),wood);
      brace.rotation.z=side*.8;bay.add(brace);
    }
    node.add(bay);
  }
  const upperRoof=new THREE.Mesh(new THREE.ConeGeometry(4.23,1.85,6),tileRoofMat);
  upperRoof.position.y=8.78;
  upperRoof.rotation.y=Math.PI/6;
  upperRoof.castShadow=true;node.add(upperRoof);

  const finialBase = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), goldFinialMat);
  finialBase.position.y = 9.72;
  node.add(finialBase);
  const finialSpire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 8), goldFinialMat);
  finialSpire.position.y = 10.1;
  node.add(finialSpire);

  const pavPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.45, 0.78),
    getArchitecturalPlaqueMaterial('德 馨 亭', '', '#20382f', '#f8d88c')
  );
  pavPlaque.position.set(0,4.54,4.19);
  node.add(pavPlaque);

  return node;
}

/**
 * 构建横跨菊二宿舍/菊苑饭堂与兰苑之间合益围涌的校园拱形景观人行桥 —— 【菊兰步桥】
 * （专门为宿舍生活区溪流设计的岭南单孔青石拱券 + 防滑木栈面 + 石望柱栏杆 + 两岸桥头平台，显著区别于博雅桥与跨街钢天桥）
 */
function buildJulanCreekFootbridge(pbr: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.position.set(404,0,-220);
  g.rotation.y = -.65;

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
 * 明涌与暗涵走向采用不同的模拟方式。
 * 道路通过水道的位置需要进一步核对。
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
            Math.hypot(rx - 404, rz + 220) < 9.0 ||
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
      yTop: 0.13,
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
      .23,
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

  tagBuildingPickable(streamRoot, 'heyiwei-stream', pickables);
  root.add(streamRoot);

  // F. 挂载独立可点击的【菊兰步桥】（菊二宿舍/菊苑饭堂 ↔ 兰苑1栋 7-11）
  const julanFootbridge = buildJulanCreekFootbridge(pbr);
  tagBuildingPickable(julanFootbridge, 'julan-bridge', pickables);
  root.add(julanFootbridge);


  // G. 道路平顺跨过明涌处的路侧石质涵桥护栏（无凸起桥坡、不遮挡外层路面，支持第一人称直接通行！）
  const flushCulvertCrossings: Array<[number, number, number, number, number, number]> = [
    [-150,-321,-.45,16,14,2],
    [-256,-445,-.9,19,22,3],
    [376,-159,1.12,16,14,2]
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
  const riverPlane = new THREE.Mesh(new THREE.PlaneGeometry(7500, 7500), pbr.pearlRiverWater);
  riverPlane.rotation.x = -Math.PI / 2;
  riverPlane.position.set(150, -1.35, 120);
  root.add(riverPlane);

  // 2. 小谷围岛西南扇区非矩形生态绿地基底
  // 【关键底层修复】：精确计算 ExtrudeGeometry(含 bevelThickness=0.25) 旋转后的最高顶点 topY，
  // 将陆地草坪顶面严格对齐到 y = -0.02m（低于全部广场 y=0.04~0.09m 与道路 y=0.11~0.16m），彻底消除草地吞没马路问题！
  const islandPts = island;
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
  const seawallPts= island.slice(9).reverse();
  // Distant opposite banks only. No speculative skyline.
  for (const bank of [
    [[-3500,1010],[-1360,970],[-590,956],[0,918],[538,951],[1760,870],[3400,650],[3400,3500],[-3500,3500]],
    [[-3500,-3500],[-67,-3500],[-414,-1382],[-735,-818],[-1150,-461],[-1510,-330],[-3500,160]]
  ]) {
    const geometry = new THREE.ShapeGeometry(new THREE.Shape(bank.map(([x,z])=>new THREE.Vector2(x,-z))));
    geometry.rotateX(-Math.PI/2);
    root.add(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0x647859,roughness:1})));
  }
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
  addTiledPavingZone(root,0,61,86,68,0,.09,pbr.plazaInlayGranite,pbr.curbGranite,8);
  addTiledPavingZone(root,-76,17,12,55,0,.084,pbr.warmSandstonePlaza);
  addTiledPavingZone(root,0,126,35,77,0,.08,pbr.plazaInlayGranite);
  for(const x of [-27,27]) addCurbedGreenBed(root,x,113,8,49,0,pbr,true);
  for(let i=-6;i<=6;i++){
    const bollard = new THREE.Mesh(new THREE.SphereGeometry(.36,12,8),pbr.graniteWarm);
    bollard.position.set(i*2.8,.47,151);
    root.add(bollard);
  }
  // Low planting below the dense tree belt visible in the tower photos.
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    if(Math.cos(a)>.89)continue;
    const shrub=new THREE.Mesh(new THREE.IcosahedronGeometry(1,1),pbr.hedgeFoliage);
    shrub.position.set(-80+16*Math.cos(a),.86,92+14.4*Math.sin(a));
    shrub.scale.set(2.2,1.3+.37*Math.cos(i*3),2.3); shrub.castShadow=true;
    root.add(shrub);
  }
  const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(14,14,.19,36),pbr.granitePlaza);
  towerBase.position.set(-80,.095,92);root.add(towerBase);

  const confuciusGroup = new THREE.Group();
  confuciusGroup.position.set(-182, 0, 41);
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
  centralSquareGroup.position.set(4, 0, 249);
  centralSquareGroup.rotation.y = TEACHING_AXIS_ANGLE;
  addTiledPavingZone(centralSquareGroup, 0, 0, 112, 142, 0, 0.082, pbr.plazaInlayGranite, pbr.curbGranite, 13);
  for (const sx of [-29, 29]) {
    for (const sz of [-31, 31]) {
      addCurbedGreenBed(centralSquareGroup, sx, sz, 19, 49, 0, pbr, true);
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
  for (const id of ['commercial-center','gymnasium','north-stadium','juyuan-canteen','lanyuan-canteen',
    'meiyuan-canteen','wenqing','wenxin','wenjun-east','wenjun-west','wenyi','science-north','science-south','innovation-bldg']) {
    const b=BUILDING_MAP.get(id)!;
    addTiledPavingZone(root,b.meterPos.x,b.meterPos.z,b.dimensions.length+12,b.dimensions.width+12,
      b.rotationY,.058,pbr.courtyardPaver,pbr.curbGranite,12);
  }

  // 4. 广州大学 分层校道系统（深灰沥青干道 + 浅灰拉毛水泥混凝土道 + 盲道步道 + 透水红砖碧道）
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
    'library-main',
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
  // 6. 校道标线、减速带、标牌、站亭与停车场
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
  // Single source for shore, map and collision polygon. Stone is a narrow
  // ribbon, never a filled extrusion above the reflective water plane.
  const pts=shore.map(([x,z])=>new THREE.Vector2(x,-z));
  const waterGeo=createShoreGradatedLakeWaterGeometry(pts,[...shore,shore[0]],0,0,6);
  const lake=createLake(waterGeo,pbr.lakeWater.normalMap!);
  lake.userData.buildingId='zhishan-lake';pickables.push(lake);root.add(lake);
  const pool = new THREE.ShapeGeometry(new THREE.Shape(lagoon.map(([x,z])=>new THREE.Vector2(x,-z))));
  pool.rotateX(-Math.PI/2);
  const eastPool=new THREE.Mesh(pool,pbr.pearlRiverWater);
  eastPool.position.y=.231;root.add(eastPool);
  for(const ring of [shore,lagoon,islet]){
    const {geo}=createExtrudedRibbonGeometry({pts2d:[...ring,ring[0]],width:1.15,yTop:.38,yBottom:-.08,isSmooth:false});
    const bank=new THREE.Mesh(geo,pbr.curbGranite);
    bank.receiveShadow=true;root.add(bank);
  }

  // 7.8 加载跨湖【博雅桥】与西岸【德馨亭】
  const boyaLakeBridge = buildBoyaLakeBridge(pbr);
  tagBuildingPickable(boyaLakeBridge, 'boya-bridge', pickables);
  root.add(boyaLakeBridge);
  const dexinPavilion = buildDexinPavilionNode(pbr);
  tagBuildingPickable(dexinPavilion, 'dexin-pavilion', pickables);
  root.add(dexinPavilion);

  // 7.9 明涌与推定暗涵
  buildHeyiweiCompleteWaterwaySystem(root, pbr, pickables, carriagewaySamples, collisions);

  // 7.10 至善湖黑天鹅群
  const swanConfigs: Array<[number, number, number, number, number, number]> = [
    [-48,-121,12,14,.1,0],[-45,-124,10,12,.1,.46],
    [-120,83,8,15,-.1,1.8],[-122,86,7,13,-.1,2.3]
  ];
  for (const [cx, cz, rx, rz, spd, ph] of swanConfigs) {
    const sMesh = createBlackSwanMesh();
    sMesh.position.set(cx, .245, cz);
    root.add(sMesh);
    swans.push({
      group: sMesh,
      centerX: cx,
      centerZ: cz,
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
