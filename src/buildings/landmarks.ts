import * as THREE from 'three';
import { BUILDING_MAP, BuildingRecord } from '../data/buildingRegistry';
import { PbrMaterialLibrary, getArchitecturalPlaqueMaterial } from '../materials/pbrLibrary';
import { CollisionWorld } from '../navigation/collisionWorld';
import { loadCachedGlbAsset, tagBuildingPickable } from './glbLoader';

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

function createLodProxy(rec: BuildingRecord, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  box(
    g,
    rec.dimensions.length * 0.92,
    rec.dimensions.height * 0.88,
    rec.dimensions.width * 0.9,
    0,
    rec.dimensions.height * 0.44,
    0,
    mat
  );
  return g;
}

/**
 * 构建行政东楼 / 行政西楼（真实前座 + 中部1-5F玻璃采光连廊 + 后座院落结构，6F前座与中部无连廊真实细节）
 */
function buildAdminComplex(
  rec: BuildingRecord,
  pbr: PbrMaterialLibrary,
  isWest: boolean
): THREE.Group {
  const g = new THREE.Group();

  // 花岗岩台基
  box(g, 82, 0.45, 62, 0, 0.22, 0, pbr.granitePlaza);

  // 前座（朝向中轴礼仪广场一侧，6层，高24.2m）
  const frontX = isWest ? 18 : -18;
  const rearX = isWest ? -18 : 18;
  box(g, 22, 24.0, 54, frontX, 12.4, 0, pbr.facadeAdmin);
  box(g, 23.2, 0.75, 55.2, frontX, 24.7, 0, pbr.graniteLight);

  // 后座（6层，高24.0m，设教材服务点/教务综合办）
  box(g, 22, 23.6, 54, rearX, 12.2, 0, pbr.facadeAdmin);
  box(g, 23.2, 0.75, 55.2, rearX, 24.3, 0, pbr.graniteLight);
  // 屋顶生态绿化（官方披露行政东楼等14栋屋顶绿化）
  box(g, 17, 0.25, 46, frontX, 25.15, 0, pbr.roofGardenLawn);
  box(g, 17, 0.25, 46, rearX, 24.75, 0, pbr.roofGardenLawn);

  // 中部采光玻璃中庭连廊（仅贯通1-5层高19.8m，6层断开符合官方迎新指南真实结构！）
  box(g, 16, 19.6, 20, 0, 10.2, -2, pbr.curtainGlassCoated);
  box(g, 16.4, 0.45, 20.6, 0, 20.2, -2, pbr.titaniumSilverRoof);

  // 朝向中轴广场的二层通高柱廊门厅
  const porchX = isWest ? 31 : -31;
  box(g, 5.5, 0.55, 22, porchX, 8.6, 0, pbr.graniteLight);
  for (const pz of [-9, -3, 3, 9]) {
    box(g, 0.95, 8.4, 0.95, porchX + (isWest ? 2.1 : -2.1), 4.4, pz, pbr.graniteWarm);
  }

  // 行政西楼一楼北翼附设【竹苑教工饭堂】招牌与暖光餐饮窗
  if (isWest) {
    box(g, 22.4, 3.8, 22, rearX, 2.3, -15, pbr.lobbyWarmGlass);
    const zhuSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 1.8),
      getArchitecturalPlaqueMaterial('竹苑餐厅', 'ZHUYUAN FACULTY & EVENING DINING')
    );
    zhuSign.position.set(rearX - 11.3, 4.4, -15);
    zhuSign.rotation.y = -Math.PI / 2;
    g.add(zhuSign);
  }

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 2.1),
    getArchitecturalPlaqueMaterial(rec.shortName, rec.englishName.toUpperCase())
  );
  plaque.position.set(porchX + (isWest ? 2.82 : -2.82), 10.2, 0);
  plaque.rotation.y = isWest ? Math.PI / 2 : -Math.PI / 2;
  g.add(plaque);

  return g;
}

/**
 * 1:1 国际标准 400米北区田径场 (178m × 96m) + 5000座张拉膜西看台 + 体训楼 + 50米标准北区游泳池
 */
function buildNorthStadiumComplex(pbr: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  // 400米标准跑道外环 (直道84.39m + 两端半圆半径36.5m+8道宽9.76m => 总长178m × 总宽94m)
  const trackShape = new THREE.Shape();
  const r = 46.5;
  const halfStraight = 42.2;
  trackShape.absarc(0, -halfStraight, r, Math.PI, 0, true);
  trackShape.absarc(0, halfStraight, r, 0, Math.PI, true);
  trackShape.closePath();

  const trackGeo = new THREE.ShapeGeometry(trackShape, 48);
  trackGeo.rotateX(-Math.PI / 2);
  const trackMesh = new THREE.Mesh(trackGeo, pbr.trackSyntheticRed);
  trackMesh.position.y = 0.14;
  trackMesh.receiveShadow = true;
  g.add(trackMesh);

  // 标准 105m × 68m 绿茵足球场
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(68, 105), pbr.footballTurf);
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.19;
  pitch.receiveShadow = true;
  g.add(pitch);

  // 西侧 5000座阶梯主看台 (长112m) + 下方体训楼2层办公空间 + 钢索张拉膜悬挑罩棚
  for (let s = 0; s < 7; s++) {
    box(
      g,
      2.6,
      1.35 * (s + 1),
      112,
      -51 - s * 2.4,
      0.68 * (s + 1),
      0,
      s % 2 === 0 ? pbr.graniteLight : pbr.graniteWarm
    );
  }
  // 看台背侧体训楼立面（体育学院综合办所在地）
  box(g, 8.5, 9.2, 110, -64, 4.6, 0, pbr.facadeScience);
  // 张拉膜悬挑挑棚
  const canopy = box(g, 22, 0.45, 118, -56, 15.2, 0, pbr.titaniumSilverRoof);
  canopy.rotation.z = -0.15;
  for (let mz = -52; mz <= 52; mz += 13) {
    box(g, 0.75, 16.5, 0.75, -67.5, 8.25, mz, pbr.structuralSteelDark);
    const tieRod = box(g, 14, 0.18, 0.18, -61, 16.4, mz, pbr.structuralSteelDark);
    tieRod.rotation.z = -0.22;
  }

  // 四角 24米高杆体育场照明灯塔
  for (const [lx, lz] of [
    [-48, -78],
    [48, -78],
    [-48, 78],
    [48, 78]
  ]) {
    box(g, 0.8, 24, 0.8, lx, 12, lz, pbr.structuralSteelDark);
    box(g, 4.2, 2.0, 0.7, lx, 24.4, lz, pbr.streetLampEmissive);
  }

  // 东侧紧邻：北区 50m × 25m 标准室外游泳池 + 更衣淋浴楼
  const poolX = 72;
  box(g, 38, 0.32, 66, poolX, 0.16, 12, pbr.granitePlaza);
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(25, 50), pbr.swimmingPoolWater);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(poolX, 0.35, 16);
  g.add(poolWater);
  box(g, 28, 4.6, 10, poolX, 2.4, -18, pbr.graniteLight);

  return g;
}

function buildOutdoorCourts(pbr: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  box(g, 114, 0.18, 70, 0, 0.09, 0, pbr.sidewalkTile);

  // 8片 28m × 15m 真实比例标准篮球场（2排 × 4列）
  for (let row = -1; row <= 1; row += 2) {
    for (let col = 0; col < 4; col++) {
      const cx = -39 + col * 26;
      const cz = row * 17;
      const court = new THREE.Mesh(new THREE.PlaneGeometry(20, 30), pbr.basketballCourt);
      court.rotation.x = -Math.PI / 2;
      court.position.set(cx, 0.21, cz);
      court.receiveShadow = true;
      g.add(court);

      // 两端标准篮球架与篮板
      for (const endZ of [-13.8, 13.8]) {
        box(g, 0.22, 3.25, 0.22, cx, 1.65, cz + endZ, pbr.structuralSteelDark);
        box(g, 1.8, 1.05, 0.08, cx, 3.35, cz + endZ * 0.93, pbr.balconyGlass);
      }
    }
  }

  // 球场照明灯柱
  for (let lx = -52; lx <= 52; lx += 26) {
    for (const lz of [-33, 0, 33]) {
      box(g, 0.28, 9.5, 0.28, lx, 4.75, lz, pbr.structuralSteelDark);
      box(g, 1.3, 0.35, 0.5, lx, 9.6, lz, pbr.streetLampEmissive);
    }
  }
  return g;
}

function buildSecondaryGate(title: string, pbr: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  box(g, 32, 0.24, 14, 0, 0.12, 0, pbr.granitePlaza);
  box(g, 11, 3.4, 1.6, -9.5, 1.8, 0, pbr.graniteWarm);
  box(g, 4.6, 3.4, 3.8, 9.5, 1.8, 0, pbr.curtainGlassCoated);
  box(g, 16, 0.45, 5.2, 8.5, 3.75, 0, pbr.graniteLight);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 1.6),
    getArchitecturalPlaqueMaterial(title, 'GUANGZHOU UNIVERSITY')
  );
  sign.position.set(-9.5, 2.0, 0.85);
  g.add(sign);
  return g;
}

export function buildLandmarksAndSports(
  root: THREE.Group,
  pbr: PbrMaterialLibrary,
  collisions: CollisionWorld,
  pickables: THREE.Object3D[],
  lods: THREE.LOD[]
) {
  const place = (
    id: string,
    highDetail: THREE.Object3D,
    colliderW?: number,
    colliderD?: number,
    walkableDeck = false
  ) => {
    const rec = BUILDING_MAP.get(id);
    if (!rec) return;

    const lod = new THREE.LOD();
    lod.position.set(rec.meterPos.x, 0, rec.meterPos.z);
    lod.rotation.y = rec.rotationY;
    lod.addLevel(highDetail, 0);
    lod.addLevel(createLodProxy(rec, pbr.graniteWarm), 1150);

    tagBuildingPickable(lod, id, pickables);
    root.add(lod);
    lods.push(lod);

    if (colliderW && colliderD) {
      collisions.addBoxCollider(
        rec.meterPos.x,
        rec.meterPos.z,
        colliderW,
        colliderD,
        rec.rotationY,
        walkableDeck ? 6.7 : rec.dimensions.height,
        walkableDeck,
        walkableDeck ? 0 : 0
      );
    }
  };

  // 1. 异步加载 6 个独立标准 .glb 地标模型，并附加牌匾与碰撞体
  const glbConfigs: Array<{
    id: string;
    plaquePos?: [number, number, number];
    colW: number;
    colD: number;
    walkDeck?: boolean;
  }> = [
    { id: 'library-main', plaquePos: [0, 21.8, 31.0], colW: 110, colD: 70 },
    { id: 'motto-tower', plaquePos: [0, 3.1, 4.38], colW: 9.5, colD: 9.5 },
    { id: 'gymnasium', plaquePos: [0, 11.5, 28.0], colW: 82, colD: 60 },
    { id: 'performing-arts', plaquePos: [0, 11.8, 28.8], colW: 66, colD: 54 },
    { id: 'boya-bridge', colW: 6.4, colD: 46, walkDeck: true },
    { id: 'main-gate', plaquePos: [0, 2.4, 5.72], colW: 20, colD: 3.5 }
  ];

  for (const cfg of glbConfigs) {
    const rec = BUILDING_MAP.get(cfg.id);
    if (!rec || !rec.glbAsset) continue;

    const holder = new THREE.Group();
    if (cfg.plaquePos) {
      const pw = cfg.id === 'motto-tower' ? 6.8 : 13.5;
      const ph = cfg.id === 'motto-tower' ? 1.6 : 2.6;
      const title =
        cfg.id === 'motto-tower'
          ? '博学笃行  与时俱进'
          : cfg.id === 'main-gate'
            ? '广 州 大 学'
            : rec.name.replace(/（.*）/, '');
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(pw, ph),
        getArchitecturalPlaqueMaterial(title, rec.englishName.toUpperCase())
      );
      plaque.position.set(...cfg.plaquePos);
      holder.add(plaque);
    }

    place(cfg.id, holder, cfg.colW, cfg.colD, Boolean(cfg.walkDeck));

    loadCachedGlbAsset(rec.glbAsset, pbr)
      .then((glbGroup) => {
        holder.add(glbGroup);
        tagBuildingPickable(glbGroup, cfg.id, pickables);
      })
      .catch((err) => {
        console.warn(`[GZHU Twin] GLB load fallback for ${cfg.id}:`, err);
      });
  }

  // 2. 图书馆副楼 + 二层跨街玻璃连廊与主馆连接
  const annexRec = BUILDING_MAP.get('library-annex')!;
  const annexGroup = new THREE.Group();
  box(annexGroup, 44, 21.2, 30, 0, 10.6, 0, pbr.facadeAdmin);
  box(annexGroup, 45.2, 0.7, 31.2, 0, 21.5, 0, pbr.graniteLight);
  // 5楼报告厅高侧采光幕墙
  box(annexGroup, 34, 4.4, 30.6, 0, 18.2, 0, pbr.curtainGlassCoated);
  // 连接主馆东南翼的二层架空玻璃连廊
  box(annexGroup, 26, 4.2, 5.2, -26, 7.6, -12, pbr.curtainGlassCoated);
  place('library-annex', annexGroup, 44, 30);

  // 3. 行政西楼 & 行政东楼
  place('admin-west', buildAdminComplex(BUILDING_MAP.get('admin-west')!, pbr, true), 76, 54);
  place('admin-east', buildAdminComplex(BUILDING_MAP.get('admin-east')!, pbr, false), 76, 54);

  // 4. 北区 1:1 400米标准田径场 & 连片室外球场
  place('north-stadium', buildNorthStadiumComplex(pbr), 24, 112);
  place('sports-courts', buildOutdoorCourts(pbr));

  // 5. 西门 & 南1门 & 东侧第二座中环过街天桥（连接文俊东楼与竹苑学2门）
  place('west-gate', buildSecondaryGate('广州大学 · 西门', pbr));
  place('south1-gate', buildSecondaryGate('广州大学 · 南1门', pbr));

  const eastBridge = new THREE.Group();
  eastBridge.position.set(378, 0, 46);
  eastBridge.rotation.y = -0.14;
  box(eastBridge, 5.4, 0.85, 44, 0, 6.0, 0, pbr.titaniumSilverRoof);
  box(eastBridge, 0.14, 1.2, 44, -2.5, 7.0, 0, pbr.balconyGlass);
  box(eastBridge, 0.14, 1.2, 44, 2.5, 7.0, 0, pbr.balconyGlass);
  for (const pz of [-18, 18]) {
    box(eastBridge, 0.95, 5.8, 0.95, -1.9, 2.9, pz, pbr.structuralSteelDark);
    box(eastBridge, 0.95, 5.8, 0.95, 1.9, 2.9, pz, pbr.structuralSteelDark);
  }
  root.add(eastBridge);
}
