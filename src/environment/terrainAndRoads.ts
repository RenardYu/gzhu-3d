import * as THREE from 'three';
import { BUILDING_MAP, BUILDING_REGISTRY, TEACHING_AXIS_ANGLE } from '../data/buildingRegistry';
import {
  CAMPUS_BUS_STOPS,
  CAMPUS_CROSSWALKS,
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

interface SampledCarriageway {
  id: string;
  halfWidth: number;
  samples: Array<[number, number]>;
}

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

function createExtrudedRibbonGeometry(opts: {
  pts2d: Array<[number, number]>;
  width: number;
  yTop: number;
  yBottom?: number;
  lateralOffset?: number;
  isSmooth?: boolean;
  uvTileLength?: number;
  depressAtCarriageways?: SampledCarriageway[];
  selfRoadId?: string;
}): { geo: THREE.BufferGeometry; curve: THREE.CatmullRomCurve3; samples: Array<[number, number]> } {
  const {
    pts2d,
    width,
    yTop,
    yBottom = 0.0,
    lateralOffset = 0,
    isSmooth = true,
    uvTileLength,
    depressAtCarriageways,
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
  const divisions = Math.max(16, Math.ceil(totalLen / 4.2));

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
        if (other.id === selfRoadId) continue;
        const dMid = distToPolylineSamples(cx, cz, other.samples);
        if (dMid < other.halfWidth + width * 0.55 + 0.5) {
          localY = 0.065;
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

/**
 * 构建带路缘石包边的硬质铺地广场板块（自动平铺 UV，确保不同大小广场砖格比例真实一致）
 */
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
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.75, Math.max(0.05, yTop * 0.92), d + 0.75),
      curbMat
    );
    curb.position.set(x, yTop * 0.46, z);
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

/**
 * 构建带花岗岩坐凳沿口的修剪草坪/绿篱花坛岛（让草地精准出现在围合绿化池内，与硬质铺地形成清晰层次）
 */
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

  const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), pbr.graniteWarm);
  rim.position.y = 0.14;
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);

  const turf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.85, 0.33, d - 0.85), pbr.roofGardenLawn);
  turf.position.y = 0.17;
  turf.receiveShadow = true;
  g.add(turf);

  if (withPerimeterHedge && w >= 5 && d >= 5) {
    for (const sz of [-(d * 0.5 - 0.85), d * 0.5 - 0.85]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(w - 1.5, 0.52, 0.85), pbr.hedgeFoliage);
      h.position.set(0, 0.44, sz);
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
  const platform = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.18, 2.8), pbr.sidewalkTile);
  platform.position.y = 0.09;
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

  const curb = new THREE.Mesh(new THREE.BoxGeometry(lotW + 1.2, 0.14, lotD + 1.2), pbr.curbGranite);
  curb.position.y = 0.07;
  curb.receiveShadow = true;
  g.add(curb);

  const padMat = pbr.parkingLotAsphalt.clone();
  padMat.map = pbr.parkingLotAsphalt.map!.clone();
  padMat.map.needsUpdate = true;
  padMat.map.repeat.set(Math.max(1, Math.round(lotW / 16)), 1);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(lotW, lotD), padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.148;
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
      car1.position.set(-lotW * 0.5 + 1.8 + i * 3.1, 0.15, -lotD * 0.28);
      g.add(car1);
    }
    if ((hash + i) % 3 !== 0) {
      const car2 = createLowSatVehicle(carColors[(i * 2 + 1) % carColors.length], 'car', pbr);
      car2.position.set(-lotW * 0.5 + 1.8 + i * 3.1, 0.15, lotD * 0.28);
      car2.rotation.y = Math.PI;
      g.add(car2);
    }
  }

  return g;
}

/**
 * 构建广州大学党建红色文化长廊（Wikimedia Commons 20251018 实景核验，连接《地球上的红飘带》雕塑与图书馆南广场）
 */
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
    bay.position.set(gx, 0.1, gz);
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
 * 构建跨至善湖核心人文景观桥 —— 【博雅桥】
 * 严格依据官方资料还原：
 * 1. 从图书馆西岸书香广场 (-70.5, -19.5) 跨向西岸德馨亭与理科楼区 (-127.5, -21.5)，全长 57m；
 * 2. 五跨微拱曲线桥面 + 4组双柱花岗岩分水桥墩 + 50条横向密排主梁肋（对应广大后勤处“博雅桥50条主梁更换和桥梁加固”官方记录）；
 * 3. 桥心两侧对称外挑凭栏观景平台 + 石材镶边防滑柚木桥面 + 花岗岩望柱寻杖护栏 + 6盏暖光古典庭院桥灯 + 东西桥头“博雅桥”题刻石碑。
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
  const totalSpan = Math.hypot(dx, dz); // ~57.4m
  const angleY = Math.atan2(dz, dx);

  bridge.position.set(midX, 0, midZ);
  bridge.rotation.y = -angleY;

  const archElevation = (uNorm: number): number => {
    // uNorm in [0, 1], 微拱优雅弧线：两端 0.68m 平滑拱起至桥心 1.92m
    return 0.68 + 1.24 * Math.sin(Math.PI * uNorm);
  };

  // 1. 四组水中双柱花岗岩分水尖桥墩与承台盖梁（五跨结构）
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

  // 2. 50 条横向密排主梁肋架（精准呼应后勤处“博雅桥50条主梁”真实构造！）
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

  // 3. 16 段平滑微拱桥面（中央防滑柚木栈板 + 两侧浅灰花岗岩压边石带 + 纵向钢拱边梁）
  const chordCount = 16;
  const segLen = totalSpan / chordCount;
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

      // 两侧雕花石质/柚木复合安全护栏（跳过桥心外挑观景台开口段）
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

  // 4. 桥心南北双侧外挑观景凭栏平台（学子驻足赏天鹅、拍“一塔湖图”的核心打卡位！）
  const crownY = archElevation(0.5);
  for (const side of [-1, 1]) {
    const bayZ = side * 3.68;
    const bayDeck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 1.65), pbr.warmSandstonePlaza);
    bayDeck.position.set(0, crownY, bayZ);
    bayDeck.castShadow = true;
    bayDeck.receiveShadow = true;
    bridge.add(bayDeck);

    // 观景平台外围三面石栏杆与观景长凳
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

  // 5. 6 盏桥栏古典暖光景观灯柱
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

  // 6. 东西两岸花岗岩叠级引桥踏步 + 桥头题名石碑（镌刻“博雅桥”）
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
      step.position.set(abutmentX + endSign * (1.5 + st * 0.85), 0.1 + 0.09 * (3 - st), 0);
      step.receiveShadow = true;
      bridge.add(step);
    }

    // 桥头花岗岩题名景石碑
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
 * 构建至善湖西岸博雅桥畔独立高精景观节点 —— 【德馨亭】
 * 还原“博雅桥边、德馨亭上”：三级六角须弥座台基、六根朱红古典柱、青灰琉璃重檐六角攒尖飞檐翘角屋顶、
 * 鎏金宝顶、美人靠坐凳、亭内花岗岩石桌石凳、“德馨亭”金字牌匾，以及周边临水观景休憩平台。
 */
function buildDexinPavilionNode(pbr: PbrMaterialLibrary): THREE.Group {
  const node = new THREE.Group();
  const rec = BUILDING_MAP.get('dexin-pavilion')!;
  node.position.set(rec.meterPos.x, 0, rec.meterPos.z);

  // 1. 临水突出石砌观景岬角大平台（与博雅桥西桥头无缝衔接，构成桥亭一体景观院落）
  const terrace = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 11.4, 0.56, 12), pbr.warmSandstonePlaza);
  terrace.position.y = 0.28;
  terrace.receiveShadow = true;
  node.add(terrace);

  // 平台临水东侧与南侧雕花石质望柱栏杆
  for (let i = -3; i <= 4; i++) {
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

  // 2. 三级六角花岗岩须弥座台基 + 双向迎宾石阶
  const p1 = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.8, 0.28, 6), pbr.graniteWarm);
  p1.position.y = 0.68;
  p1.receiveShadow = true;
  node.add(p1);
  const p2 = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.1, 0.26, 6), pbr.graniteLight);
  p2.position.y = 0.94;
  p2.receiveShadow = true;
  node.add(p2);

  // 3. 六根朱红古典圆柱 + 汉白玉鼓形柱础 + 美人靠（鹅颈靠背木坐凳）+ 雀替挂落梁枋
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

    // 留出东侧（通向博雅桥）和北侧出入口，其余四面设古典美人靠坐凳
    if (i !== 0 && i !== 4) {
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

    // 檐下额枋连梁
    const ma = a + Math.PI / 6;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.34, 0.24), pbr.crimsonCorridor);
    lintel.position.set(Math.cos(ma) * 4.02, 4.78, Math.sin(ma) * 4.02);
    lintel.rotation.y = -ma + Math.PI / 2;
    node.add(lintel);
  }

  // 亭心圆形花岗岩石桌与 4 只石鼓凳（学子晨读畅谈细节）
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

  // 4. 古典青灰筒瓦重檐六角攒尖飞檐屋顶 + 六道飞檐翘角脊 + 鎏金宝顶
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

  // 六角飞檐翘角戗脊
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

  // 上层重檐镂空矮柱脖子 + 上檐六角攒尖顶 + 鎏金葫芦宝顶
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

  // 朝向博雅桥与图书馆方向的“德馨亭”金字牌匾
  const pavPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.45, 0.78),
    getArchitecturalPlaqueMaterial('德 馨 亭', '惟 吾 德 馨', '#6e191c', '#f8d88c')
  );
  pavPlaque.position.set(4.15, 4.78, 1.15);
  pavPlaque.rotation.y = 1.32;
  node.add(pavPlaque);

  // 5. 亭畔户外湖景石桌石凳与太湖黄蜡景石点缀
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

  // 2. 小谷围岛西南扇区非矩形楔形生态绿地基底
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
  landGeo.translate(0, -1.45, 0);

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
    yTop: 0.2,
    yBottom: 0.0,
    uvTileLength: 8
  });
  const boardwalk = new THREE.Mesh(boardwalkGeo, pbr.curbGranite);
  boardwalk.receiveShadow = true;
  root.add(boardwalk);

  // =========================================================================
  // 3. 全校分区差异化硬质铺地与院落广场系统（终结“满地统一绿色草地”！）
  //    层级标高：组团院落铺地 y=0.055 ~ 0.072 < 主广场铺地 y=0.082 ~ 0.092 < 步道 y=0.105 < 沥青机动车道 y=0.115~0.125
  // =========================================================================

  // 3.1 【重点一：图书馆前、后、左、右四向差异化地面空间】
  // (A) 图书馆南前礼仪大广场（双色几何拼花花岗岩 + 8座对称花岗岩树阵树池）
  addTiledPavingZone(root, 2, 52, 142, 68, TEACHING_AXIS_ANGLE, 0.086, pbr.plazaInlayGranite, pbr.curbGranite, 12);
  for (const sx of [-48, -32, 32, 48]) {
    for (const sz of [36, 62]) {
      addCurbedGreenBed(root, sx, sz, 4.2, 4.2, TEACHING_AXIS_ANGLE, pbr, false);
    }
  }
  // (B) 图书馆西侧（面向至善湖与博雅桥）：书香滨水广场 + 博雅桥东桥头集散广场（暖砂岩地砖 + 叠级亲水台阶）
  addTiledPavingZone(root, -61, -6, 24, 98, TEACHING_AXIS_ANGLE, 0.084, pbr.warmSandstonePlaza, pbr.curbGranite, 10);
  const eastBridgeheadDisc = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 14.2, 0.18, 28), pbr.warmSandstonePlaza);
  eastBridgeheadDisc.position.set(-67.5, 0.09, -19.5);
  eastBridgeheadDisc.receiveShadow = true;
  root.add(eastBridgeheadDisc);
  // (C) 图书馆东侧与图书馆副楼（校史馆/报告厅）学术内院广场（双色透水院落砖 + 2座修剪花坛绿岛）
  addTiledPavingZone(root, 68, 22, 46, 86, TEACHING_AXIS_ANGLE, 0.076, pbr.courtyardPaver, pbr.curbGranite, 10);
  addCurbedGreenBed(root, 63, 4, 10, 18, TEACHING_AXIS_ANGLE, pbr, true);
  addCurbedGreenBed(root, 76, -10, 9, 14, TEACHING_AXIS_ANGLE, pbr, true);
  // (D) 图书馆北侧疏散漫步广场 + 东北商中过街天桥南桥头集散广场（浅灰花岗岩铺装）
  addTiledPavingZone(root, 6, -50, 118, 26, TEACHING_AXIS_ANGLE, 0.078, pbr.granitePlaza, pbr.curbGranite, 11);
  addTiledPavingZone(root, 84, -14, 34, 28, -0.45, 0.084, pbr.warmSandstonePlaza, pbr.curbGranite, 9);

  // 3.2 【重点二：校训塔（钟楼）周边复合景观广场（告别孤立圆底座！）】
  // 西接格物路、西南联孔子圣像、东接图书馆广场、北出至善湖映塔观景平台
  addTiledPavingZone(root, -72, 62, 74, 44, TEACHING_AXIS_ANGLE, 0.075, pbr.warmSandstonePlaza, pbr.curbGranite, 10);
  addCurbedGreenBed(root, -52, 46, 14, 6.5, TEACHING_AXIS_ANGLE, pbr, true);
  addCurbedGreenBed(root, -52, 76, 14, 6.5, TEACHING_AXIS_ANGLE, pbr, true);

  const towerPlazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(28.5, 29.2, 0.17, 48), pbr.plazaInlayGranite);
  towerPlazaDisc.position.set(-88, 0.085, 60.4);
  towerPlazaDisc.receiveShadow = true;
  root.add(towerPlazaDisc);
  const towerOuterRing = new THREE.Mesh(new THREE.RingGeometry(24.5, 27.8, 48), pbr.terracottaCladding);
  towerOuterRing.rotation.x = -Math.PI / 2;
  towerOuterRing.position.set(-88, 0.174, 60.4);
  root.add(towerOuterRing);
  const towerInnerRing = new THREE.Mesh(new THREE.RingGeometry(15.2, 17.0, 44), pbr.terracottaCladding);
  towerInnerRing.rotation.x = -Math.PI / 2;
  towerInnerRing.position.set(-88, 0.176, 60.4);
  root.add(towerInnerRing);

  // 校训塔北侧探入至善湖南湾的【一塔湖图临水石栏观景大平台】
  addTiledPavingZone(root, -88, 33.5, 28, 15, TEACHING_AXIS_ANGLE, 0.095, pbr.plazaInlayGranite, pbr.curbGranite, 8);
  // 校训塔西南【孔子圣像人文院落广场】
  addTiledPavingZone(root, -126, 46, 36, 28, TEACHING_AXIS_ANGLE, 0.074, pbr.courtyardPaver, pbr.curbGranite, 9);
  addCurbedGreenBed(root, -138, 56, 8, 12, TEACHING_AXIS_ANGLE, pbr, true);

  const confuciusGroup = new THREE.Group();
  confuciusGroup.position.set(-126, 0, 42);
  const confPad = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.4, 0.24, 8), pbr.plazaInlayGranite);
  confPad.position.y = 0.12;
  confPad.receiveShadow = true;
  confuciusGroup.add(confPad);
  const confPedestal = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.4), pbr.graniteWarm);
  confPedestal.position.y = 1.22;
  confPedestal.castShadow = true;
  confuciusGroup.add(confPedestal);
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.42, metalness: 0.65 });
  const confBody = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 2.65, 14), bronzeMat);
  confBody.position.y = 3.62;
  confBody.castShadow = true;
  confuciusGroup.add(confBody);
  const confHead = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), bronzeMat);
  confHead.position.y = 5.18;
  confHead.castShadow = true;
  confuciusGroup.add(confHead);
  root.add(confuciusGroup);

  // 3.3 中轴礼仪广场群（图书馆中心广场 + 党建红色文化长廊 + 行政东西楼广场 + 升旗迎宾广场 + 正门广场）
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

  // 党建红色文化长廊景观节点（红飘带雕塑北 → 图书馆南广场东）
  root.add(buildRedCultureGallery(pbr));

  addTiledPavingZone(root, 11, 276, 248, 92, TEACHING_AXIS_ANGLE, 0.078, pbr.plazaInlayGranite, pbr.curbGranite, 14);
  addCurbedGreenBed(root, -42, 314, 24, 12, TEACHING_AXIS_ANGLE, pbr, true);
  addCurbedGreenBed(root, 64, 314, 24, 12, TEACHING_AXIS_ANGLE, pbr, true);
  addTiledPavingZone(root, 22, 456, 86, 40, TEACHING_AXIS_ANGLE, 0.085, pbr.plazaInlayGranite, pbr.curbGranite, 11);

  const southWelcomeGroup = new THREE.Group();
  southWelcomeGroup.position.set(16.5, 0, 368);
  southWelcomeGroup.rotation.y = TEACHING_AXIS_ANGLE;
  addTiledPavingZone(southWelcomeGroup, 0, 0, 56, 52, 0, 0.076, pbr.granitePlaza, pbr.curbGranite, 10);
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
  addTiledPavingZone(ribbonSculpt, 0, 0, 22, 22, 0, 0.08, pbr.warmSandstonePlaza, pbr.curbGranite, 7);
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

  // 3.4 【重点三：广大商业中心（广大商中）与跨街天桥桥头全硬质商业步行街区】
  // 天桥北落地扇形桥头广场 + 广大商业中心整街区暖砂岩铺地 + 菊苑饭堂前生活广场
  addTiledPavingZone(root, 122, -56, 38, 34, 0.34, 0.084, pbr.warmSandstonePlaza, pbr.curbGranite, 9);
  addTiledPavingZone(root, 232, -88, 156, 114, 0.34, 0.072, pbr.warmSandstonePlaza, pbr.curbGranite, 11);
  addCurbedGreenBed(root, 178, -42, 16, 5.5, 0.34, pbr, true);
  addCurbedGreenBed(root, 274, -36, 18, 5.5, 0.34, pbr, true);
  addTiledPavingZone(root, 328, -222, 78, 56, 0.34, 0.07, pbr.courtyardPaver, pbr.curbGranite, 10);

  // 3.5 【重点四：文科组团、理科组团、演艺体育区及梅兰竹菊四大U型宿舍组团院落硬质铺地 + 围合花坛岛】
  // 文科教学组团（文清—文新—文俊西—文俊东—文逸—演艺中心—文渊—文济）
  addTiledPavingZone(root, 272, 245, 295, 175, TEACHING_AXIS_ANGLE, 0.058, pbr.courtyardPaver, pbr.curbGranite, 13);
  addCurbedGreenBed(root, 210, 292, 22, 16, TEACHING_AXIS_ANGLE, pbr, true);
  addCurbedGreenBed(root, 336, 292, 22, 16, TEACHING_AXIS_ANGLE, pbr, true);
  addCurbedGreenBed(root, 268, 192, 28, 14, TEACHING_AXIS_ANGLE, pbr, true);
  addTiledPavingZone(root, 558, 355, 145, 96, -0.18, 0.068, pbr.warmSandstonePlaza, pbr.curbGranite, 12);
  addTiledPavingZone(root, 572, 170, 210, 96, -0.32, 0.062, pbr.courtyardPaver, pbr.curbGranite, 12);
  addCurbedGreenBed(root, 572, 168, 26, 14, -0.32, pbr, true);

  // 理工科研组团（理南—理北合院、理学实验—电信双子楼、2024创新大楼广场、工程抗震实验坪）
  addTiledPavingZone(root, -208, 88, 122, 168, TEACHING_AXIS_ANGLE, 0.06, pbr.courtyardPaver, pbr.curbGranite, 12);
  addCurbedGreenBed(root, -208, 88, 38, 12, TEACHING_AXIS_ANGLE, pbr, true);
  addTiledPavingZone(root, -284, -56, 165, 136, 0.12, 0.058, pbr.courtyardPaver, pbr.curbGranite, 12);
  addTiledPavingZone(root, -148, -184, 126, 86, 0.18, 0.066, pbr.granitePlaza, pbr.curbGranite, 11);
  addTiledPavingZone(root, -238, -296, 138, 94, 0.22, 0.062, pbr.granitePlaza, pbr.curbGranite, 12);

  // 北区体育场馆集散硬质广场（何世杰体育馆迎宾广场 + 田径场东入口广场）
  addTiledPavingZone(root, 165, -438, 126, 102, -0.35, 0.066, pbr.granitePlaza, pbr.curbGranite, 12);
  addTiledPavingZone(root, -16, -422, 196, 142, -0.22, 0.056, pbr.courtyardPaver, pbr.curbGranite, 14);

  // 生活区四大 U 型宿舍苑区（菊苑、竹苑、兰苑、梅苑）+ 校医室 + 兰苑/梅苑饭堂硬质院落与修剪绿岛
  addTiledPavingZone(root, 285, -293, 176, 142, 0.05, 0.058, pbr.courtyardPaver, pbr.curbGranite, 12);
  addCurbedGreenBed(root, 285, -293, 28, 14, 0.05, pbr, true);
  addTiledPavingZone(root, 408, -58, 166, 128, 0.04, 0.058, pbr.courtyardPaver, pbr.curbGranite, 12);
  addCurbedGreenBed(root, 408, -58, 24, 14, 0.04, pbr, true);
  addTiledPavingZone(root, 518, -262, 182, 144, 0.05, 0.058, pbr.courtyardPaver, pbr.curbGranite, 12);
  addCurbedGreenBed(root, 515, -262, 28, 14, 0.05, pbr, true);
  addTiledPavingZone(root, 624, -46, 186, 142, 0.04, 0.058, pbr.courtyardPaver, pbr.curbGranite, 12);
  addCurbedGreenBed(root, 620, -46, 26, 14, 0.04, pbr, true);

  addTiledPavingZone(root, 426, -171, 62, 44, 0.04, 0.072, pbr.granitePlaza, pbr.curbGranite, 9);
  addTiledPavingZone(root, 582, -198, 94, 68, 0.34, 0.072, pbr.warmSandstonePlaza, pbr.curbGranite, 10);
  addTiledPavingZone(root, 814, -21, 78, 56, -0.38, 0.072, pbr.warmSandstonePlaza, pbr.curbGranite, 10);

  // =========================================================================
  // 4. 广州大学 1:1 四级立体校道系统（深灰黑沥青机动车道 + 路缘石 + 盲道人行步道 + 慢行砖道）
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
            : road.type === 'greenway'
              ? pbr.greenwayRedAsphalt
              : road.type === 'municipal_arterial' || road.type === 'municipal_ring'
                ? pbr.asphaltArterial
                : pbr.asphaltCampus;

    const yRoad =
      road.type === 'municipal_arterial'
        ? 0.128
        : road.type === 'municipal_ring'
          ? 0.122
          : road.type === 'campus_main'
            ? 0.118
            : road.type === 'campus_loop'
              ? 0.114
              : road.type === 'greenway'
                ? 0.132
                : road.type === 'warm_plaza_walk'
                  ? 0.108
                  : road.type === 'campus_walkway'
                    ? 0.105
                    : 0.098;

    const { geo, curve, samples } = createExtrudedRibbonGeometry({
      pts2d: road.points,
      width: road.width,
      yTop: yRoad,
      yBottom: 0.0,
      isSmooth,
      uvTileLength:
        road.type === 'campus_walkway' || road.type === 'warm_plaza_walk'
          ? 8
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
          yBottom: 0.0,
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
          yBottom: 0.0,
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

  // 道路交叉口转弯导流圆角加宽盘（消除交叉口生硬直角拼接）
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
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.119, 28), pbr.asphaltPlain);
    disc.position.set(junc.x, 0.0595, junc.z);
    disc.receiveShadow = true;
    root.add(disc);
  }

  // =========================================================================
  // 5. 全校建筑门前台阶前入户铺装 + 底部接触阴影 (Contact AO)
  // =========================================================================
  const skipApronIds = new Set([
    'zhishan-lake',
    'dexin-pavilion',
    'boya-bridge',
    'zhonghuan-overpass',
    'motto-tower',
    'main-gate',
    'west-gate',
    'south1-gate'
  ]);

  for (const b of BUILDING_REGISTRY) {
    if (skipApronIds.has(b.id)) continue;

    const aoDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(b.dimensions.length + 18, b.dimensions.width + 18),
      pbr.treeShadowAo
    );
    aoDisc.rotation.x = -Math.PI / 2;
    aoDisc.rotation.z = -b.rotationY;
    aoDisc.position.set(b.meterPos.x, 0.028, b.meterPos.z);
    root.add(aoDisc);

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

    if (bestDist > 3.0 && bestDist < 78) {
      const connW = b.priority === 1 ? 10.5 : 7.6;
      const { geo: connGeo } = createExtrudedRibbonGeometry({
        pts2d: [
          [b.meterPos.x * 0.25 + entry.x * 0.75, b.meterPos.z * 0.25 + entry.z * 0.75],
          [entry.x, entry.z],
          [nearestX, nearestZ]
        ],
        width: connW,
        yTop: 0.095,
        yBottom: 0.0,
        isSmooth: false,
        uvTileLength: 7
      });
      const connMesh = new THREE.Mesh(
        connGeo,
        b.zone === 'living_dorm' || b.zone === 'living_canteen' ? pbr.brickWalkway : pbr.warmSandstonePlaza
      );
      connMesh.receiveShadow = true;
      root.add(connMesh);
    }
  }

  // =========================================================================
  // 6. 校道交通工程细节（斑马线、减速带、指路牌、公交亭、4处生态划线停车场）
  // =========================================================================
  for (const cw of CAMPUS_CROSSWALKS) {
    const cwMesh = new THREE.Mesh(new THREE.PlaneGeometry(cw.width, cw.length), pbr.crosswalkMarking);
    cwMesh.rotation.x = -Math.PI / 2;
    cwMesh.rotation.z = cw.rotY;
    cwMesh.position.set(cw.x, 0.135, cw.z);
    cwMesh.receiveShadow = true;
    root.add(cwMesh);
  }

  const bumpBlackMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.78 });
  const bumpYellowMat = new THREE.MeshStandardMaterial({ color: 0xdca028, roughness: 0.65 });
  for (const sb of CAMPUS_SPEED_BUMPS) {
    const bg = new THREE.Group();
    bg.position.set(sb.x, 0.122, sb.z);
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
    post.position.set(rs.x, 0.08, rs.z);
    post.rotation.y = rs.rotY;
    root.add(post);
  }

  for (const bs of CAMPUS_BUS_STOPS) {
    const shelter = buildHemcBusStopShelter(bs.stationName, bs.routesLabel, pbr);
    shelter.position.set(bs.x, 0.08, bs.z);
    shelter.rotation.y = bs.rotY;
    root.add(shelter);
  }

  root.add(buildSurfaceParkingLot(-136, 260, 0.046, 28, 15, [1, 3, 2, 4], pbr));
  root.add(buildSurfaceParkingLot(-205, -138, 0.14, 31, 15, [2, 1, 4, 0], pbr));
  root.add(buildSurfaceParkingLot(234, -424, -0.35, 34, 15, [0, 2, 3, 1], pbr));
  root.add(buildSurfaceParkingLot(642, -168, 0.05, 28, 15, [3, 0, 2, 1], pbr));

  // =========================================================================
  // 7. 【重点五：至善湖（中心湖）非规则真实水系边界 + 蔚蓝天空反射湖水 + 博雅桥 + 德馨亭】
  // =========================================================================
  const lakeRec = BUILDING_MAP.get('zhishan-lake')!;
  const lakeGroup = new THREE.Group();
  lakeGroup.position.set(lakeRec.meterPos.x, 0, lakeRec.meterPos.z);

  // 非规则多湾有机真实岸线控制点（局部米坐标 [lx, lz]，相对至善湖中心 (-109.13, -36.88)）：
  // 精准呈现：1.东岸图书馆书香折岸 -> 2.中腰博雅桥收窄段 -> 3.东北荷花扩口大湾 -> 4.北端合益围涌连通河道
  //          -> 5.西北桃李园生态曲岸 -> 6.西岸德馨亭突出半岛岬角 -> 7.西南孔子圣像湾 -> 8.南岸钟楼观景台内凹映影湾
  const lakeShoreLocalXZ: Array<[number, number]> = [
    [39.5, 58.0],   // 东南角（图书馆西南广场转角）
    [38.2, 36.0],   // 东岸南段（图书馆西岸亲水读书台）
    [35.8, 17.4],   // 东岸中腰内收（博雅桥东桥头 [-73.3, -19.5]）
    [38.8, 1.0],    // 东岸中北段外扩
    [43.5, -24.0],  // 东北荷花大湾外扩（靠近图书馆西北林带）
    [38.0, -54.0],  // 东北湾北岸收口
    [16.0, -73.0],  // 北岸东肩
    [4.5, -84.0],   // 合益围涌连湖水道东岸入口
    [-1.5, -104.0], // 合益围涌北延生态水道东缘 (world z ≈ -141)
    [-15.5, -104.0],// 合益围涌北延生态水道西缘
    [-16.5, -83.0], // 合益围涌连湖水道西岸入口
    [-33.5, -68.0], // 西北桃李园阔水湾北侧
    [-38.5, -42.0], // 西北桃李园自然景石曲岸 (world x ≈ -147.6)
    [-31.0, -16.0], // 德馨亭北侧内湾
    [-19.2, 3.0],   // 【德馨亭临水突出半岛岬角】(world x ≈ -128.3, z ≈ -33.9)
    [-18.0, 15.5],  // 【博雅桥西桥头收窄腰】(world x ≈ -127.1, z ≈ -21.4，跨湖净距约 54m！)
    [-30.5, 31.0],  // 西南垂榕生态水湾外扩
    [-27.5, 55.0],  // 西南孔子圣像岸湾
    [-8.0, 66.5],   // 南岸西湾（映照报时塔倒影）
    [19.5, 60.5],   // 南岸校训塔临水观景平台内凹湾 (world x ≈ -89.6, z ≈ +23.6)
    [33.0, 64.0]    // 东南岸回接角
  ];

  const lakeSpline2D = new THREE.SplineCurve(
    lakeShoreLocalXZ.map(([lx, lz]) => new THREE.Vector2(lx, -lz))
  );
  const smoothShorePts = lakeSpline2D.getPoints(160);
  const lakeShape = new THREE.Shape(smoothShorePts);
  lakeShape.closePath();

  // 7.1 双层花岗岩压顶与潮湿青石水位线立体驳岸
  const rimGeo = new THREE.ExtrudeGeometry(lakeShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 1.85,
    bevelSegments: 2
  });
  rimGeo.rotateX(-Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, pbr.graniteWarm);
  rimMesh.position.y = 0.05;
  rimMesh.receiveShadow = true;
  lakeGroup.add(rimMesh);

  // 7.2 近岸水下浅水青石/鹅卵石滩过渡层（营造湖岸由浅入深的真实清澈水体感）
  const shallowGeo = new THREE.ShapeGeometry(lakeShape, 64);
  shallowGeo.rotateX(-Math.PI / 2);
  const shallowMesh = new THREE.Mesh(shallowGeo, pbr.lakeShallowBed);
  shallowMesh.position.y = 0.415;
  lakeGroup.add(shallowMesh);

  // 7.3 主湖面：偏自然天空反射蔚蓝/蓝绿深浅渐变水体（带实时双频微风波纹）
  const innerWaterPts = smoothShorePts.map((pt) => new THREE.Vector2(pt.x * 0.945, pt.y * 0.965));
  const innerWaterShape = new THREE.Shape(innerWaterPts);
  innerWaterShape.closePath();
  const waterGeo = new THREE.ShapeGeometry(innerWaterShape, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, pbr.lakeWater);
  waterMesh.position.y = 0.455;
  lakeGroup.add(waterMesh);

  // 7.4 北端合益围涌连湖水口青石单孔拱涵小桥（承载北岸环湖步道跨越河涌口）
  const northCulvert = new THREE.Group();
  northCulvert.position.set(-8.5, 0, -86.5);
  const culvertDeck = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.36, 6.8), pbr.graniteLight);
  culvertDeck.position.y = 0.86;
  culvertDeck.castShadow = true;
  culvertDeck.receiveShadow = true;
  northCulvert.add(culvertDeck);
  for (const sideZ of [-3.15, 3.15]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.78, 0.24), pbr.graniteWarm);
    rail.position.set(0, 1.32, sideZ);
    northCulvert.add(rail);
  }
  lakeGroup.add(northCulvert);

  // 7.5 图书馆西岸下沉亲水柚木观景台 & 南岸一塔湖图亲水石阶挑台
  const eastTimberDeck = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.26, 32), pbr.teakTimber);
  eastTimberDeck.position.set(37.6, 0.58, 34);
  eastTimberDeck.receiveShadow = true;
  lakeGroup.add(eastTimberDeck);

  const northViewDeck = new THREE.Mesh(new THREE.BoxGeometry(18, 0.26, 6.4), pbr.teakTimber);
  northViewDeck.position.set(22, 0.58, -68);
  northViewDeck.receiveShadow = true;
  lakeGroup.add(northViewDeck);

  // 7.6 沿东岸（图书馆侧）、南岸（校训塔观景台侧）连续雕花花岗岩望柱护栏；西北生态岸点缀自然黄蜡景石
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

    // 跳过博雅桥东西桥头开口与北端河涌水口
    const atEastBridgeOpening = Math.abs(lz0 - 17.4) < 5.2 && lx0 > 20;
    const atWestBridgeOpening = Math.abs(lz0 - 15.5) < 5.2 && lx0 < -5;
    const atNorthCanal = lz0 < -80;
    if (atEastBridgeOpening || atWestBridgeOpening || atNorthCanal) continue;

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

  // 7.7 湖湾浅水区生态睡莲荷叶丛与水生芦苇/美人蕉簇
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x2f6338, roughness: 0.72 });
  const flowerDotMat = new THREE.MeshStandardMaterial({ color: 0xe68ab8, roughness: 0.6 });
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x466d35, roughness: 0.88 });
  const lotusClusters: Array<[number, number]> = [
    [35, -24],   // 东北荷花大湾
    [31, -44],
    [-29, -46],  // 西北桃李园生态湾
    [-24, -22],  // 德馨亭北湾
    [-24, 36],   // 西南水湾
    [-8, 58],    // 南岸映塔湾西侧
    [29, 52]     // 东南湾
  ];
  for (const [lx, lz] of lotusClusters) {
    for (let k = 0; k < 8; k++) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.55 + (k % 3) * 0.24, 10), lilyMat);
      pad.rotation.x = -Math.PI / 2;
      const px = lx + Math.cos(k * 1.1) * (1.2 + k * 0.36);
      const pz = lz + Math.sin(k * 1.3) * (1.2 + k * 0.36);
      pad.position.set(px, 0.472, pz);
      lakeGroup.add(pad);
      if (k % 3 === 0) {
        const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), flowerDotMat);
        lotus.position.set(px, 0.54, pz);
        lakeGroup.add(lotus);
      }
    }
    const reed = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.75, 7), reedMat);
    reed.position.set(lx * 1.05, 0.98, lz * 1.03);
    lakeGroup.add(reed);
  }

  tagBuildingPickable(lakeGroup, 'zhishan-lake', pickables);
  root.add(lakeGroup);

  // 7.8 独立加载跨至善湖【博雅桥】与西岸桥畔【德馨亭】景观节点（均可独立点击查看详情、第一人称可登桥漫步！）
  const boyaLakeBridge = buildBoyaLakeBridge(pbr);
  tagBuildingPickable(boyaLakeBridge, 'boya-bridge', pickables);
  root.add(boyaLakeBridge);
  if (collisions) {
    collisions.addBoxCollider(-98.9, -20.5, 60, 7.2, -0.035, 1.85, true, 0);
  }

  const dexinPavilion = buildDexinPavilionNode(pbr);
  tagBuildingPickable(dexinPavilion, 'dexin-pavilion', pickables);
  root.add(dexinPavilion);

  // 7.9 至善湖蔚蓝水面游弋的黑天鹅群（广大师生实景高频记忆）
  const swanConfigs: Array<[number, number, number, number, number, number]> = [
    [-6, -34, 11, 14, 0.17, 0],
    [-1, -28, 10, 12, 0.17, 0.48],
    [8, 36, 11, 12, -0.15, 1.8],
    [13, 40, 9, 10, -0.15, 2.3]
  ];
  for (const [cx, cz, rx, rz, spd, ph] of swanConfigs) {
    const sMesh = createBlackSwanMesh();
    sMesh.position.set(lakeRec.meterPos.x + cx, 0.455, lakeRec.meterPos.z + cz);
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

  // 8. 市政环路大学城公交车 + 校内林荫道校园电瓶通勤车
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
