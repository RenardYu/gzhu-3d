import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAMPUS_ROADS } from '../data/roadNetwork';
import { BUILDING_REGISTRY } from '../data/buildingRegistry';
import { PbrMaterialLibrary } from '../materials/pbrLibrary';

type CarriagewayRef = { id: string; halfWidth: number; samples: Array<[number, number]> };

function distToSamples(px: number, pz: number, samples: Array<[number, number]>): number {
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

function createBanyanCanopyGeo(isBauhiniaFlowering = false): THREE.BufferGeometry {
  const clusters: Array<[number, number, number, number, number]> = [
    [0, 0.3, 0, 3.6, 0.72],
    [-2.4, -0.35, 1.3, 2.7, 0.68],
    [2.5, -0.3, 1.1, 2.8, 0.7],
    [0.7, -0.35, -2.3, 2.75, 0.66],
    [-1.9, -0.25, -2.0, 2.5, 0.7],
    [0.3, 1.85, 0.2, 2.6, 0.65]
  ];

  const geos: THREE.BufferGeometry[] = [];
  const shadowC = new THREE.Color(isBauhiniaFlowering ? 0x3f4f38 : 0x24381f);
  const midC = new THREE.Color(isBauhiniaFlowering ? 0x7d5360 : 0x38542f);
  const sunC = new THREE.Color(isBauhiniaFlowering ? 0xb57486 : 0x4e6e40);

  for (const [cx, cy, cz, rad, sqY] of clusters) {
    const g = new THREE.IcosahedronGeometry(rad, 2);
    const pos = g.attributes.position;
    const cols = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i) * sqY;
      let vz = pos.getZ(i);
      const n =
        1 +
        0.13 * Math.sin(vx * 1.8 + cz) +
        0.11 * Math.cos(vy * 2.1 + cx) +
        0.09 * Math.sin(vz * 2.4);
      vx = vx * n + cx;
      vy = vy * n + cy;
      vz = vz * n + cz;
      pos.setXYZ(i, vx, vy, vz);

      const t = THREE.MathUtils.clamp((vy + 2.6) / 6.2, 0, 1);
      const c = new THREE.Color();
      if (t < 0.45) c.lerpColors(shadowC, midC, t / 0.45);
      else c.lerpColors(midC, sunC, (t - 0.45) / 0.55);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    geos.push(g);
  }
  return mergeGeometries(geos, false)!;
}

function createBanyanTrunkGeo(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.34, 0.58, 4.6, 7);
  trunk.translate(0, 2.3, 0);
  const b1 = new THREE.CylinderGeometry(0.16, 0.26, 2.4, 6);
  b1.rotateZ(0.5);
  b1.translate(-0.7, 4.4, 0.15);
  const b2 = new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6);
  b2.rotateZ(-0.46);
  b2.rotateY(1.0);
  b2.translate(0.62, 4.3, -0.35);
  return mergeGeometries([trunk, b1, b2], false)!;
}

function createRoyalPalmGeo(): { trunk: THREE.BufferGeometry; fronds: THREE.BufferGeometry } {
  const t1 = new THREE.CylinderGeometry(0.24, 0.38, 9.5, 8);
  t1.translate(0, 4.75, 0);
  const t2 = new THREE.CylinderGeometry(0.22, 0.24, 1.8, 8);
  t2.translate(0, 10.3, 0);

  const frondList: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const tilt = i % 2 === 0 ? 0.55 : 0.85;
    const f = new THREE.BoxGeometry(0.55, 0.08, 4.2);
    f.translate(0, 0, 2.0);
    f.rotateX(tilt);
    f.rotateY(angle);
    f.translate(0, 11.1, 0);
    frondList.push(f);
  }
  return {
    trunk: mergeGeometries([t1, t2], false)!,
    fronds: mergeGeometries(frondList, false)!
  };
}

export function buildSubtropicalVegetationAndFurniture(
  root: THREE.Group,
  pbr: PbrMaterialLibrary,
  carriageways: CarriagewayRef[] = []
) {
  const banyanPts: Array<[number, number]> = [];
  const bauhiniaPts: Array<[number, number]> = [];
  const palmPts: Array<[number, number]> = [];
  const treePitPts: Array<[number, number]> = [];
  const lampPts: Array<[number, number, number]> = [];
  const benchPts: Array<[number, number, number]> = [];
  const bikeBayPts: Array<[number, number, number]> = [];

  const isInsideBuilding = (x: number, z: number, pad = 5.5): boolean => {
    // 严格防止树木、树池与路灯落入至善湖水面或校训塔圆形广场内
    if (Math.hypot((x + 109) / 45, (z + 37) / 64) < 1.05) return true;
    if (Math.hypot(x + 88, z - 60.4) < 29.5) return true;
    for (const b of BUILDING_REGISTRY) {
      if (b.id === 'zhishan-lake') continue;
      const dx = x - b.meterPos.x;
      const dz = z - b.meterPos.z;
      const c = Math.cos(-b.rotationY);
      const s = Math.sin(-b.rotationY);
      const lx = Math.abs(dx * c + dz * s);
      const lz = Math.abs(-dx * s + dz * c);
      if (lx < b.dimensions.length * 0.5 + pad && lz < b.dimensions.width * 0.5 + pad) {
        return true;
      }
    }
    return false;
  };

  // 严格保证行道树与路灯绝不落入任何交叉校道车行道内（消除路口中央长树的违和感）
  const isOnAnyCarriageway = (x: number, z: number, margin = 1.6): boolean => {
    for (const cw of carriageways) {
      if (distToSamples(x, z, cw.samples) < cw.halfWidth + margin) {
        return true;
      }
    }
    return false;
  };

  // 1. 沿全校 26 条三级校道两侧精准布设行道树、花岗岩树池、校园路灯与林荫休息长椅
  for (const road of CAMPUS_ROADS) {
    if (road.type === 'greenway') continue; // 与外环西路紧邻，共享外环滨江花树带

    const vecs = road.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(
      vecs,
      false,
      'catmullrom',
      road.isCurveSmooth === false ? 0.02 : 0.28
    );
    const len = curve.getLength();

    if (road.id === 'central-ceremonial-axis') {
      const steps = Math.floor(len / 18);
      for (let i = 1; i < steps; i++) {
        const u = i / steps;
        const pt = curve.getPoint(u);
        if (Math.abs(pt.z - 368) < 18) continue; // 避开南门迎宾国旗环岛
        const tan = curve.getTangent(u);
        const nx = -tan.z;
        const nz = tan.x;
        for (const side of [-1, 1]) {
          const px = pt.x + nx * 16.5 * side;
          const pz = pt.z + nz * 16.5 * side;
          if (!isOnAnyCarriageway(px, pz, 1.2) && !isInsideBuilding(px, pz, 3)) {
            palmPts.push([px, pz]);
            treePitPts.push([px, pz]);
          }
          const lx = pt.x + nx * 14.0 * side;
          const lz = pt.z + nz * 14.0 * side;
          if (!isOnAnyCarriageway(lx, lz, 0.8)) {
            lampPts.push([lx, lz, Math.atan2(tan.x, tan.z) + (side > 0 ? 0 : Math.PI)]);
          }
        }
      }
      continue;
    }

    const spacing =
      road.type === 'municipal_arterial'
        ? 24
        : road.type === 'campus_walkway'
          ? 20
          : 19;
    const steps = Math.floor(len / spacing);
    const sw = road.sidewalkWidth ?? 0;
    const treeOffset = road.width * 0.5 + (sw > 0 ? sw + 1.1 : 2.4);
    const lampOffset = road.width * 0.5 + (sw > 0 ? 0.75 : 1.1);

    for (let i = 1; i < steps; i++) {
      const u = i / steps;
      const pt = curve.getPoint(u);
      const tan = curve.getTangent(u);
      const nx = -tan.z;
      const nz = tan.x;
      const rot = Math.atan2(tan.x, tan.z);

      for (const side of [-1, 1]) {
        const tx = pt.x + nx * treeOffset * side;
        const tz = pt.z + nz * treeOffset * side;
        if (!isInsideBuilding(tx, tz, 3.8) && !isOnAnyCarriageway(tx, tz, 2.2)) {
          const useFlower =
            (road.id === 'outer-ring-west' && i % 3 === 0) ||
            (road.id === 'hongmian-road' && i % 3 === 0) ||
            (road.id === 'guangda-road' && i % 5 === 0) ||
            (road.type === 'campus_walkway' && i % 4 === 0);
          if (useFlower) bauhiniaPts.push([tx, tz]);
          else banyanPts.push([tx, tz]);

          if (road.type === 'campus_main' || road.type === 'campus_loop') {
            treePitPts.push([tx, tz]);
          }
        }
      }

      // 校道单侧/双侧路灯与林荫道石木长椅
      if (i % 2 === 0) {
        const lx = pt.x + nx * lampOffset;
        const lz = pt.z + nz * lampOffset;
        if (!isInsideBuilding(lx, lz, 2.0) && !isOnAnyCarriageway(lx, lz, 0.6)) {
          lampPts.push([lx, lz, rot]);
        }
      }
      if (
        (road.type === 'campus_main' || road.type === 'campus_walkway') &&
        i % 4 === 1
      ) {
        const bx = pt.x - nx * (road.width * 0.5 + (sw > 0 ? sw * 0.7 : 1.5));
        const bz = pt.z - nz * (road.width * 0.5 + (sw > 0 ? sw * 0.7 : 1.5));
        if (!isInsideBuilding(bx, bz, 3.0) && !isOnAnyCarriageway(bx, bz, 1.4)) {
          benchPts.push([bx, bz, rot + Math.PI * 0.5]);
        }
      }

      // 中环西路中央 3.6m 宽分车绿岛乔木列
      if (road.id === 'middle-ring-west' && i % 2 === 1) {
        if (Math.hypot(pt.x - 100.5, pt.z + 33.8) > 18 && Math.hypot(pt.x - 378, pt.z - 46) > 18) {
          banyanPts.push([pt.x, pt.z]);
        }
      }
    }
  }

  // 2. 环至善湖（图书馆西侧湖岸 & 西北桃李园）生态花木疏林（细叶榕 + 宫粉紫荆交织）
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const tx = -109 + Math.cos(a) * 46;
    const tz = -37 + Math.sin(a) * 66;
    if (!isInsideBuilding(tx, tz, 3.5) && !isOnAnyCarriageway(tx, tz, 2.2)) {
      if (i % 2 === 0) bauhiniaPts.push([tx, tz]);
      else banyanPts.push([tx, tz]);
    }
  }

  // 3. 共享单车划线停放位（紧贴新版校道人行道外侧划线区）
  bikeBayPts.push(
    [52, 74, 0.04],     // 图书馆南广场东侧单车区
    [168, 334, 0.04],   // 文清楼南环校南路单车区
    [282, 334, 0.04],   // 文新楼南环校南路单车区
    [-142, 142, 1.57],  // 理科南楼东格物路单车区
    [-92, -182, 1.57],  // 2024创新大楼门前单车区
    [134, -84, 1.2],    // 广大商中红棉路口单车区
    [522, -152, 0.02],  // 兰苑饭堂南广大路单车区
    [382, -230, 1.57],  // 菊苑饭堂东菊兰中街单车区
    [738, -22, 1.57]    // 梅苑饭堂西环校东路单车区
  );

  const dummy = new THREE.Object3D();

  // Instanced 细叶榕 & 宫粉紫荆
  const trunkGeo = createBanyanTrunkGeo();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x554437, roughness: 0.94 });
  const greenCanopyGeo = createBanyanCanopyGeo(false);
  const flowerCanopyGeo = createBanyanCanopyGeo(true);
  const canopyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });

  const allTreePts = [...banyanPts, ...bauhiniaPts];
  if (allTreePts.length > 0) {
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, allTreePts.length);
    trunkInst.castShadow = true;
    allTreePts.forEach(([x, z], idx) => {
      const sc = 0.82 + ((idx * 37) % 10) * 0.042;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, ((idx * 67) % 360) * (Math.PI / 180), 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
    });
    root.add(trunkInst);
  }

  if (banyanPts.length > 0) {
    const greenInst = new THREE.InstancedMesh(greenCanopyGeo, canopyMat, banyanPts.length);
    greenInst.castShadow = true;
    greenInst.receiveShadow = true;
    banyanPts.forEach(([x, z], idx) => {
      const sc = 0.82 + ((idx * 37) % 10) * 0.042;
      dummy.position.set(x, 5.3 * sc, z);
      dummy.rotation.set(0, ((idx * 53) % 360) * (Math.PI / 180), 0);
      dummy.scale.set(sc * 1.06, sc * 0.9, sc * 1.06);
      dummy.updateMatrix();
      greenInst.setMatrixAt(idx, dummy.matrix);
    });
    root.add(greenInst);
  }

  if (bauhiniaPts.length > 0) {
    const flowerInst = new THREE.InstancedMesh(flowerCanopyGeo, canopyMat, bauhiniaPts.length);
    flowerInst.castShadow = true;
    flowerInst.receiveShadow = true;
    bauhiniaPts.forEach(([x, z], idx) => {
      const sc = 0.84 + ((idx * 29) % 8) * 0.04;
      dummy.position.set(x, 5.2 * sc, z);
      dummy.rotation.set(0, ((idx * 41) % 360) * (Math.PI / 180), 0);
      dummy.scale.set(sc, sc * 0.9, sc);
      dummy.updateMatrix();
      flowerInst.setMatrixAt(idx, dummy.matrix);
    });
    root.add(flowerInst);
  }

  // Instanced 行道树花岗岩方形树池石框
  if (treePitPts.length > 0) {
    const pitOuter = new THREE.BoxGeometry(1.75, 0.22, 1.75);
    pitOuter.translate(0, 0.11, 0);
    const pits = new THREE.InstancedMesh(pitOuter, pbr.curbGranite, treePitPts.length);
    pits.receiveShadow = true;
    treePitPts.forEach(([x, z], idx) => {
      dummy.position.set(x, 0.02, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pits.setMatrixAt(idx, dummy.matrix);
    });
    root.add(pits);
  }

  // Instanced 大王椰礼仪树列
  if (palmPts.length > 0) {
    const palmGeos = createRoyalPalmGeo();
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x9b958a, roughness: 0.86 });
    const palmFrondMat = new THREE.MeshStandardMaterial({ color: 0x3b6032, roughness: 0.82 });
    const pTrunks = new THREE.InstancedMesh(palmGeos.trunk, palmTrunkMat, palmPts.length);
    const pFronds = new THREE.InstancedMesh(palmGeos.fronds, palmFrondMat, palmPts.length);
    pTrunks.castShadow = true;
    pFronds.castShadow = true;
    palmPts.forEach(([x, z], idx) => {
      const sc = 0.95 + (idx % 4) * 0.04;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, idx * 0.7, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(idx, dummy.matrix);
      pFronds.setMatrixAt(idx, dummy.matrix);
    });
    root.add(pTrunks, pFronds);
  }

  // Instanced 校园路灯 (高8.2m 1:1比例)
  if (lampPts.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.16, 8.2, 6);
    poleGeo.translate(0, 4.1, 0);
    const armGeo = new THREE.BoxGeometry(1.6, 0.12, 0.16);
    armGeo.translate(-0.7, 8.15, 0);
    const fullPole = mergeGeometries([poleGeo, armGeo], false)!;
    const headGeo = new THREE.BoxGeometry(0.65, 0.14, 0.32);
    headGeo.translate(-1.35, 8.05, 0);

    const poles = new THREE.InstancedMesh(fullPole, pbr.structuralSteelDark, lampPts.length);
    const heads = new THREE.InstancedMesh(headGeo, pbr.streetLampEmissive, lampPts.length);
    lampPts.forEach(([x, z, rot], idx) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);
      heads.setMatrixAt(idx, dummy.matrix);
    });
    root.add(poles, heads);
  }

  // Instanced 校道林荫休息长椅
  if (benchPts.length > 0) {
    const seat = new THREE.BoxGeometry(1.85, 0.1, 0.48);
    seat.translate(0, 0.48, 0);
    const back = new THREE.BoxGeometry(1.85, 0.38, 0.08);
    back.translate(0, 0.72, -0.2);
    const benchWoodGeo = mergeGeometries([seat, back], false)!;
    const benches = new THREE.InstancedMesh(benchWoodGeo, pbr.teakTimber, benchPts.length);
    benches.castShadow = true;
    benchPts.forEach(([x, z, rot], idx) => {
      dummy.position.set(x, 0.14, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      benches.setMatrixAt(idx, dummy.matrix);
    });
    root.add(benches);
  }

  // 共享单车划线停放区
  const meituanMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.45, metalness: 0.3 });
  const helloMat = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.45, metalness: 0.3 });
  const bikeLineMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

  for (const [bx, bz, rot] of bikeBayPts) {
    const bay = new THREE.Group();
    bay.position.set(bx, 0.15, bz);
    bay.rotation.y = rot;
    const lineFrame = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.55, 4), bikeLineMat);
    lineFrame.rotation.x = -Math.PI / 2;
    lineFrame.rotation.z = Math.PI / 4;
    lineFrame.scale.set(2.2, 0.65, 1);
    bay.add(lineFrame);

    for (let i = -5; i <= 5; i++) {
      const bike = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.92, 1.55),
        i % 2 === 0 ? meituanMat : helloMat
      );
      bike.position.set(i * 0.72, 0.48, 0);
      bike.castShadow = true;
      bay.add(bike);
    }
    root.add(bay);
  }
}
