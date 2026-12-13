import * as THREE from 'three';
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

/**
 * 教学楼与实验楼屋顶通用机电设备组件（电梯机房、排风风柜、多联机空调外机阵列）
 * 彻底消除鸟瞰视角下屋顶空无一物的“白模纸盒顶”观感
 */
function addRooftopMepCluster(
  g: THREE.Group,
  roofY: number,
  centerX: number,
  centerZ: number,
  pbr: PbrMaterialLibrary
) {
  // 电梯机房与楼梯出屋面间
  box(g, 5.8, 2.7, 6.2, centerX - 8, roofY + 1.35, centerZ, pbr.graniteLight);
  box(g, 6.2, 0.28, 6.6, centerX - 8, roofY + 2.82, centerZ, pbr.graniteWarm);
  box(g, 1.2, 2.0, 0.2, centerX - 8, roofY + 1.0, centerZ + 3.15, pbr.structuralSteelDark);

  // VRV 中央空调室外机阵列与金属百叶围挡
  box(g, 11.5, 1.65, 4.4, centerX + 7, roofY + 0.85, centerZ, pbr.structuralSteelDark);
  for (let ux = -4.2; ux <= 4.2; ux += 2.8) {
    box(g, 2.1, 1.45, 1.15, centerX + 7 + ux, roofY + 0.8, centerZ - 0.8, pbr.titaniumSilverRoof);
    box(g, 2.1, 1.45, 1.15, centerX + 7 + ux, roofY + 0.8, centerZ + 0.8, pbr.titaniumSilverRoof);
  }
}

/**
 * 文科教学楼群各栋独立差异化建模：
 * 文清楼(U形合院+1F通透架空+社团宣传栏与自助饮水角)、文新楼(合院+北侧阶梯大教室凸体)、
 * 文俊西楼(L形实验翼)、文俊东楼(全通透架空迎新大厅)、文逸楼(6F回字内院+陶土门廊)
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

  // 建筑防潮散水台基（紧贴建筑轮廓，不溢出遮挡道路）
  box(g, L + 2.2, 0.16, W + 2.2, 0, 0.08, 0, pbr.granitePlaza);
  box(g, L + 0.8, 0.48, W + 0.8, 0, 0.32, 0, pbr.graniteWarm);

  if (id === 'wenyi') {
    // 文逸楼：6层回字形围合内院 + 首层石材基座 + 陶土红通高门框 + 四周灰色水泥防水平屋顶
    const wingD = 14.5;
    box(g, L + 0.4, 3.8, wingD + 0.4, 0, 2.0, W * 0.5 - wingD * 0.5, pbr.graniteWarm);
    box(g, L, H - 3.8, wingD, 0, 3.8 + (H - 3.8) * 0.5, W * 0.5 - wingD * 0.5, pbr.facadeHumanities);
    box(g, L, H, wingD, 0, H * 0.5, -W * 0.5 + wingD * 0.5, pbr.facadeHumanities);
    box(g, 15, H, W - wingD * 2, -L * 0.5 + 7.5, H * 0.5, 0, pbr.facadeHumanities);
    box(g, 15, H, W - wingD * 2, L * 0.5 - 7.5, H * 0.5, 0, pbr.facadeHumanities);

    box(g, L + 0.6, 0.45, wingD + 0.6, 0, H + 0.22, W * 0.5 - wingD * 0.5, pbr.roofWaterproofConcrete);
    box(g, L + 0.6, 0.45, wingD + 0.6, 0, H + 0.22, -W * 0.5 + wingD * 0.5, pbr.roofWaterproofConcrete);
    box(g, 15.4, 0.45, W - wingD * 2, -L * 0.5 + 7.5, H + 0.22, 0, pbr.roofWaterproofConcrete);
    box(g, 15.4, 0.45, W - wingD * 2, L * 0.5 - 7.5, H + 0.22, 0, pbr.roofWaterproofConcrete);

    // 内院采光连廊护栏与庭院绿树花池
    for (let fy = 4.6; fy < H - 1; fy += 3.9) {
      box(g, L - 30, 1.05, 0.25, 0, fy, W * 0.5 - wingD - 0.6, pbr.graniteLight);
      box(g, L - 30, 1.05, 0.25, 0, fy, -W * 0.5 + wingD + 0.6, pbr.graniteLight);
    }
    box(g, 24, 0.35, 10, 0, 0.26, 0, pbr.graniteWarm);
    box(g, 22, 0.45, 8, 0, 0.32, 0, pbr.hedgeFoliage);

    // 南立面中央6层玻璃门厅、陶土门框与入口雨棚台阶
    box(g, 18.5, H + 1.0, 3.4, 0, (H + 1.0) * 0.5, W * 0.5 + 0.6, pbr.terracottaCladding);
    box(g, 14.0, H - 1.6, 3.8, 0, H * 0.5 + 0.5, W * 0.5 + 0.7, pbr.curtainGlassCoated);
    box(g, 16.0, 0.42, 4.4, 0, 4.4, W * 0.5 + 3.4, pbr.titaniumSilverRoof);
    addRooftopMepCluster(g, H + 0.45, 18, -W * 0.5 + 7.5, pbr);
  } else if (id === 'wenjun-west') {
    // 文俊西楼：L形院落实验教学楼 + 浅灰水泥防水平屋顶（不滥用绿屋顶，体现真实校园屋面差异！）
    box(g, L, H - 3.6, 16, 0, 3.6 + (H - 3.6) * 0.5, -W * 0.5 + 8, pbr.facadeHumanities);
    box(g, L + 0.8, 0.45, 16.8, 0, H + 0.22, -W * 0.5 + 8, pbr.roofWaterproofConcrete);
    for (let px = -L * 0.44; px <= L * 0.32; px += 6.5) {
      box(g, 0.85, 3.6, 0.85, px, 1.8, -W * 0.5 + 14.5, pbr.graniteWarm);
      box(g, 0.85, 3.6, 0.85, px, 1.8, -W * 0.5 + 1.5, pbr.graniteWarm);
    }
    box(g, 18, H, W - 16, -L * 0.5 + 9, H * 0.5, 8, pbr.facadeHumanities);
    box(g, 18.6, 0.45, W - 15.4, -L * 0.5 + 9, H + 0.22, 8, pbr.roofWaterproofConcrete);
    box(g, 12.5, H + 1.5, 17.2, L * 0.5 - 6, (H + 1.5) * 0.5, -W * 0.5 + 8, pbr.terracottaCladding);
    box(g, 12.5, H + 1.2, 8.0, -L * 0.5 + 9, (H + 1.2) * 0.5, W * 0.5 - 3, pbr.terracottaCladding);
    addRooftopMepCluster(g, H + 0.45, -8, -W * 0.5 + 8, pbr);
  } else {
    // 文清 / 文新 / 文俊东：岭南底层3.8m全通透架空柱廊 + 南北双排教室合院 + 灰色防水卷材平屋面
    const wingD = 15.0;
    const southZ = W * 0.5 - wingD * 0.5;
    const northZ = -W * 0.5 + wingD * 0.5;
    const isSilverTrim = id === 'wenjun-east';

    for (let px = -L * 0.42; px <= L * 0.42; px += 6.8) {
      box(g, 0.88, 3.8, 0.88, px, 1.9, southZ + 5.8, pbr.graniteWarm);
      box(g, 0.88, 3.8, 0.88, px, 1.9, southZ - 5.8, pbr.graniteWarm);
      box(g, 0.88, 3.8, 0.88, px, 1.9, northZ + 5.8, pbr.graniteWarm);
      box(g, 0.88, 3.8, 0.88, px, 1.9, northZ - 5.8, pbr.graniteWarm);
    }
    box(g, 11.0, 3.5, 8.5, -14, 1.85, southZ, pbr.lobbyWarmGlass);
    box(
      g,
      4.6,
      2.1,
      0.35,
      14,
      1.45,
      southZ + 3.2,
      getShopSignMaterial('教务与考场公告栏', '四六级 · 考研考场指引 · 智慧课室排课表', '#1e3a5f', '#ffffff', '#e63946')
    );

    box(g, L - 26, 0.3, 8.2, 0, 0.22, 0, pbr.graniteWarm);
    box(g, L - 28, 0.42, 6.6, 0, 0.28, 0, pbr.hedgeFoliage);

    box(g, L, H - 3.8, wingD, 0, 3.8 + (H - 3.8) * 0.5, southZ, pbr.facadeHumanities);
    box(g, L, H - 3.8, wingD, 0, 3.8 + (H - 3.8) * 0.5, northZ, pbr.facadeHumanities);
    for (let fy = 4.5; fy < H - 0.5; fy += 4.1) {
      box(g, L - 14, 0.26, 2.1, 0, fy - 0.6, southZ - wingD * 0.5 - 1.0, pbr.graniteLight);
      box(g, L - 14, 1.02, 0.22, 0, fy, southZ - wingD * 0.5 - 1.95, pbr.graniteWarm);
      box(g, L - 14, 0.26, 2.1, 0, fy - 0.6, northZ + wingD * 0.5 + 1.0, pbr.graniteLight);
      box(g, L - 14, 1.02, 0.22, 0, fy, northZ + wingD * 0.5 + 1.95, pbr.graniteWarm);
      box(g, L - 14, 0.3, 1.25, 0, fy + 2.6, southZ + wingD * 0.5 + 0.55, isSilverTrim ? pbr.titaniumSilverRoof : pbr.graniteLight);
      box(g, L - 14, 0.3, 1.15, 0, fy + 2.6, northZ - wingD * 0.5 - 0.5, isSilverTrim ? pbr.titaniumSilverRoof : pbr.graniteLight);
    }

    for (const side of [-1, 1]) {
      const tx = side * (L * 0.5 - 3.6);
      box(g, 7.2, H + 1.4, W + 0.6, tx, (H + 1.4) * 0.5, 0, isSilverTrim ? pbr.graniteWarm : pbr.terracottaCladding);
      box(g, 7.6, 0.45, W + 1.0, tx, H + 1.55, 0, pbr.roofWaterproofConcrete);
      box(g, 2.6, H - 2.4, W + 1.0, tx, H * 0.5 + 0.8, 0, pbr.curtainGlassCoated);
    }

    box(g, 13.5, H + 0.9, 2.2, 0, (H + 0.9) * 0.5, W * 0.5 + 0.5, pbr.terracottaCladding);
    box(g, 10.5, H - 3.8, W - wingD * 2 + 2.4, 0, 3.8 + (H - 3.8) * 0.5, 0, pbr.curtainGlassCoated);
    box(g, 14.5, 0.38, 4.2, 0, 4.1, W * 0.5 + 2.6, pbr.titaniumSilverRoof);

    if (id === 'wenxin') {
      box(g, 25, 11.8, 12.5, 0, 5.9, -W * 0.5 - 5.8, pbr.graniteWarm);
      box(g, 21, 7.6, 13.0, 0, 6.3, -W * 0.5 - 5.8, pbr.curtainGlassCoated);
      box(g, 26.2, 0.55, 13.4, 0, 12.0, -W * 0.5 - 5.8, pbr.roofWaterproofConcrete);
    }

    // 真实水泥防水卷材分格平屋面 + 周边石材女儿墙压顶（仅在文清楼北翼保留1处官方示范屋顶绿化，彻底消除千楼一面绿草顶！）
    box(g, L + 1.2, 0.52, 16.2, 0, H + 0.26, southZ, pbr.roofWaterproofConcrete);
    box(g, L + 1.2, 0.52, 16.2, 0, H + 0.26, northZ, pbr.roofWaterproofConcrete);
    if (id === 'wenqing') {
      box(g, L * 0.46, 0.24, 9.6, -8, H + 0.62, northZ, pbr.roofGardenLawn);
    }
    addRooftopMepCluster(g, H + 0.52, 16, southZ, pbr);
  }

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 2.0),
    getArchitecturalPlaqueMaterial(rec.shortName, rec.englishName.toUpperCase(), '#7a2828', '#f6f1e6')
  );
  plaque.position.set(0, H - 1.4, W * 0.5 + 1.72);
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

  box(g, L + 8, 0.34, W + 8, 0, 0.17, 0, pbr.plazaInlayGranite);

  if (id === 'innovation-bldg') {
    // 创新大楼：A栋地上8层高耸现代科研主楼 + 2层挑高智能制造与机器人实验裙房 + 悬挑入口雨棚
    box(g, L * 0.68, 4.6, W * 0.62, -L * 0.14, 2.3, -W * 0.12, pbr.graniteWarm);
    box(g, L * 0.68, H - 4.6, W * 0.62, -L * 0.14, 4.6 + (H - 4.6) * 0.5, -W * 0.12, pbr.facadeModern2024);

    // 东侧2层挑高12.5m重型智能装备实验裙房
    box(g, L * 0.52, 12.6, W * 0.76, L * 0.22, 6.3, W * 0.1, pbr.graniteLight);
    box(g, L * 0.46, 9.2, W * 0.78, L * 0.22, 6.5, W * 0.1, pbr.curtainGlassCoated);
    box(g, L * 0.54, 0.65, W * 0.78, L * 0.22, 12.9, W * 0.1, pbr.titaniumSilverRoof);
    box(g, L * 0.38, 0.28, W * 0.55, L * 0.22, 13.3, W * 0.1, pbr.roofGardenLawn);

    // 标志性陶土红竖向折板遮阳百叶翼阵与铝合金水平腰线
    for (let fx = -L * 0.45; fx <= L * 0.17; fx += 4.4) {
      box(g, 0.58, H - 4.8, 1.45, fx, 4.8 + (H - 4.8) * 0.5, W * 0.19 + 0.65, pbr.terracottaCladding);
      box(g, 0.48, H - 4.8, 1.25, fx, 4.8 + (H - 4.8) * 0.5, -W * 0.43 - 0.55, pbr.terracottaCladding);
    }
    // 南向主入口通高玻璃门厅与大悬挑银灰金属雨棚
    box(g, 18.0, 9.2, 3.4, -L * 0.12, 4.7, W * 0.19 + 1.8, pbr.curtainGlassCoated);
    box(g, 22.0, 0.55, 7.2, -L * 0.12, 5.2, W * 0.19 + 4.8, pbr.titaniumSilverRoof);

    // 屋顶钢构飘板、冷却机组与太阳能光伏板阵
    box(g, L * 0.72, 0.95, W * 0.66, -L * 0.14, H + 0.45, -W * 0.12, pbr.titaniumSilverRoof);
    addRooftopMepCluster(g, H + 0.95, -L * 0.22, -W * 0.22, pbr);
    for (let px = -L * 0.36; px <= L * 0.12; px += 7.5) {
      const pv = box(g, 5.8, 0.14, 3.4, px, H + 1.45, -W * 0.02, pbr.curtainGlassCoated);
      pv.rotation.x = 0.28;
    }
  } else {
    // 文渊楼 / 文济楼：7层退台式现代陶土与超白玻璃智慧综合体
    box(g, L, 4.4, W, 0, 2.2, 0, pbr.graniteWarm);
    box(g, L, H * 0.72 - 4.4, W, 0, 4.4 + (H * 0.72 - 4.4) * 0.5, 0, pbr.facadeModern2024);
    box(g, L * 0.78, H * 0.28, W * 0.76, 0, H * 0.86, -2, pbr.facadeModern2024);

    // 陶土红竖向百叶立面韵律
    for (let fx = -L * 0.44; fx <= L * 0.44; fx += 5.6) {
      if (Math.abs(fx) < 12) continue;
      box(g, 0.52, H * 0.72 - 4.2, 1.2, fx, 4.2 + (H * 0.72 - 4.2) * 0.5, W * 0.5 + 0.5, pbr.terracottaCladding);
    }

    // 中央通高智慧共享玻璃中庭与悬挑迎宾雨棚
    box(g, 22, H + 0.5, W + 1.4, 0, (H + 0.5) * 0.5, 0, pbr.curtainGlassCoated);
    box(g, 24, 0.52, 6.4, 0, 4.8, W * 0.5 + 3.6, pbr.titaniumSilverRoof);
    box(g, L + 1.8, 0.85, W + 1.8, 0, H * 0.72 + 0.4, 0, pbr.titaniumSilverRoof);
    box(g, L * 0.82, 0.85, W * 0.8, 0, H + 0.4, -2, pbr.titaniumSilverRoof);
    box(g, L * 0.84, 0.28, 5.5, 0, H * 0.72 + 0.9, W * 0.5 - 3.5, pbr.roofGardenLawn);
    addRooftopMepCluster(g, H + 0.82, 12, -4, pbr);
  }

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 2.3),
    getArchitecturalPlaqueMaterial(rec.shortName, rec.englishName.toUpperCase(), '#223242', '#f8fafc')
  );
  plaque.position.set(id === 'innovation-bldg' ? -L * 0.12 : 0, 6.8, (id === 'innovation-bldg' ? W * 0.19 + 3.6 : W * 0.5 + 1.5));
  g.add(plaque);

  return g;
}

/**
 * 理科北楼（含极具辨识度的屋顶银白色半球天文台圆顶！）& 理科南楼
 * 增强：底层岭南架空柱廊、竖向铝合金遮阳翼、屋顶机房、天文台圆形环形观测平台栏杆与子午天窗细节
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

  box(g, L + 2.2, 0.16, W + 2.2, 0, 0.08, 0, pbr.granitePlaza);

  const southZ = W * 0.5 - 8;
  const northZ = -W * 0.5 + 8;

  // 首层 3.8m 架空柱廊与石材基座（真实广大理南/理北一楼架空通透结构）
  for (let px = -L * 0.44; px <= L * 0.44; px += 6.6) {
    box(g, 0.88, 3.8, 0.88, px, 1.9, southZ + 6.5, pbr.graniteWarm);
    box(g, 0.88, 3.8, 0.88, px, 1.9, southZ - 6.5, pbr.graniteWarm);
    box(g, 0.88, 3.8, 0.88, px, 1.9, northZ + 6.5, pbr.graniteWarm);
    box(g, 0.88, 3.8, 0.88, px, 1.9, northZ - 6.5, pbr.graniteWarm);
  }
  box(g, 18, 3.6, 12, -6, 1.9, southZ, pbr.lobbyWarmGlass);

  // 2-6层双条理工教学实验翼 + 竖向深灰钢铝遮阳构件
  box(g, L, H - 3.8, 16, 0, 3.8 + (H - 3.8) * 0.5, southZ, pbr.facadeScience);
  box(g, L, H - 3.8, 16, 0, 3.8 + (H - 3.8) * 0.5, northZ, pbr.facadeScience);
  for (let fx = -L * 0.42; fx <= L * 0.42; fx += 7.5) {
    box(g, 0.36, H - 4.0, 0.95, fx, 3.8 + (H - 4.0) * 0.5, southZ + 8.35, pbr.structuralSteelDark);
    box(g, 0.36, H - 4.0, 0.95, fx, 3.8 + (H - 4.0) * 0.5, northZ - 8.35, pbr.structuralSteelDark);
  }

  // 两端楼梯电梯塔（深灰钢石与采光竖窗对比，区分于文科区陶土红）
  for (const side of [-1, 1]) {
    const tx = side * (L * 0.5 - 3.5);
    box(g, 7.0, H + 1.2, W + 0.4, tx, (H + 1.2) * 0.5, 0, pbr.graniteWarm);
    box(g, 7.3, 0.36, W + 0.7, tx, H + 1.35, 0, pbr.roofWaterproofConcrete);
    box(g, 2.8, H - 2.5, W + 0.8, tx, H * 0.5 + 0.8, 0, pbr.curtainGlassCoated);
  }

  // 中央跨院玻璃连廊与合班阶梯教室中翼
  box(g, 14, H - 3.6, W - 32, -12, (H - 3.6) * 0.5 + 3.6, 0, pbr.curtainGlassCoated);
  box(g, 13, H, W - 32, 22, H * 0.5, 0, pbr.facadeScience);
  box(g, L - 22, 0.36, 7.2, 4, 0.25, 0, pbr.hedgeFoliage);

  box(g, L + 1.4, 0.58, 17.2, 0, H + 0.29, southZ, pbr.roofWaterproofConcrete);
  box(g, L + 1.4, 0.58, 17.2, 0, H + 0.29, northZ, pbr.roofWaterproofConcrete);

  // 理科北楼标志性屋顶【银白色半球天文台观测圆顶 + 环形观测平台栏杆】
  if (isNorthWithObservatory) {
    const obsX = -L * 0.32;
    const obsZ = southZ;
    box(g, 16.4, 0.55, 15.2, obsX, H + 0.88, obsZ, pbr.graniteWarm);
    box(g, 16.2, 1.05, 0.16, obsX, H + 1.66, obsZ + 7.5, pbr.balconyGlass);
    box(g, 16.2, 1.05, 0.16, obsX, H + 1.66, obsZ - 7.5, pbr.balconyGlass);

    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.8, 4.8, 28),
      pbr.graniteLight
    );
    drum.position.set(obsX, H + 3.4, obsZ);
    drum.castShadow = true;
    g.add(drum);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(5.95, 5.95, 0.42, 28),
      pbr.structuralSteelDark
    );
    ring.position.set(obsX, H + 5.75, obsZ);
    g.add(ring);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(5.72, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
      pbr.titaniumSilverRoof
    );
    dome.position.set(obsX, H + 5.7, obsZ);
    dome.castShadow = true;
    g.add(dome);

    const slit = box(g, 1.45, 4.8, 6.3, obsX, H + 8.2, obsZ + 2.2, pbr.structuralSteelDark);
    slit.rotation.x = -0.55;
    addRooftopMepCluster(g, H + 0.58, 18, northZ, pbr);
  } else {
    for (let sx = -26; sx <= 2; sx += 7) {
      const pv = box(g, 5.2, 0.14, 3.2, sx, H + 0.92, northZ, pbr.curtainGlassCoated);
      pv.rotation.x = 0.26;
    }
    addRooftopMepCluster(g, H + 0.58, 18, southZ, pbr);
  }

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 2.0),
    getArchitecturalPlaqueMaterial(rec.shortName, rec.englishName.toUpperCase(), '#1f364d', '#f8fafc')
  );
  plaque.position.set(L * 0.5 + 0.42, H - 1.8, southZ);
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

  // 2. 文科区真实二层架空岭南文化长廊 & 党建红色文化长廊
  const corridorLinks: Array<[[number, number], [number, number], boolean]> = [
    [[82, 108], [138, 254], true],
    [[188, 285], [232, 285], false],
    [[276, 258], [285, 212], false],
    [[324, 198], [354, 204], false]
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
    box(cg, 4.8, 0.16, len, 0, 0.08, 0, pbr.brickWalkway);
    box(cg, 4.4, 0.42, len, 0, 4.3, 0, roofMat);
    box(cg, 5.2, 0.24, len + 0.6, 0, 4.65, 0, isCrimson ? pbr.structuralSteelDark : pbr.terracottaCladding);
    const steps = Math.max(2, Math.floor(len / 8));
    for (let i = 0; i <= steps; i++) {
      const pz = -len * 0.46 + (i / steps) * len * 0.92;
      box(cg, 0.42, 4.2, 0.42, -1.85, 2.1, pz, colMat);
      box(cg, 0.42, 4.2, 0.42, 1.85, 2.1, pz, colMat);
      if (isCrimson && i < steps && i % 2 === 0) {
        box(cg, 0.14, 1.45, 3.6, -1.85, 1.9, pz + (len * 0.46) / steps, pbr.crimsonCorridor);
        box(cg, 0.18, 1.15, 3.2, -1.85, 1.9, pz + (len * 0.46) / steps, pbr.shopfrontLit);
      }
    }
    root.add(cg);
  }

  // 3. 音乐舞蹈与美术艺术楼（锯齿北向天光画室屋顶 + 水泥防水平屋面）
  const artG = new THREE.Group();
  box(artG, 75.5, 0.16, 46, 0, 0.08, 0, pbr.granitePlaza);
  box(artG, 74.6, 3.8, 44.6, 0, 1.9, 0, pbr.graniteWarm);
  box(artG, 74, 16.7, 44, 0, 12.15, 0, pbr.facadeHumanities);
  box(artG, 74.4, 0.45, 44.4, 0, 20.65, 0, pbr.roofWaterproofConcrete);
  box(artG, 18, 18.5, 45.2, 0, 9.5, 0, pbr.curtainGlassCoated);
  box(artG, 20, 0.45, 5.2, 0, 4.4, 24.5, pbr.titaniumSilverRoof);
  for (let sx = -28; sx <= 28; sx += 14) {
    const skylight = box(artG, 11, 3.2, 18, sx, 21.8, -6, pbr.titaniumSilverRoof);
    skylight.rotation.z = 0.24;
    box(artG, 0.4, 2.8, 17.6, sx + 5.3, 21.7, -6, pbr.curtainGlassCoated);
  }
  for (let fx = -32; fx <= 32; fx += 3.2) {
    if (Math.abs(fx) < 9) continue;
    box(artG, 0.38, 16.5, 0.95, fx, 12.1, 22.4, pbr.terracottaCladding);
  }
  const artPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(10.2, 2.0),
    getArchitecturalPlaqueMaterial('音舞与美术艺术楼', 'MUSIC, DANCE & FINE ARTS', '#7a2828', '#f6f1e6')
  );
  artPlaque.position.set(0, 5.8, 22.75);
  artG.add(artPlaque);
  mount('arts-music', artG);

  // 4. 2024新建三大现代教学/实验巨构：文渊楼、文济楼、创新大楼
  for (const mid of ['wenyuan', 'wenji', 'innovation-bldg'] as const) {
    mount(mid, buildModern2024Complex(mid, BUILDING_MAP.get(mid)!, pbr));
  }

  // 5. 理科南楼 & 理科北楼 + 理工区深灰钢桁架二层玻璃连廊桥（区别于文科区石柱连廊！）
  mount('science-south', buildScienceTeachingBuilding(false, BUILDING_MAP.get('science-south')!, pbr));
  mount('science-north', buildScienceTeachingBuilding(true, BUILDING_MAP.get('science-north')!, pbr));

  const sciBridge = new THREE.Group();
  sciBridge.position.set(-208.5, 0, 88.0);
  sciBridge.rotation.y = 0.046;
  box(sciBridge, 5.2, 3.8, 56, 0, 6.2, 0, pbr.curtainGlassCoated);
  box(sciBridge, 5.8, 0.36, 56.4, 0, 8.28, 0, pbr.structuralSteelDark);
  box(sciBridge, 5.8, 0.32, 56.4, 0, 4.2, 0, pbr.structuralSteelDark);
  for (const bz of [-18, 0, 18]) {
    box(sciBridge, 0.65, 4.2, 0.65, -2.15, 2.1, bz, pbr.structuralSteelDark);
    box(sciBridge, 0.65, 4.2, 0.65, 2.15, 2.1, bz, pbr.structuralSteelDark);
  }
  root.add(sciBridge);

  // 6. 理学实验楼（7层U形实验综合体 + 外墙不锈钢排风竖井管 + 水泥防水屋面离心排风柜群）
  const labG = new THREE.Group();
  box(labG, 90, 0.16, 53, 0, 0.08, 0, pbr.granitePlaza);
  box(labG, 88, 3.8, 17.4, 0, 1.9, -17, pbr.graniteWarm);
  box(labG, 88, 24.4, 17, 0, 16.0, -17, pbr.facadeScience);
  box(labG, 88, 3.8, 17.4, 0, 1.9, 17, pbr.graniteWarm);
  box(labG, 88, 24.4, 17, 0, 16.0, 17, pbr.facadeScience);
  box(labG, 18, 28.2, 18, -35, 14.1, 0, pbr.facadeScience);
  box(labG, 89.2, 0.58, 18.0, 0, 28.48, -17, pbr.roofWaterproofConcrete);
  box(labG, 89.2, 0.58, 18.0, 0, 28.48, 17, pbr.roofWaterproofConcrete);
  box(labG, 18.4, 0.58, 18.4, -35, 28.48, 0, pbr.roofWaterproofConcrete);
  box(labG, 26, 5.2, 18.2, 12, 25.8, -17, pbr.curtainGlassCoated);
  box(labG, 16, 0.45, 5.2, 8, 4.3, 27.5, pbr.titaniumSilverRoof);
  for (let vx = -30; vx <= 30; vx += 12) {
    box(labG, 1.15, 25.5, 0.95, vx, 16.2, 25.8, pbr.titaniumSilverRoof);
    box(labG, 3.4, 2.3, 2.6, vx, 29.8, 19.5, pbr.titaniumSilverRoof);
    box(labG, 2.2, 1.8, 2.0, vx, 29.5, -17, pbr.structuralSteelDark);
  }
  const labSign = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 2.1),
    getArchitecturalPlaqueMaterial('理学实验楼 · 建筑规划馆', 'SCIENCE EXPERIMENT & ARCHITECTURE', '#1f364d', '#f8fafc')
  );
  labSign.position.set(8, 5.8, 25.7);
  labG.add(labSign);
  mount('science-lab', labG);

  // 7. 电子信息楼 & 计算机楼（双子6层实验楼 + 三层跨院玻璃天桥 + 水泥防水屋面与微波通信抛物面天线）
  const eiG = new THREE.Group();
  box(eiG, 94, 0.16, 57, 0, 0.08, 0, pbr.granitePlaza);
  for (const wz of [-17, 17]) {
    box(eiG, 92.4, 3.8, 20.4, 0, 1.9, wz, pbr.graniteWarm);
    box(eiG, 92, 20.4, 20, 0, 14.0, wz, pbr.facadeScience);
    box(eiG, 93.2, 0.58, 21.0, 0, 24.48, wz, pbr.roofWaterproofConcrete);
    box(eiG, 8.2, 25.2, 21.0, -42, 12.6, wz, pbr.structuralSteelDark);
    box(eiG, 8.2, 25.2, 21.0, 42, 12.6, wz, pbr.graniteWarm);
  }
  box(eiG, 18, 9.2, 14.5, 0, 13.8, 0, pbr.curtainGlassCoated);
  box(eiG, 18.6, 0.45, 15.0, 0, 18.6, 0, pbr.titaniumSilverRoof);
  addRooftopMepCluster(eiG, 24.8, -12, 17, pbr);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.38, 11.5, 8), pbr.structuralSteelDark);
  mast.position.set(32, 30.5, -17);
  eiG.add(mast);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.3, 0.8, 14), pbr.titaniumSilverRoof);
  dish.rotation.z = 0.9;
  dish.position.set(32.6, 28.4, -17);
  eiG.add(dish);
  const eiSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.0, 2.1),
    getArchitecturalPlaqueMaterial('电子信息楼 · 计算机楼', 'ELECTRONIC INFO & COMPUTER SCIENCE', '#1f364d', '#f8fafc')
  );
  eiSign.position.set(0, 5.6, 27.4);
  eiG.add(eiSign);
  mount('electronic-info', eiG);

  // 8. 工程南北楼 & 工程抗震研究中心
  const engG = new THREE.Group();
  box(engG, 108, 0.16, 68, 2, 0.08, -4, pbr.granitePlaza);
  box(engG, 82, 3.8, 18.4, -12, 1.9, -22, pbr.graniteWarm);
  box(engG, 82, 20.2, 18, -12, 13.9, -22, pbr.facadeScience);
  box(engG, 83.0, 0.58, 18.8, -12, 24.28, -22, pbr.roofWaterproofConcrete);

  box(engG, 82, 3.8, 18.4, -12, 1.9, 4, pbr.graniteWarm);
  box(engG, 82, 20.2, 18, -12, 13.9, 4, pbr.facadeScience);
  box(engG, 83.0, 0.58, 18.8, -12, 24.28, 4, pbr.roofWaterproofConcrete);

  box(engG, 38, 16.8, 52, 36, 8.4, 4, pbr.rawConcrete);
  box(engG, 39.2, 0.85, 53.2, 36, 17.15, 4, pbr.roofWaterproofConcrete);
  box(engG, 38.8, 3.6, 46, 36, 13.8, 4, pbr.curtainGlassCoated);
  for (let bz = -18; bz <= 26; bz += 8.8) {
    box(engG, 39.2, 16.6, 0.95, 36, 8.3, bz, pbr.graniteWarm);
  }
  box(engG, 12.5, 7.6, 0.65, 36, 3.9, 30.2, pbr.structuralSteelDark);
  box(engG, 14.5, 0.45, 4.2, 36, 8.2, 32.0, pbr.titaniumSilverRoof);
  const seisSign = new THREE.Mesh(
    new THREE.PlaneGeometry(12.2, 2.2),
    getArchitecturalPlaqueMaterial('工程抗震研究中心', 'EARTHQUAKE ENGINEERING RESEARCH CENTER', '#7a2426', '#f8fafc')
  );
  seisSign.position.set(36, 10.2, 30.35);
  engG.add(seisSign);
  addRooftopMepCluster(engG, 24.6, -18, 4, pbr);
  mount('engineering-complex', engG);
}
