import * as THREE from 'three';
import { BUILDING_MAP, BUILDING_REGISTRY } from '../data/buildingRegistry';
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

/**
 * 计算点 (px, pz) 到点集折线段的最近距离
 */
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
 * 构建带真实立体厚度、侧壁法线及路口无障碍缘石坡道自动沉降的 3D 道路/人行道/花岗岩道牙带状网格
 */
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
  const divisions = Math.max(16, Math.ceil(totalLen / 4.5));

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
          // 在交叉路口处平滑压低人行道与路缘石（真实无障碍缘石坡道，避免横穿交叉车行道）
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

  // 1. 顶面 (Top Deck)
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

  // 2. 两侧立体路缘垂直边壁 (3D Side Skirts) — 赋予人行道与道牙真实几何高差光影
  if (yTop - yBottom > 0.025) {
    // 左侧壁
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
    // 右侧壁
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
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.25 });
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
    // 广州大学校内敞篷观光/通勤电瓶车 (1:1 尺寸 4.8m × 1.55m × 2.15m)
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

/**
 * 构建广州大学国标蓝白校道路名牌与校园导视立柱
 */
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

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), pbr.graniteWarm);
  plinth.position.y = 0.11;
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

/**
 * 构建广州大学城标准现代钢构玻璃候车公交站亭（广大站 / 广大生活区站 / 广大正门站）
 */
function buildHemcBusStopShelter(
  stationName: string,
  routesLabel: string,
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  // 站台花岗岩抬升岛基
  const platform = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.18, 2.8), pbr.sidewalkTile);
  platform.position.y = 0.09;
  platform.receiveShadow = true;
  g.add(platform);

  // 4根深灰氟碳钢立柱 + 悬挑平顶钢铝遮阳顶棚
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

  // 背侧防风钢化玻璃与发光公交线路灯箱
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

  // 候车长椅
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

export function buildTerrainWaterAndRoads(
  root: THREE.Group,
  pbr: PbrMaterialLibrary,
  pickables: THREE.Object3D[]
): { swans: AnimatedSwan[]; traffic: MovingTraffic[]; carriagewaySamples: SampledCarriageway[] } {
  const swans: AnimatedSwan[] = [];
  const traffic: MovingTraffic[] = [];

  // 1. 远景珠江沥滘水道基底
  const riverPlane = new THREE.Mesh(new THREE.PlaneGeometry(4400, 4400), pbr.pearlRiverWater);
  riverPlane.rotation.x = -Math.PI / 2;
  riverPlane.position.set(150, -1.35, 120);
  root.add(riverPlane);

  // 2. 小谷围岛西南扇区非矩形楔形陆地轮廓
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

  // 滨江花岗岩防洪堤岸压顶步道（沿外环滨江绿道外侧）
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
    width: 3.4,
    yTop: 0.2,
    yBottom: 0.0,
    uvTileLength: 8
  });
  const boardwalk = new THREE.Mesh(boardwalkGeo, pbr.curbGranite);
  boardwalk.receiveShadow = true;
  root.add(boardwalk);

  // =========================================================================
  // 3. 广州大学 1:1 三级立体校道系统（车行道 + 交叉口平顺圆盘 + 立体花岗岩道牙 + 抬升人行道）
  // =========================================================================
  const trafficCurves = new Map<string, THREE.CatmullRomCurve3>();
  const carriagewaySamples: SampledCarriageway[] = [];

  // 第一遍：生成所有车行道/步道主面层，同时收集密集采样点用于人行道交叉口无障碍降坡
  const roadConfigs: Array<{ road: RoadPolyline; yRoad: number }> = [];
  for (const road of CAMPUS_ROADS) {
    const isSmooth = road.isCurveSmooth !== false;
    const mat =
      road.type === 'pedestrian_axis'
        ? pbr.granitePlaza
        : road.type === 'campus_walkway'
          ? pbr.brickWalkway
          : road.type === 'greenway'
            ? pbr.greenwayRedAsphalt
            : road.type === 'municipal_arterial' || road.type === 'municipal_ring'
              ? pbr.asphaltArterial
              : pbr.asphaltCampus;

    const yRoad =
      road.type === 'municipal_arterial'
        ? 0.125
        : road.type === 'municipal_ring'
          ? 0.12
          : road.type === 'campus_main'
            ? 0.115
            : road.type === 'campus_loop'
              ? 0.112
              : road.type === 'greenway'
                ? 0.13
                : road.type === 'campus_walkway'
                  ? 0.105
                  : 0.095;

    const { geo, curve, samples } = createExtrudedRibbonGeometry({
      pts2d: road.points,
      width: road.width,
      yTop: yRoad,
      yBottom: 0.0,
      isSmooth,
      uvTileLength:
        road.type === 'campus_walkway'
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

    // 市政主干道中央立体绿化隔离分车带（带花岗岩缘石包边）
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
        yTop: yRoad + 0.18,
        yBottom: yRoad + 0.12,
        isSmooth,
        uvTileLength: 12
      });
      const medLawn = new THREE.Mesh(medLawnGeo, pbr.roofGardenLawn);
      medLawn.receiveShadow = true;
      root.add(medLawn);
    }
  }

  // 第二遍：沿每条校道两侧构建【真实高出路面 5-6cm 的立体花岗岩路缘石 + 砖铺人行道】
  // 并在与其他车行道相交处自动执行缘石坡道降高，彻底消除交叉口道牙横梗伪影
  for (const { road, yRoad } of roadConfigs) {
    const isSmooth = road.isCurveSmooth !== false;
    const sw = road.sidewalkWidth ?? 0;

    if (road.hasCurb) {
      const curbW = 0.28;
      const curbY = yRoad + 0.055;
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
      const swY = yRoad + 0.045;
      const curbOffset = road.hasCurb ? 0.28 : 0;
      for (const side of [-1, 1]) {
        const { geo: swGeo } = createExtrudedRibbonGeometry({
          pts2d: road.points,
          width: sw,
          yTop: swY,
          yBottom: 0.0,
          lateralOffset: side * (road.width * 0.5 + curbOffset + sw * 0.5),
          isSmooth,
          uvTileLength: 6,
          depressAtCarriageways: carriagewaySamples,
          selfRoadId: road.id
        });
        const swMesh = new THREE.Mesh(swGeo, pbr.sidewalkTile);
        swMesh.receiveShadow = true;
        root.add(swMesh);
      }
    }
  }

  // 第三遍：校道交叉口平顺沥青衔接圆盘（消除多路交汇处中线标线打架与折角缺口）
  const endpointBuckets = new Map<string, { x: number; z: number; maxW: number; count: number; isAsphalt: boolean }>();
  for (const road of CAMPUS_ROADS) {
    const isAsphalt =
      road.type === 'municipal_arterial' ||
      road.type === 'municipal_ring' ||
      road.type === 'campus_main' ||
      road.type === 'campus_loop';
    if (!isAsphalt) continue;
    for (const [px, pz] of [road.points[0], road.points[road.points.length - 1]]) {
      const key = `${Math.round(px / 4) * 4}_${Math.round(pz / 4) * 4}`;
      const prev = endpointBuckets.get(key);
      if (prev) {
        prev.count += 1;
        prev.maxW = Math.max(prev.maxW, road.width);
      } else {
        endpointBuckets.set(key, { x: px, z: pz, maxW: road.width, count: 1, isAsphalt });
      }
    }
  }
  for (const junc of endpointBuckets.values()) {
    const r = junc.count >= 2 ? junc.maxW * 0.62 : junc.maxW * 0.48;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.118, 24), pbr.asphaltPlain);
    disc.position.set(junc.x, 0.059, junc.z);
    disc.receiveShadow = true;
    root.add(disc);
  }

  // =========================================================================
  // 4. 全校建筑门前入户接驳铺装（Apron Plazas & Connectors — 消除建筑孤立长在草皮上的割裂感）
  // =========================================================================
  const skipApronIds = new Set([
    'zhishan-lake',
    'boya-bridge',
    'motto-tower',
    'main-gate',
    'west-gate',
    'south1-gate'
  ]);

  for (const b of BUILDING_REGISTRY) {
    if (skipApronIds.has(b.id)) continue;

    // 4a. 建筑基底周边花岗岩散水与前导集散平台
    const padW = Math.min(b.dimensions.length * 0.88, b.dimensions.length + 6);
    const padD = Math.min(b.dimensions.width * 0.88, b.dimensions.width + 6);
    const apronPad = new THREE.Mesh(new THREE.BoxGeometry(padW, 0.08, padD), pbr.sidewalkTile);
    apronPad.position.set(b.meterPos.x, 0.04, b.meterPos.z);
    apronPad.rotation.y = b.rotationY;
    apronPad.receiveShadow = true;
    root.add(apronPad);

    // 4b. 从建筑主入口锚点自动寻优连接至最近一条校园道路的透水步砖/花岗岩入户支路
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

    if (bestDist > 3.5 && bestDist < 72) {
      const connW = b.priority === 1 ? 9.5 : 6.8;
      const { geo: connGeo } = createExtrudedRibbonGeometry({
        pts2d: [
          [b.meterPos.x * 0.25 + entry.x * 0.75, b.meterPos.z * 0.25 + entry.z * 0.75],
          [entry.x, entry.z],
          [nearestX, nearestZ]
        ],
        width: connW,
        yTop: 0.092,
        yBottom: 0.0,
        isSmooth: false,
        uvTileLength: 7
      });
      const connMesh = new THREE.Mesh(
        connGeo,
        b.zone === 'living_dorm' || b.zone === 'living_canteen' ? pbr.brickWalkway : pbr.granitePlaza
      );
      connMesh.receiveShadow = true;
      root.add(connMesh);
    }
  }

  // =========================================================================
  // 5. 校道交通工程细节：18处斑马线停止线 + 10处黑黄橡胶减速带 + 14座校道路名牌 + 4座公交站亭
  // =========================================================================
  for (const cw of CAMPUS_CROSSWALKS) {
    const cwMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(cw.width, cw.length),
      pbr.crosswalkMarking
    );
    cwMesh.rotation.x = -Math.PI / 2;
    cwMesh.rotation.z = cw.rotY;
    cwMesh.position.set(cw.x, 0.132, cw.z);
    cwMesh.receiveShadow = true;
    root.add(cwMesh);
  }

  const bumpBlackMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.78 });
  const bumpYellowMat = new THREE.MeshStandardMaterial({ color: 0xdca028, roughness: 0.65 });
  for (const sb of CAMPUS_SPEED_BUMPS) {
    const bg = new THREE.Group();
    bg.position.set(sb.x, 0.12, sb.z);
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

  // 6. 图书馆南广场 + 广州大学中心广场（图书馆广场） + 校训塔（钟楼）广场 + 行政楼广场 + 正门迎宾国旗台 + 《地球上的红飘带》
  const libPlaza = new THREE.Mesh(new THREE.PlaneGeometry(138, 68), pbr.granitePlaza);
  libPlaza.rotation.x = -Math.PI / 2;
  libPlaza.rotation.z = 0.046;
  libPlaza.position.set(2, 0.085, 52);
  libPlaza.receiveShadow = true;
  root.add(libPlaza);

  // 图书馆与行政东西楼之间的开阔【图书馆中心广场】（举办大型游园会、百人彩绘、专场招聘会的真实中心广场）
  const centralSquareGroup = new THREE.Group();
  centralSquareGroup.position.set(6.2, 0, 154);
  centralSquareGroup.rotation.y = 0.046;
  const centralPaving = new THREE.Mesh(new THREE.PlaneGeometry(118, 128), pbr.granitePlaza);
  centralPaving.rotation.x = -Math.PI / 2;
  centralPaving.position.y = 0.082;
  centralPaving.receiveShadow = true;
  centralSquareGroup.add(centralPaving);

  // 中心广场中轴两侧对称花岗岩围边生态草坪花池（保留中央 30m 宽贯通礼仪检阅/活动铺装大道）
  for (const sx of [-36, 36]) {
    for (const sz of [-31, 31]) {
      const curbBed = new THREE.Mesh(new THREE.BoxGeometry(36, 0.24, 48), pbr.graniteWarm);
      curbBed.position.set(sx, 0.12, sz);
      curbBed.receiveShadow = true;
      centralSquareGroup.add(curbBed);
      const bedLawn = new THREE.Mesh(new THREE.BoxGeometry(33.4, 0.3, 45.4), pbr.roofGardenLawn);
      bedLawn.position.set(sx, 0.15, sz);
      bedLawn.receiveShadow = true;
      centralSquareGroup.add(bedLawn);
    }
  }
  root.add(centralSquareGroup);

  // 校训塔（钟楼）圆形外围花岗岩广场 (x=-88, z=60.4)
  const towerPlazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(28, 28, 0.16, 40), pbr.granitePlaza);
  towerPlazaDisc.position.set(-88, 0.08, 60.4);
  towerPlazaDisc.receiveShadow = true;
  root.add(towerPlazaDisc);

  // 校训塔西侧、至善湖南岸与理科北楼之间的标志性人文景观：【孔子圣像】(Google Maps 实测 113.36925, 23.04015)
  const confuciusGroup = new THREE.Group();
  confuciusGroup.position.set(-122, 0, 42);
  const confPad = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 0.24, 24), pbr.granitePlaza);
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

  const adminPlaza = new THREE.Mesh(new THREE.PlaneGeometry(98, 86), pbr.granitePlaza);
  adminPlaza.rotation.x = -Math.PI / 2;
  adminPlaza.rotation.z = 0.046;
  adminPlaza.position.set(11, 0.085, 276);
  adminPlaza.receiveShadow = true;
  root.add(adminPlaza);

  // 正门至行政东西楼之间的开阔迎宾礼仪花坛与升旗台（保持正门直望中心广场与图书馆的通透视线）
  const southWelcomeGroup = new THREE.Group();
  southWelcomeGroup.position.set(16.5, 0, 368);
  southWelcomeGroup.rotation.y = 0.046;
  const welcomeRing = new THREE.Mesh(new THREE.CylinderGeometry(16, 17, 0.36, 36), pbr.graniteWarm);
  welcomeRing.position.y = 0.18;
  welcomeRing.receiveShadow = true;
  southWelcomeGroup.add(welcomeRing);
  const welcomeLawn = new THREE.Mesh(new THREE.CylinderGeometry(13.8, 13.8, 0.44, 36), pbr.roofGardenLawn);
  welcomeLawn.position.y = 0.22;
  welcomeLawn.receiveShadow = true;
  southWelcomeGroup.add(welcomeLawn);
  const flagPedestal = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.75, 3.6), pbr.graniteLight);
  flagPedestal.position.y = 0.55;
  southWelcomeGroup.add(flagPedestal);
  const flagPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.16, 18.5, 10),
    pbr.titaniumSilverRoof
  );
  flagPole.position.y = 9.8;
  flagPole.castShadow = true;
  southWelcomeGroup.add(flagPole);
  root.add(southWelcomeGroup);

  // 党建红色文化长廊入口标志性《地球上的红飘带》砖红主题雕塑（行政东楼东北与文清楼长廊起点）
  const ribbonSculpt = new THREE.Group();
  ribbonSculpt.position.set(102, 0, 248);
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

  const gatePlaza = new THREE.Mesh(new THREE.PlaneGeometry(78, 36), pbr.granitePlaza);
  gatePlaza.rotation.x = -Math.PI / 2;
  gatePlaza.rotation.z = 0.046;
  gatePlaza.position.set(22, 0.085, 456);
  gatePlaza.receiveShadow = true;
  root.add(gatePlaza);

  // =========================================================================
  // 7. 至善湖（真实区位：图书馆西侧、校训塔北侧、理科北楼东侧，82m × 122m 南北向自然有机湖体）
  // =========================================================================
  const lakeRec = BUILDING_MAP.get('zhishan-lake')!;
  const lakeGroup = new THREE.Group();
  lakeGroup.position.set(lakeRec.meterPos.x, 0, lakeRec.meterPos.z);

  // Shape 平面 (x, y) 在 rotateX(-PI/2) 后映射为世界偏移 (dx = x, dz = -y)
  // 东西半宽约 ±39m (x: -148..-70)，南北半长约 ±58m (z: -95..+21)
  const lakeShape = new THREE.Shape();
  lakeShape.moveTo(-36, -6);
  lakeShape.bezierCurveTo(-42, 26, -32, 56, -4, 59);
  lakeShape.bezierCurveTo(24, 62, 40, 36, 37, 4);
  lakeShape.bezierCurveTo(35, -24, 39, -52, 10, -58);
  lakeShape.bezierCurveTo(-18, -62, -33, -34, -36, -6);

  const rimGeo = new THREE.ExtrudeGeometry(lakeShape, {
    depth: 0.35,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 1.4,
    bevelSegments: 2
  });
  rimGeo.rotateX(-Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, pbr.granitePlaza);
  rimMesh.position.y = 0.06;
  rimMesh.receiveShadow = true;
  lakeGroup.add(rimMesh);

  const waterGeo = new THREE.ShapeGeometry(lakeShape, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, pbr.lakeWater);
  waterMesh.position.y = 0.44;
  lakeGroup.add(waterMesh);

  // 横跨至善湖东西两岸（连接图书馆西岸亲水步道与理科北楼东侧湖岸）的折线木石曲桥
  const bridgeSegs: Array<[number, number, number, number]> = [
    [-25, 4, 21, 1.38],
    [-8, 1, 20, 1.76],
    [9, 3.5, 20, 1.36],
    [26, 2, 19, 1.68]
  ];
  for (const [bx, bz, blen, rotY] of bridgeSegs) {
    const seg = new THREE.Group();
    seg.position.set(bx, 0, bz);
    seg.rotation.y = rotY;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.32, blen), pbr.teakTimber);
    deck.position.y = 0.85;
    deck.castShadow = true;
    deck.receiveShadow = true;
    seg.add(deck);
    for (const side of [-2.4, 2.4]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, blen), pbr.teakTimber);
      rail.position.set(side, 1.38, 0);
      seg.add(rail);
    }
    lakeGroup.add(seg);
  }

  // 至善湖西北岸（桃李园侧）标志性重檐六角水榭景亭 —— 德馨亭
  const pav = new THREE.Group();
  pav.position.set(-18, 0, -40);
  const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.4, 0.65, 6), pbr.granitePlaza);
  pavBase.position.y = 0.55;
  pav.add(pavBase);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 3.8, 8), pbr.crimsonCorridor);
    col.position.set(Math.cos(a) * 4.6, 2.75, Math.sin(a) * 4.6);
    col.castShadow = true;
    pav.add(col);
  }
  const roof1 = new THREE.Mesh(new THREE.ConeGeometry(7.0, 1.8, 6), pbr.structuralSteelDark);
  roof1.position.y = 5.35;
  roof1.castShadow = true;
  pav.add(roof1);
  const roof2 = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.9, 6), pbr.structuralSteelDark);
  roof2.position.y = 6.75;
  roof2.castShadow = true;
  pav.add(roof2);
  lakeGroup.add(pav);

  const swanConfigs: Array<[number, number, number, number, number, number]> = [
    [-8, -22, 11, 14, 0.18, 0],
    [-3, -16, 10, 12, 0.18, 0.45],
    [6, 24, 12, 14, -0.15, 1.8],
    [10, 28, 10, 12, -0.15, 2.3]
  ];
  for (const [cx, cz, rx, rz, spd, ph] of swanConfigs) {
    const sMesh = createBlackSwanMesh();
    sMesh.position.set(lakeRec.meterPos.x + cx, 0.44, lakeRec.meterPos.z + cz);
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

  tagBuildingPickable(lakeGroup, 'zhishan-lake', pickables);
  root.add(lakeGroup);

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
  // 校内慢速行驶的广大校园观光通勤电瓶车（沿广大路与环校南路穿行）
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
