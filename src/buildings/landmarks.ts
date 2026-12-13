import * as THREE from 'three';
import { BUILDING_MAP, BuildingRecord } from '../data/buildingRegistry';
import {
  PbrMaterialLibrary,
  getArchitecturalPlaqueMaterial,
  getShopSignMaterial
} from '../materials/pbrLibrary';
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
 * 增强细节：岭南陶土红竖向电梯楼梯核分色、屋顶挑檐钢混构架、采光天棚钢梁肋、台阶落客雨棚、空调冷水机组、竹苑教工餐厅暖光雨棚店招
 */
function buildAdminComplex(
  rec: BuildingRecord,
  pbr: PbrMaterialLibrary,
  isWest: boolean
): THREE.Group {
  const g = new THREE.Group();

  // 双色花岗岩礼仪台基与台阶散水
  box(g, 84, 0.46, 64, 0, 0.23, 0, pbr.plazaInlayGranite);
  box(g, 79, 0.22, 59, 0, 0.56, 0, pbr.graniteWarm);

  const frontX = isWest ? 18 : -18;
  const rearX = isWest ? -18 : 18;

  // 1. 前座（朝向中轴礼仪广场一侧，6层，高24.2m）+ 首层花岗岩稳重基座带 + 陶土红两端楼梯核跳色
  box(g, 22.6, 4.2, 54.6, frontX, 2.5, 0, pbr.graniteWarm);
  box(g, 22.0, 20.0, 54.0, frontX, 14.5, 0, pbr.facadeAdmin);
  box(g, 23.4, 0.78, 55.4, frontX, 24.8, 0, pbr.graniteLight);
  box(g, 23.8, 0.28, 55.8, frontX, 25.25, 0, pbr.structuralSteelDark);

  // 前座南北端头岭南陶土红竖向体块 + 水平遮阳挑板肋
  for (const endZ of [-24.2, 24.2]) {
    box(g, 22.8, 24.4, 6.2, frontX, 12.6, endZ, pbr.terracottaCladding);
    box(g, 4.2, 21.0, 6.6, frontX, 12.8, endZ, pbr.curtainGlassCoated);
  }
  for (let fy = 8.4; fy <= 21.0; fy += 3.9) {
    box(
      g,
      0.85,
      0.24,
      41.0,
      frontX + (isWest ? 11.35 : -11.35),
      fy,
      0,
      pbr.graniteLight
    );
  }

  // 2. 后座（6层，高23.8m，设教材服务点/教务综合办）+ 竖向石材肋与陶土红电梯核
  box(g, 22.6, 4.0, 54.6, rearX, 2.4, 0, pbr.graniteWarm);
  box(g, 22.0, 19.8, 54.0, rearX, 14.3, 0, pbr.facadeAdmin);
  box(g, 23.4, 0.75, 55.4, rearX, 24.4, 0, pbr.graniteLight);
  for (const endZ of [-24.2, 24.2]) {
    box(g, 22.7, 24.0, 5.8, rearX, 12.4, endZ, pbr.terracottaCladding);
  }

  // 3. 屋顶生态绿化花园（官方披露行政东楼等14栋屋顶绿化）+ 标志性现代屋顶挑檐镂空构架 + 电梯机房与空调冷却机组
  box(g, 16.5, 0.28, 42, frontX, 25.3, 0, pbr.roofGardenLawn);
  box(g, 16.5, 0.28, 42, rearX, 24.9, 0, pbr.roofGardenLawn);
  // 朝向中轴广场的屋顶标志性镂空门式挑架
  const frameX = frontX + (isWest ? 8.2 : -8.2);
  box(g, 2.2, 0.55, 24.0, frameX, 27.6, 0, pbr.graniteLight);
  for (const fz of [-10.5, -3.5, 3.5, 10.5]) {
    box(g, 0.85, 2.4, 0.85, frameX, 26.3, fz, pbr.graniteWarm);
  }
  // 屋顶电梯机房与百叶空调机组
  box(g, 6.4, 2.8, 7.2, rearX, 26.1, -14, pbr.graniteLight);
  box(g, 5.6, 1.8, 8.5, rearX, 25.6, 15, pbr.structuralSteelDark);
  for (const cz of [12.5, 17.5]) {
    const fan = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.3, 1.95, 14),
      pbr.titaniumSilverRoof
    );
    fan.position.set(rearX, 25.7, cz);
    g.add(fan);
  }

  // 4. 中部采光玻璃中庭连廊（仅贯通1-5层高19.8m，6层断开符合官方迎新指南真实结构！）+ 玻璃光棚钢结构横梁肋
  box(g, 16.0, 19.6, 20.5, 0, 10.2, -2, pbr.curtainGlassCoated);
  box(g, 16.6, 0.45, 21.2, 0, 20.2, -2, pbr.titaniumSilverRoof);
  for (let gz = -11; gz <= 7; gz += 3.6) {
    box(g, 16.4, 0.28, 0.32, 0, 20.5, gz, pbr.structuralSteelDark);
  }
  // 南侧院落二层连桥
  box(g, 14.5, 3.6, 4.6, 0, 7.2, 18, pbr.curtainGlassCoated);
  box(g, 14.8, 0.38, 5.0, 0, 9.2, 18, pbr.graniteLight);

  // 5. 朝向中轴广场的二层通高礼仪柱廊门厅 + 入口五级花岗岩台阶 + 金属玻璃雨棚
  const dir = isWest ? 1 : -1;
  const porchX = isWest ? 31.2 : -31.2;
  box(g, 6.2, 0.62, 23.0, porchX, 8.8, 0, pbr.graniteLight);
  box(g, 4.2, 0.28, 16.0, porchX + dir * 2.8, 4.4, 0, pbr.titaniumSilverRoof);
  box(g, 1.2, 7.8, 17.5, frontX + dir * 10.9, 4.3, 0, pbr.lobbyWarmGlass);
  for (const pz of [-9.5, -3.2, 3.2, 9.5]) {
    box(g, 1.05, 8.5, 1.05, porchX + dir * 2.1, 4.5, pz, pbr.graniteWarm);
    box(g, 1.35, 0.75, 1.35, porchX + dir * 2.1, 0.85, pz, pbr.terracottaCladding);
  }
  for (let st = 0; st < 4; st++) {
    box(
      g,
      1.2,
      0.16 * (4 - st),
      18.0,
      porchX + dir * (3.2 + st * 0.9),
      0.08 * (4 - st) + 0.45,
      0,
      pbr.graniteLight
    );
  }

  // 6. 行政西楼一楼北翼附设【竹苑教工饭堂（晚间向学生开放）】真实门头雨棚、暖光就餐窗与发光招牌
  if (isWest) {
    box(g, 22.6, 3.9, 23.0, rearX, 2.4, -14.5, pbr.shopfrontLit);
    box(g, 3.6, 0.32, 15.0, rearX - 12.6, 4.1, -14.5, pbr.structuralSteelDark);
    const zhuSign = new THREE.Mesh(
      new THREE.PlaneGeometry(9.6, 1.9),
      getShopSignMaterial('竹苑餐厅', '教工食堂 · 晚间学生风味餐饮', '#325a4d', '#ffffff', '#e9c46a')
    );
    zhuSign.position.set(rearX - 11.45, 4.75, -14.5);
    zhuSign.rotation.y = -Math.PI / 2;
    g.add(zhuSign);
  }

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(10.2, 2.2),
    getArchitecturalPlaqueMaterial(rec.shortName, rec.englishName.toUpperCase(), '#7a2828', '#f6f1e7')
  );
  plaque.position.set(porchX + dir * 3.16, 10.2, 0);
  plaque.rotation.y = isWest ? Math.PI / 2 : -Math.PI / 2;
  g.add(plaque);

  return g;
}

/**
 * 北区田径场示意 + 西看台 + 体训楼 + 50米标准北区游泳池
 */
function buildNorthStadiumComplex(pbr: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  const trackShape = new THREE.Shape();
  const r = 46.5;
  const halfStraight = 42.2;
  trackShape.absarc(0, -halfStraight, r, Math.PI, 2*Math.PI, false);
  trackShape.absarc(0, halfStraight, r, 0, Math.PI, false);
  trackShape.closePath();

  const trackGeo = new THREE.ShapeGeometry(trackShape, 48);
  trackGeo.rotateX(-Math.PI / 2);
  const trackMesh = new THREE.Mesh(trackGeo, pbr.trackSyntheticRed);
  trackMesh.position.y = 0.14;
  trackMesh.receiveShadow = true;
  g.add(trackMesh);

  // 标准 400 米 8 跑道白色分道线与起跑线
  const laneLineMat = new THREE.MeshBasicMaterial({
    color: 0xf4f6f8,
    transparent: true,
    opacity: 0.86,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  for (let ln = 0; ln <= 8; ln++) {
    const lr = 36.6 + ln * 1.22;
    const pts3d: THREE.Vector3[] = [];
    for (let s = 0; s <= 24; s++) {
      const a = Math.PI + (s / 24) * Math.PI;
      pts3d.push(new THREE.Vector3(Math.cos(a) * lr, 0.165, -halfStraight + Math.sin(a) * lr));
    }
    for (let s = 0; s <= 24; s++) {
      const a = (s / 24) * Math.PI;
      pts3d.push(new THREE.Vector3(Math.cos(a) * lr, 0.165, halfStraight + Math.sin(a) * lr));
    }
    pts3d.push(pts3d[0].clone());
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts3d);
    g.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf1f5f9 })));
  }
  const finishBar = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 0.32), laneLineMat);
  finishBar.rotation.x = -Math.PI / 2;
  finishBar.position.set(41.5, 0.166, 38.0);
  g.add(finishBar);

  for (let wz = -72; wz <= 72; wz += 12) {
    box(g, 0.18, 2.8, 0.18, 49.5, 1.4, wz, pbr.structuralSteelDark);
  }
  box(g, 0.08, 2.4, 144, 49.5, 1.35, 0, pbr.balconyGlass);

  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(68, 105), pbr.footballTurf);
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.19;
  pitch.receiveShadow = true;
  g.add(pitch);

  const centerCircle = new THREE.Mesh(new THREE.RingGeometry(9.0, 9.22, 36), laneLineMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.y = 0.205;
  g.add(centerCircle);
  const midLine = new THREE.Mesh(new THREE.PlaneGeometry(64, 0.22), laneLineMat);
  midLine.rotation.x = -Math.PI / 2;
  midLine.position.y = 0.205;
  g.add(midLine);
  for (const sz of [-1, 1]) {
    const endLine = new THREE.Mesh(new THREE.PlaneGeometry(64, 0.22), laneLineMat);
    endLine.rotation.x = -Math.PI / 2;
    endLine.position.set(0, 0.205, sz * 50.5);
    g.add(endLine);
    const penBox = new THREE.Mesh(new THREE.PlaneGeometry(40.3, 0.2), laneLineMat);
    penBox.rotation.x = -Math.PI / 2;
    penBox.position.set(0, 0.205, sz * 34.0);
    g.add(penBox);
  }
  for (const sx of [-1, 1]) {
    const sideLine = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 101), laneLineMat);
    sideLine.rotation.x = -Math.PI / 2;
    sideLine.position.set(sx * 32.0, 0.205, 0);
    g.add(sideLine);
  }

  // 南北标准足球球门架
  const goalMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  for (const gz of [-51.5, 51.5]) {
    box(g, 7.32, 0.14, 0.14, 0, 2.62, gz, goalMat);
    box(g, 0.14, 2.44, 0.14, -3.66, 1.4, gz, goalMat);
    box(g, 0.14, 2.44, 0.14, 3.66, 1.4, gz, goalMat);
  }

  for (let s = 0; s < 7; s++) {
    box(
      g,
      2.6,
      1.35 * (s + 1),
      112,
      -51 - s * 2.4,
      0.68 * (s + 1),
      0,
      s % 2 === 0 ? pbr.graniteLight : pbr.terracottaCladding
    );
  }
  // 主席台红旗背景墙与体训楼立面
  box(g, 2.2, 4.2, 22, -62.5, 11.4, 0, pbr.crimsonCorridor);
  box(g, 8.8, 9.2, 110, -64, 4.6, 0, pbr.facadeScience);
  const canopy = box(g, 22, 0.45, 118, -56, 15.2, 0, pbr.titaniumSilverRoof);
  canopy.rotation.z = -0.15;
  for (let mz = -52; mz <= 52; mz += 13) {
    box(g, 0.75, 16.5, 0.75, -67.5, 8.25, mz, pbr.structuralSteelDark);
    const tieRod = box(g, 14, 0.18, 0.18, -61, 16.4, mz, pbr.structuralSteelDark);
    tieRod.rotation.z = -0.22;
  }

  for (const [lx, lz] of [
    [-48, -78],
    [48, -78],
    [-48, 78],
    [48, 78]
  ]) {
    box(g, 0.8, 24, 0.8, lx, 12, lz, pbr.structuralSteelDark);
    box(g, 4.2, 2.0, 0.7, lx, 24.4, lz, pbr.streetLampEmissive);
  }

  // North pools. Two basins appear beside the gallery in the 2019 aerial
  // and Wayback. Sizes and lane markings remain illustrative.
  box(g,48,.32,61,-88,.16,217,pbr.granitePlaza);
  const lane = new THREE.MeshStandardMaterial({color:0x316880,roughness:.42});
  for(const [x,z,w,d,n] of [[-81,217,25,50,8],[-102,207,12,24,4]]){
    const water=new THREE.Mesh(new THREE.PlaneGeometry(w,d),pbr.swimmingPoolWater);
    water.rotation.x=-Math.PI/2;
    water.position.set(x,.35,z);
    g.add(water);
    for(const side of [-1,1]){
      box(g,w+.7,.15,.32,x,.37,z+side*(d+.32)/2,pbr.graniteLight);
      box(g,.32,.15,d,x+side*(w+.32)/2,.37,z,pbr.graniteLight);
    }
    for(let i=0;i<n;i++){
      const u=x+w*((i+.5)/n-.5);
      box(g,.11,.012,d-2,u,.36,z,lane);
      for(const side of [-1,1])box(g,.76,.012,.13,u,.36,z+side*(d/2-1),lane);
    }
  }
  // The long service wing is on the gym side, clear of the curved walkway.
  box(g,7,4.4,56,-60,2.2,217,pbr.facadeScience);
  box(g,8,.32,57,-60,4.54,217,pbr.graniteLight);
  return g;
}

function buildOutdoorCourts(pbr: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  box(g, 114, 0.18, 70, 0, 0.09, 0, pbr.sidewalkTile);

  for (let row = -1; row <= 1; row += 2) {
    for (let col = 0; col < 4; col++) {
      const cx = -39 + col * 26;
      const cz = row * 17;
      const court = new THREE.Mesh(new THREE.PlaneGeometry(20, 30), pbr.basketballCourt);
      court.rotation.x = -Math.PI / 2;
      court.position.set(cx, 0.21, cz);
      court.receiveShadow = true;
      g.add(court);

      for (const endZ of [-13.8, 13.8]) {
        box(g, 0.22, 3.25, 0.22, cx, 1.65, cz + endZ, pbr.structuralSteelDark);
        box(g, 1.8, 1.05, 0.08, cx, 3.35, cz + endZ * 0.93, pbr.balconyGlass);
      }
    }
  }

  // 球场四周墨绿包塑防风铁丝高围网立柱（极具真实国内高校球场氛围）
  const fencePostMat = new THREE.MeshStandardMaterial({ color: 0x254b37, roughness: 0.55 });
  for (let fx = -55; fx <= 55; fx += 11) {
    box(g, 0.14, 3.8, 0.14, fx, 2.0, -34.2, fencePostMat);
    box(g, 0.14, 3.8, 0.14, fx, 2.0, 34.2, fencePostMat);
  }
  box(g, 110, 0.1, 0.1, 0, 3.85, -34.2, fencePostMat);
  box(g, 110, 0.1, 0.1, 0, 3.85, 34.2, fencePostMat);

  for (let lx = -52; lx <= 52; lx += 26) {
    for (const lz of [-33, 0, 33]) {
      box(g, 0.28, 9.5, 0.28, lx, 4.75, lz, pbr.structuralSteelDark);
      box(g, 1.3, 0.35, 0.5, lx, 9.6, lz, pbr.streetLampEmissive);
    }
  }
  return g;
}

/**
 * 西门 / 南1门（东门）：现代花岗岩校名景墙 + 落地玻璃安保门岗亭 + 车辆智能道闸杆与行人刷卡闸机雨棚
 */
function buildSecondaryGate(
  title: string,
  pbr: PbrMaterialLibrary,
  subtitle = 'GUANGZHOU UNIVERSITY'
): THREE.Group {
  const g = new THREE.Group();
  const boomRedMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.4 });

  box(g, 34, 0.24, 15, 0, 0.12, 0, pbr.granitePlaza);
  // 花岗岩校名景墙 + 陶土红压底台基
  box(g, 12.4, 0.55, 2.0, -9.8, 0.4, 0, pbr.terracottaCladding);
  box(g, 11.8, 3.4, 1.7, -9.8, 2.2, 0, pbr.graniteWarm);
  box(g, 12.6, 0.42, 2.2, -9.8, 4.1, 0, pbr.graniteLight);

  // 安保门卫玻璃岗亭 + 大悬挑现代钢铝顶棚
  box(g, 4.8, 3.5, 4.2, 9.5, 1.9, 0, pbr.curtainGlassCoated);
  box(g, 5.2, 0.9, 4.5, 9.5, 0.65, 0, pbr.graniteWarm);
  box(g, 18.5, 0.48, 5.8, 6.2, 3.9, 0, pbr.titaniumSilverRoof);
  box(g, 18.8, 0.18, 6.0, 6.2, 4.18, 0, pbr.structuralSteelDark);
  box(g, 0.65, 3.8, 0.65, 14.5, 1.95, 0, pbr.graniteWarm);

  // 进出双车道智能车牌识别柱与红白道闸横杆
  for (const bx of [-1.8, 5.6]) {
    box(g, 0.38, 1.18, 0.38, bx, 0.72, 1.4, pbr.structuralSteelDark);
    box(g, 3.2, 0.1, 0.08, bx + (bx < 0 ? 1.7 : -1.7), 1.02, 1.4, boomRedMat);
  }

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 1.75),
    getArchitecturalPlaqueMaterial(title, subtitle, '#7a2426', '#f6f1e6')
  );
  sign.position.set(-9.8, 2.3, 0.9);
  g.add(sign);
  const backSign = sign.clone();
  backSign.position.z = -0.9;
  backSign.rotation.y = Math.PI;
  g.add(backSign);
  return g;
}

/**
 * 图书馆南广场中轴标志性黄锈石自然巨石校名石（镌刻红色“广州大学”书法题字，维基共享 Namestone 20251018 实景核验）
 */
function verticalLetters(text:string, width:number, height:number) {
  const canvas = document.createElement('canvas');
  canvas.width=128;canvas.height=128*text.length;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#302e29';
  ctx.font='bold 104px STKaiti, KaiTi, serif';ctx.textAlign='center';
  [...text].forEach((ch,i)=>ctx.fillText(ch,64,i*128+104));
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),
    new THREE.MeshBasicMaterial({map,alphaTest:.35,side:THREE.DoubleSide}));
  return mesh;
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

    if (walkableDeck) {
      for (const side of [-1,1])
        box(highDetail,4,.24,2.35,3.8*side,6.31,8.75*side,pbr.graniteLight);
    }
    if (colliderW && colliderD) {
      collisions.addBoxCollider(
        rec.meterPos.x,
        rec.meterPos.z,
        colliderW,
        colliderD,
        rec.rotationY,
        walkableDeck ? 6.45 : rec.dimensions.height,
        walkableDeck,
        walkableDeck ? 5.8 : 0
      );
    }
  };

  // 1. 异步加载 6 个独立标准 .glb 地标模型，并附加高辨识度校名/楼名牌匾
  const glbConfigs: Array<{
    id: string;
    plaquePos?: [number, number, number];
    plaqueBg?: string;
    colW: number;
    colD: number;
    walkDeck?: boolean;
  }> = [
    { id: 'library-main', colW: 0, colD: 0 },
    { id: 'motto-tower', colW: 9.5, colD: 9.5 },
    { id: 'gymnasium', plaquePos: [0, 11.5, 31.8], plaqueBg: '#223242', colW: 82, colD: 60 },
    { id: 'performing-arts', plaquePos: [0, 12.2, 28.9], plaqueBg: '#263340', colW: 66, colD: 54 },
    { id: 'zhonghuan-overpass', plaquePos: [0, 6.2, 23.1], plaqueBg: '#1e3a5f', colW: 6.4, colD: 46, walkDeck: true },
    { id: 'main-gate', colW: 0, colD: 0 }
  ];

  for (const cfg of glbConfigs) {
    const rec = BUILDING_MAP.get(cfg.id);
    if (!rec || !rec.glbAsset) continue;

    const holder = new THREE.Group();
    if (cfg.plaquePos) {
      const pw = cfg.id === 'motto-tower' ? 6.8 : cfg.id === 'zhonghuan-overpass' ? 5.8 : 14.2;
      const ph = cfg.id === 'motto-tower' ? 1.65 : cfg.id === 'zhonghuan-overpass' ? 1.25 : 2.7;
      const title =
        cfg.id === 'motto-tower'
          ? '博学笃行  与时俱进'
          : cfg.id === 'main-gate'
            ? '广 州 大 学'
            : cfg.id === 'zhonghuan-overpass'
              ? '中环西路天桥'
              : rec.name.replace(/（.*）/, '');
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(pw, ph),
        getArchitecturalPlaqueMaterial(
          title,
          rec.englishName.toUpperCase(),
          cfg.plaqueBg ?? '#262d36',
          '#f6f1e6'
        )
      );
      plaque.position.set(...cfg.plaquePos);
      holder.add(plaque);
    }

    if (cfg.id==='main-gate') {
      // Name wall, isolated red characters and low planted bed.
      for(const [i,char] of [...'广州大学'].entries()){
        const m=verticalLetters(char,2.52,2.52);
        (m.material as THREE.MeshBasicMaterial).color.setRGB(4,.62,.78);
        m.position.set(-3+i*3.55,2.41,5.59);holder.add(m);
      }
      for(let i=0;i<3;i++){
        const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(1,0),pbr.graniteLight);
        rock.scale.set(3.5,1.27,1.75);rock.position.set(-9+i*.52,1.4+i*1.32,5.4);
        holder.add(rock);
      }
      box(holder,25,.58,2.6,0,.57,7.6,pbr.hedgeFoliage);
      collisions.addBoxCollider(rec.meterPos.x,rec.meterPos.z+5.8,25,6,rec.rotationY,5);
    }
    if (cfg.id==='library-main') {
      const sign=verticalLetters('图书馆',1.9,7);
      sign.position.set(43,19,77.68);holder.add(sign);
      const entrance=new THREE.Mesh(new THREE.PlaneGeometry(7,1.25),
        getArchitecturalPlaqueMaterial('图 书 馆','LIBRARY','#587683','#eaf4f6'));
      entrance.position.set(0,8.35,20.95);holder.add(entrance);
      // Layered stair flower beds leave both side flights clear.
      for (const [z,y,w] of [[40,2.6,21],[33.8,4.65,9]]){
        box(holder,w,.38,1.25,0,y+.14,z,pbr.hedgeFoliage);
        for(let i=0;i<w*4;i++){
          const flower = new THREE.Mesh(new THREE.IcosahedronGeometry(.21,0),pbr.bougainvilleaFlower);
          flower.position.set(i*.25-w/2,y+.35+.06*Math.sin(i),z+.35*Math.sin(5*i));
          holder.add(flower);
        }
        collisions.addBoxCollider(0,z,w,1.25,0,y+.56);
      }
      collisions.addBoxCollider(0,3,139,26);
      collisions.addBoxCollider(0,-24,111,30);
      collisions.addBoxCollider(0,-45,71,20);
      collisions.addBoxCollider(0,16,45,2);
      for(const side of [-1,1])collisions.addBoxCollider(side*46,24,48,17);
      collisions.addBoxCollider(58,54,22,43);
    }
    if(cfg.id==='motto-tower'){
      for(const side of [-1,1]){
        const motto=verticalLetters('博学笃行 与时俱进',1.63,18);
        motto.position.set(side*4.64,17,0);motto.rotation.y=side*Math.PI/2;
        holder.add(motto);
      }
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

  // 2. 图书馆副楼（校史展览厅 / 师生综合服务大厅 / 5楼学术报告厅）+ 跨街二层玻璃连廊
  const annexGroup = new THREE.Group();
  box(annexGroup, 45.2, 3.8, 31.0, 0, 1.9, 0, pbr.graniteWarm);
  box(annexGroup, 44.0, 17.4, 30.0, 0, 12.5, 0, pbr.facadeAdmin);
  box(annexGroup, 8.2, 21.6, 30.8, 18.2, 10.8, 0, pbr.terracottaCladding);
  box(annexGroup, 45.4, 0.72, 31.4, 0, 21.55, 0, pbr.graniteLight);
  // 5楼大型报告厅高侧采光幕墙与遮阳格栅
  box(annexGroup, 32, 4.4, 30.8, -3, 18.2, 0, pbr.curtainGlassCoated);
  for (let mx = -17; mx <= 11; mx += 3.5) {
    box(annexGroup, 0.35, 4.6, 31.2, mx, 18.2, 0, pbr.titaniumSilverRoof);
  }
  // 首层师生综合服务大厅门廊雨棚与牌匾
  box(annexGroup, 14, 3.4, 2.2, -3, 1.8, 15.2, pbr.lobbyWarmGlass);
  box(annexGroup, 16, 0.36, 4.2, -3, 3.8, 16.8, pbr.titaniumSilverRoof);
  const annexSign = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 1.8),
    getArchitecturalPlaqueMaterial('图书馆副楼 · 校史馆', 'LIBRARY ANNEX & AUDITORIUM')
  );
  annexSign.position.set(-3, 5.1, 15.6);
  annexGroup.add(annexSign);
  // 屋顶空调机组与二层跨街玻璃连廊
  box(annexGroup, 9.5, 1.9, 6.2, 8, 22.8, -6, pbr.structuralSteelDark);
  box(annexGroup, 26, 4.2, 5.2, -26, 7.6, -12, pbr.curtainGlassCoated);
  box(annexGroup, 26.4, 0.38, 5.6, -26, 9.8, -12, pbr.titaniumSilverRoof);
  annexGroup.scale.set(.74,1,.93);
  place('library-annex', annexGroup, 34, 28);

  // 3. 行政西楼 & 行政东楼
  place('admin-west', buildAdminComplex(BUILDING_MAP.get('admin-west')!, pbr, true), 76, 54);
  place('admin-east', buildAdminComplex(BUILDING_MAP.get('admin-east')!, pbr, false), 76, 54);

  // 4. 北区 400米标准田径场 & 连片室外球场
  place('north-stadium', buildNorthStadiumComplex(pbr), 0, 0);
  collisions.addBoxCollider(-56,-503,21,115,0,15);
  collisions.addBoxCollider(-81,-286,25.5,50.5,0,.5);
  collisions.addBoxCollider(-102,-296,12.5,24.5,0,.5);
  collisions.addBoxCollider(-60,-286,7,56,0,4.7);
  place('sports-courts', buildOutdoorCourts(pbr));
  // Separate groups marked on the school map, west of the lake and east of the gym.
  for (const [x,z,scale,rot] of [[-133,-133,.59,Math.PI/2],[83,-290,.6,Math.PI/2],[670,351,.96,.04]]){
    const courts=buildOutdoorCourts(pbr);
    courts.position.set(x,0,z);courts.rotation.y=rot;courts.scale.set(scale,1,scale);
    root.add(courts);
  }
  const pitch=new THREE.Mesh(new THREE.PlaneGeometry(66,104),pbr.footballTurf);
  pitch.rotation.x=-Math.PI/2;pitch.position.set(776,.16,293);
  pitch.receiveShadow=true;root.add(pitch);

  // 5. 西门、南1门及官方规范命名的生活区四门（学1门–学4门双铭牌门岗）与对应教4门、中环沿街校园围墙
  place('west-gate', buildSecondaryGate('广州大学 · 西门', pbr));
  place('south1-gate', buildSecondaryGate('广州大学 · 南1门', pbr));

  // 学4门 / 红棉东门（可点击地标，邻菊苑，研宿用途待核，正对红棉路【广大站】）
  const xue4Model = buildSecondaryGate('广州大学 · 学4门', pbr, '红棉东门 · 菊苑');
  xue4Model.scale.setScalar(0.7);
  place('xue4-gate', xue4Model);

  // 红棉路西侧对应：教4门（红棉西门，通往何世杰体育馆与室外球场群）
  const jiao4Gate = buildSecondaryGate('广州大学 · 教4门', pbr, '红棉西门 · 体育馆 / 教学区');
  jiao4Gate.scale.setScalar(0.64);
  jiao4Gate.position.set(204, 0, -375);
  jiao4Gate.rotation.y = -.85;
  root.add(jiao4Gate);

  // 学3门（商中门，邻近广大商业中心与【广大生活区站】）
  const xue3Gate = buildSecondaryGate('广州大学 · 学3门', pbr, '商中门 · 广大商业中心');
  xue3Gate.scale.setScalar(0.66);
  xue3Gate.position.set(164, 0, -14);
  xue3Gate.rotation.y = -0.52;
  root.add(xue3Gate);

  // 学2门（工行门，邻近竹苑与梅苑，接东侧钢桁架过街天桥）
  const xue2Gate = buildSecondaryGate('广州大学 · 学2门', pbr, '工行门 · 竹苑 / 梅苑');
  xue2Gate.scale.setScalar(0.68);
  xue2Gate.position.set(408, 0, 106);
  xue2Gate.rotation.y = -0.14;
  root.add(xue2Gate);

  // 学1门（梅苑东门，邻近梅苑饭堂、梅苑8栋运动场与【广大公寓站】）
  const xue1Gate = buildSecondaryGate('广州大学 · 学1门', pbr, '梅苑东门 · 梅苑 / 广大公寓站');
  xue1Gate.scale.setScalar(0.66);
  xue1Gate.position.set(826, 0, 132);
  xue1Gate.rotation.y = 1.48;
  root.add(xue1Gate);

  const fenceLines: Array<[[number, number], [number, number]]> = [
    [[188, 39], [279, 79]],
    [[306, 89], [392, 105]],
    [[295, 145], [390, 155]]
  ];
  for (const [[x1, z1], [x2, z2]] of fenceLines) {
    const segs = Math.max(4, Math.floor(Math.hypot(x2 - x1, z2 - z1) / 9));
    const ang = Math.atan2(x2 - x1, z2 - z1);
    const segLen = Math.hypot(x2 - x1, z2 - z1) / segs;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const fx = x1 + (x2 - x1) * t;
      const fz = z1 + (z2 - z1) * t;
      box(root, 0.52, 2.15, 0.52, fx, 1.08, fz, pbr.graniteWarm);
      if (i < segs) {
        const mx = x1 + (x2 - x1) * (t + 0.5 / segs);
        const mz = z1 + (z2 - z1) * (t + 0.5 / segs);
        const wallBase = box(root, 0.36, 0.52, segLen, mx, 0.26, mz, pbr.graniteLight);
        wallBase.rotation.y = ang;
        const ironTop = box(root, 0.08, 1.32, segLen - 0.45, mx, 1.25, mz, pbr.structuralSteelDark);
        ironTop.rotation.y = ang;
      }
    }
  }

  const eastBridge = new THREE.Group();
  const steelBlueMat = new THREE.MeshStandardMaterial({
    color: 0x36526e,
    roughness: 0.34,
    metalness: 0.68
  });
  box(eastBridge, 5.4, 0.65, 45, 0, 6.0, 0, steelBlueMat);
  box(eastBridge, 4.8, 0.14, 44.6, 0, 6.38, 0, pbr.granitePlaza);
  box(eastBridge, 5.8, 0.18, 40, 0, 9.5, 0, pbr.balconyGlass);
  for (const side of [-1, 1]) {
    box(eastBridge, 0.14, 1.15, 44, side * 2.5, 7.0, 0, pbr.balconyGlass);
    box(eastBridge, 0.52, 0.36, 41, side * 2.88, 6.3, 0, pbr.structuralSteelDark);
    box(eastBridge, 0.56, 0.32, 40.5, side * 2.92, 6.6, 0, pbr.bougainvilleaFlower);
    const archSegs = 8;
    for (let a = 0; a < archSegs; a++) {
      const u0 = a / archSegs;
      const u1 = (a + 1) / archSegs;
      const z0 = (u0 - 0.5) * 40;
      const z1 = (u1 - 0.5) * 40;
      const y0 = 6.2 + 3.15 * Math.sin(Math.PI * u0);
      const y1 = 6.2 + 3.15 * Math.sin(Math.PI * u1);
      const chordL = Math.hypot(z1 - z0, y1 - y0);
      const rib = box(eastBridge, 0.28, 0.32, chordL + 0.1, side * 2.55, (y0 + y1) * 0.5, (z0 + z1) * 0.5, steelBlueMat);
      rib.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
      const hangerH = (y0 + y1) * 0.5 - 6.1;
      box(eastBridge, 0.14, hangerH, 0.14, side * 2.55, 6.1 + hangerH * 0.5, (z0 + z1) * 0.5, steelBlueMat);
    }
  }
  for (const pz of [-18.5, 18.5]) {
    box(eastBridge, 1.05, 5.9, 1.05, -1.9, 2.95, pz, pbr.graniteWarm);
    box(eastBridge, 1.05, 5.9, 1.05, 1.9, 2.95, pz, pbr.graniteWarm);
  }
  for (let st = 0; st < 10; st++) {
    const sy = (st + 1) * 0.58;
    box(eastBridge, 2.6, sy, 1.35, -4.2, sy * 0.5, -20 + st * 1.2, pbr.graniteLight);
    box(eastBridge, 2.6, sy, 1.35, 4.2, sy * 0.5, 20 - st * 1.2, pbr.graniteLight);
  }
  const eastBridgePlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.2),
    getArchitecturalPlaqueMaterial('学2门过街天桥', 'EAST MIDDLE RING OVERPASS', '#25425e', '#f8fafc')
  );
  eastBridgePlaque.position.set(0, 6.05, 22.6);
  eastBridge.add(eastBridgePlaque);
  place('east-zhonghuan-overpass', eastBridge, 6.0, 45, true);
}
