import * as THREE from 'three';
import { BUILDING_MAP, BuildingRecord } from '../data/buildingRegistry';
import { PbrMaterialLibrary, getArchitecturalPlaqueMaterial } from '../materials/pbrLibrary';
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

/**
 * 文科教学楼群各栋独立差异化建模：
 * 文清楼(U形合院+1F架空)、文新楼(合院+阶梯大教室凸体)、文俊西楼(L形实验翼)、文俊东楼(全通透架空层)、文逸楼(6F回字内院)
 */
function buildHumanitiesBuilding(
  id: 'wenqing' | 'wenxin' | 'wenjun-west' | 'wenjun-east' | 'wenyi',
  rec: BuildingRecord,
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const L = rec.dimensions.length;
  const W = rec.dimensions.width;
  const H = rec.dimensions.height;

  box(g, L + 6, 0.25, W + 6, 0, 0.12, 0, pbr.granitePlaza);

  if (id === 'wenyi') {
    // 文逸楼：6层回字形围合内院
    const wingD = 14.5;
    box(g, L, H, wingD, 0, H * 0.5, W * 0.5 - wingD * 0.5, pbr.facadeHumanities);
    box(g, L, H, wingD, 0, H * 0.5, -W * 0.5 + wingD * 0.5, pbr.facadeHumanities);
    box(g, 15, H, W - wingD * 2, -L * 0.5 + 7.5, H * 0.5, 0, pbr.facadeHumanities);
    box(g, 15, H, W - wingD * 2, L * 0.5 - 7.5, H * 0.5, 0, pbr.facadeHumanities);
    // 南立面中央6层玻璃门厅与陶土门框
    box(g, 18, H + 0.8, 3.2, 0, (H + 0.8) * 0.5, W * 0.5 + 0.6, pbr.terracottaCladding);
    box(g, 14, H - 1.5, 3.6, 0, H * 0.5 + 0.5, W * 0.5 + 0.7, pbr.curtainGlassCoated);
  } else if (id === 'wenjun-west') {
    // 文俊西楼：L形院落实验教学楼
    box(g, L, H, 16, 0, H * 0.5, -W * 0.5 + 8, pbr.facadeHumanities);
    box(g, 18, H, W - 16, -L * 0.5 + 9, H * 0.5, 8, pbr.facadeHumanities);
    box(g, 12, H + 1.4, 17, L * 0.5 - 6, (H + 1.4) * 0.5, -W * 0.5 + 8, pbr.terracottaCladding);
  } else {
    // 文清 / 文新 / 文俊东：岭南底层3.8m通透架空柱廊 + 南北双排教室合院 + 水平遮阳百叶
    const wingD = 15.0;
    const southZ = W * 0.5 - wingD * 0.5;
    const northZ = -W * 0.5 + wingD * 0.5;

    // 一楼架空柱列
    for (let px = -L * 0.44; px <= L * 0.44; px += 6.8) {
      box(g, 0.85, 3.8, 0.85, px, 1.9, southZ + 5.5, pbr.graniteWarm);
      box(g, 0.85, 3.8, 0.85, px, 1.9, southZ - 5.5, pbr.graniteWarm);
      box(g, 0.85, 3.8, 0.85, px, 1.9, northZ + 5.5, pbr.graniteWarm);
    }
    // 2-5层主体
    box(g, L, H - 3.8, wingD, 0, 3.8 + (H - 3.8) * 0.5, southZ, pbr.facadeHumanities);
    box(g, L, H - 3.8, wingD, 0, 3.8 + (H - 3.8) * 0.5, northZ, pbr.facadeHumanities);

    // 东西两端陶土红楼梯电梯核贯通落地
    for (const side of [-1, 1]) {
      box(g, 6.5, H + 1.2, W, side * (L * 0.5 - 3.25), (H + 1.2) * 0.5, 0, pbr.terracottaCladding);
    }
    // 中央跨庭院连廊与水平遮阳板
    box(g, 10, H - 3.8, W - wingD * 2, 0, 3.8 + (H - 3.8) * 0.5, 0, pbr.curtainGlassCoated);
    for (let fy = 7.4; fy < H; fy += 4.0) {
      box(g, L - 13, 0.28, 1.1, 0, fy, southZ + wingD * 0.5 + 0.45, pbr.graniteLight);
    }

    // 文新楼特有：北侧外凸扇形阶梯合班大教室体块
    if (id === 'wenxin') {
      box(g, 24, 11.5, 12, 0, 5.75, -W * 0.5 - 5.5, pbr.graniteWarm);
      box(g, 20, 7.5, 12.4, 0, 6.2, -W * 0.5 - 5.5, pbr.curtainGlassCoated);
    }
  }

  // 挑檐平顶 + 局部屋顶绿化
  box(g, L + 1.6, 0.65, 16.4, 0, H + 0.32, W * 0.5 - 7.5, pbr.graniteLight);
  box(g, L + 1.6, 0.65, 16.4, 0, H + 0.32, -W * 0.5 + 7.5, pbr.graniteLight);
  box(g, L * 0.65, 0.22, 11, 0, H + 0.72, -W * 0.5 + 7.5, pbr.roofGardenLawn);

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 1.9),
    getArchitecturalPlaqueMaterial(rec.shortName, rec.englishName.toUpperCase())
  );
  plaque.position.set(0, H - 1.6, W * 0.5 + 0.9);
  g.add(plaque);

  return g;
}

/**
 * 2024新建现代大楼独立建模：文渊楼(7F双中庭智慧课室)、文济楼(7F文科创新实验)、创新大楼(8F 3.58万㎡新工科旗舰)
 */
function buildModern2024Complex(
  id: 'wenyuan' | 'wenji' | 'innovation-bldg',
  rec: BuildingRecord,
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const L = rec.dimensions.length;
  const W = rec.dimensions.width;
  const H = rec.dimensions.height;

  box(g, L + 8, 0.32, W + 8, 0, 0.16, 0, pbr.granitePlaza);

  if (id === 'innovation-bldg') {
    // 创新大楼：A栋地上8层高耸铝板幕墙科研主楼 + 2层挑高智能制造机器人实验裙房
    box(g, L * 0.68, H, W * 0.62, -L * 0.14, H * 0.5, -W * 0.12, pbr.facadeModern2024);
    box(g, L * 0.52, 12.5, W * 0.76, L * 0.22, 6.25, W * 0.1, pbr.graniteLight);
    box(g, L * 0.46, 9.2, W * 0.78, L * 0.22, 6.4, W * 0.1, pbr.curtainGlassCoated);
    // 标志性陶土红竖向百叶遮阳翼阵
    for (let fx = -L * 0.44; fx <= L * 0.16; fx += 4.8) {
      box(g, 0.55, H - 4, 1.4, fx, H * 0.5 + 1.5, W * 0.19 + 0.6, pbr.terracottaCladding);
    }
    // 屋顶钢构飘板与光伏板阵
    box(g, L * 0.72, 0.95, W * 0.66, -L * 0.14, H + 0.45, -W * 0.12, pbr.titaniumSilverRoof);
    for (let px = -L * 0.38; px <= L * 0.08; px += 8) {
      const pv = box(g, 6.2, 0.14, 3.6, px, H + 1.4, -W * 0.12, pbr.curtainGlassCoated);
      pv.rotation.x = 0.28;
    }
  } else {
    // 文渊楼 / 文济楼：7层退台式现代陶土与超白玻璃智慧综合体
    box(g, L, H * 0.72, W, 0, H * 0.36, 0, pbr.facadeModern2024);
    box(g, L * 0.78, H * 0.28, W * 0.76, 0, H * 0.86, -2, pbr.facadeModern2024);
    // 中央通高智慧共享玻璃中庭
    box(g, 22, H + 0.5, W + 1.4, 0, (H + 0.5) * 0.5, 0, pbr.curtainGlassCoated);
    box(g, L + 1.8, 0.85, W + 1.8, 0, H * 0.72 + 0.4, 0, pbr.titaniumSilverRoof);
    box(g, L * 0.82, 0.85, W * 0.8, 0, H + 0.4, -2, pbr.titaniumSilverRoof);
    // 退台空中花园绿带
    box(g, L * 0.86, 0.25, 5.5, 0, H * 0.72 + 0.9, W * 0.5 - 3.5, pbr.roofGardenLawn);
  }

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 2.2),
    getArchitecturalPlaqueMaterial(rec.shortName, rec.englishName.toUpperCase())
  );
  plaque.position.set(0, 6.8, W * 0.5 + 0.9);
  g.add(plaque);

  return g;
}

/**
 * 理科北楼（含极具辨识度的屋顶银白色半球天文台圆顶！）& 理科南楼
 */
function buildScienceTeachingBuilding(
  isNorthWithObservatory: boolean,
  rec: BuildingRecord,
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const L = rec.dimensions.length;
  const W = rec.dimensions.width;
  const H = rec.dimensions.height;

  box(g, L + 6, 0.25, W + 6, 0, 0.12, 0, pbr.granitePlaza);

  // 南北双条6层理工教学翼 + 中央钢构玻璃连廊
  box(g, L, H, 16, 0, H * 0.5, W * 0.5 - 8, pbr.facadeScience);
  box(g, L, H, 16, 0, H * 0.5, -W * 0.5 + 8, pbr.facadeScience);
  box(g, 14, H - 3.5, W - 32, -12, (H - 3.5) * 0.5 + 3.5, 0, pbr.curtainGlassCoated);
  box(g, 12, H, W - 32, 22, H * 0.5, 0, pbr.facadeScience);

  box(g, L + 1.6, 0.7, 17.4, 0, H + 0.35, W * 0.5 - 8, pbr.graniteLight);
  box(g, L + 1.6, 0.7, 17.4, 0, H + 0.35, -W * 0.5 + 8, pbr.graniteLight);

  // 理科北楼标志性屋顶【天文台圆顶】(Astronomical Observatory Dome)
  if (isNorthWithObservatory) {
    const obsX = -L * 0.32;
    const obsZ = W * 0.5 - 8;
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.8, 4.8, 28),
      pbr.graniteLight
    );
    drum.position.set(obsX, H + 2.8, obsZ);
    drum.castShadow = true;
    g.add(drum);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(5.65, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
      pbr.titaniumSilverRoof
    );
    dome.position.set(obsX, H + 5.1, obsZ);
    dome.castShadow = true;
    g.add(dome);

    // 天文望远镜观测天窗狭缝
    const slit = box(g, 1.35, 4.6, 6.2, obsX, H + 7.6, obsZ + 2.2, pbr.structuralSteelDark);
    slit.rotation.x = -0.55;
  } else {
    box(g, L * 0.7, 0.22, 12, 0, H + 0.75, -W * 0.5 + 8, pbr.roofGardenLawn);
  }

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 2.0),
    getArchitecturalPlaqueMaterial(rec.shortName, rec.englishName.toUpperCase())
  );
  plaque.position.set(L * 0.5 + 0.2, H - 2.0, W * 0.5 - 8);
  plaque.rotation.y = Math.PI / 2;
  g.add(plaque);

  return g;
}

export function buildAcademicZone(
  root: THREE.Group,
  pbr: PbrMaterialLibrary,
  collisions: CollisionWorld,
  pickables: THREE.Object3D[],
  lods: THREE.LOD[]
) {
  const mount = (id: string, high: THREE.Object3D) => {
    const rec = BUILDING_MAP.get(id);
    if (!rec) return;
    const lod = new THREE.LOD();
    lod.position.set(rec.meterPos.x, 0, rec.meterPos.z);
    lod.rotation.y = rec.rotationY;
    lod.addLevel(high, 0);

    const proxy = new THREE.Group();
    box(
      proxy,
      rec.dimensions.length * 0.94,
      rec.dimensions.height * 0.92,
      rec.dimensions.width * 0.9,
      0,
      rec.dimensions.height * 0.46,
      0,
      pbr.graniteLight
    );
    lod.addLevel(proxy, 1100);

    tagBuildingPickable(lod, id, pickables);
    root.add(lod);
    lods.push(lod);

    collisions.addBoxCollider(
      rec.meterPos.x,
      rec.meterPos.z,
      rec.dimensions.length * 0.92,
      rec.dimensions.width * 0.88,
      rec.rotationY,
      rec.dimensions.height
    );
  };

  // 1. 文科五楼独立建模
  for (const hid of ['wenqing', 'wenxin', 'wenjun-west', 'wenjun-east', 'wenyi'] as const) {
    mount(hid, buildHumanitiesBuilding(hid, BUILDING_MAP.get(hid)!, pbr));
  }

  // 2. 文科区真实二层架空岭南文化长廊 & 党建红色文化长廊（串联图书馆副楼/中心广场东翼—文清楼—文新楼—文俊西/东楼）
  const corridorLinks: Array<[[number, number], [number, number], boolean]> = [
    [[82, 108], [138, 254], true],   // 图书馆副楼南 / 中心广场东侧 -> 文清楼西北《地球上的红飘带》（党建红色文化长廊）
    [[188, 285], [232, 285], false], // 文清楼 <-> 文新楼架空连廊
    [[276, 258], [285, 212], false], // 文新楼 <-> 文俊西楼架空连廊
    [[324, 198], [354, 204], false]  // 文俊西楼 <-> 文俊东楼架空连廊
  ];
  for (const [[x1, z1], [x2, z2], isCrimson] of corridorLinks) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const cg = new THREE.Group();
    cg.position.set((x1 + x2) * 0.5, 0, (z1 + z2) * 0.5);
    cg.rotation.y = angle;
    const roofMat = isCrimson ? pbr.crimsonCorridor : pbr.graniteLight;
    const colMat = isCrimson ? pbr.crimsonCorridor : pbr.graniteWarm;
    box(cg, 4.4, 0.42, len, 0, 4.3, 0, roofMat);
    box(cg, 5.0, 0.22, len + 0.6, 0, 4.65, 0, isCrimson ? pbr.structuralSteelDark : pbr.terracottaCladding);
    const steps = Math.max(2, Math.floor(len / 8));
    for (let i = 0; i <= steps; i++) {
      const pz = -len * 0.46 + (i / steps) * len * 0.92;
      box(cg, 0.38, 4.2, 0.38, -1.8, 2.1, pz, colMat);
      box(cg, 0.38, 4.2, 0.38, 1.8, 2.1, pz, colMat);
    }
    root.add(cg);
  }

  // 3. 音乐舞蹈与美术艺术楼（锯齿北向天光画室屋顶 + 琴房竖向声学百叶）
  const artRec = BUILDING_MAP.get('arts-music')!;
  const artG = new THREE.Group();
  box(artG, 74, 20.5, 44, 0, 10.25, 0, pbr.facadeHumanities);
  for (let sx = -28; sx <= 28; sx += 14) {
    const skylight = box(artG, 11, 3.2, 18, sx, 21.8, -6, pbr.titaniumSilverRoof);
    skylight.rotation.z = 0.24;
  }
  for (let fx = -32; fx <= 32; fx += 3.2) {
    box(artG, 0.38, 19.5, 0.9, fx, 10.2, 22.4, pbr.structuralSteelDark);
  }
  mount('arts-music', artG);

  // 4. 2024新建三大现代教学/实验巨构：文渊楼、文济楼、创新大楼
  for (const mid of ['wenyuan', 'wenji', 'innovation-bldg'] as const) {
    mount(mid, buildModern2024Complex(mid, BUILDING_MAP.get(mid)!, pbr));
  }

  // 5. 理科南楼 & 理科北楼（含屋顶天文台圆顶）+ 跨街连廊
  mount('science-south', buildScienceTeachingBuilding(false, BUILDING_MAP.get('science-south')!, pbr));
  mount('science-north', buildScienceTeachingBuilding(true, BUILDING_MAP.get('science-north')!, pbr));

  // 6. 理学实验楼（7层U形实验综合体 + 屋顶排风风柜群）
  const labRec = BUILDING_MAP.get('science-lab')!;
  const labG = new THREE.Group();
  box(labG, 88, 28.2, 17, 0, 14.1, -17, pbr.facadeScience);
  box(labG, 88, 28.2, 17, 0, 14.1, 17, pbr.facadeScience);
  box(labG, 18, 28.2, 18, -35, 14.1, 0, pbr.facadeScience);
  box(labG, 26, 5.2, 20, 12, 26.2, -17, pbr.curtainGlassCoated); // 718报告厅高窗
  for (let vx = -30; vx <= 30; vx += 12) {
    box(labG, 3.2, 2.2, 2.4, vx, 29.3, 17, pbr.titaniumSilverRoof);
  }
  mount('science-lab', labG);

  // 7. 电子信息楼 & 计算机楼（双子6层实验楼 + 三层跨院玻璃天桥 + 屋顶通信天线塔）
  const eiG = new THREE.Group();
  box(eiG, 92, 24.2, 20, 0, 12.1, -17, pbr.facadeScience);
  box(eiG, 92, 24.2, 20, 0, 12.1, 17, pbr.facadeScience);
  box(eiG, 16, 8.2, 14, 0, 13.5, 0, pbr.curtainGlassCoated);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 11, 8), pbr.structuralSteelDark);
  mast.position.set(32, 29.7, -17);
  eiG.add(mast);
  mount('electronic-info', eiG);

  // 8. 工程南北楼 & 工程抗震研究中心（双6层工科楼 + 16m挑高大跨度结构振动台实验大厅）
  const engG = new THREE.Group();
  box(engG, 82, 24.0, 18, -12, 12.0, -22, pbr.facadeScience);
  box(engG, 82, 24.0, 18, -12, 12.0, 4, pbr.facadeScience);
  // 东翼：挑高16.5m工程抗震振动台重型结构实验大厅
  box(engG, 38, 16.8, 52, 36, 8.4, 4, pbr.rawConcrete);
  box(engG, 39.4, 1.1, 53.4, 36, 17.2, 4, pbr.titaniumSilverRoof);
  box(engG, 38.6, 3.6, 46, 36, 13.8, 4, pbr.curtainGlassCoated); // 工业高侧采光窗带
  mount('engineering-complex', engG);
}
