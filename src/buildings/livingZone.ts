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
 * 1:1 真实比例岭南学生公寓单栋模型 (长 58m × 进深 15.6m × 6层高 21.6m / 2024新建8层高 28.2m)
 * 还原首层 3.6m 全架空层柱廊、“五室一站”玻璃功能房、南向连续阳台挑板与玻璃栏板、山墙跳色与屋顶太阳能集热器
 */
function buildTrueScaleDormSlab(
  parent: THREE.Object3D,
  x: number,
  z: number,
  buildingCode: string,
  floors: 6 | 8,
  facadeMat: THREE.Material,
  gableMat: THREE.Material,
  pbr: PbrMaterialLibrary
) {
  const slab = new THREE.Group();
  slab.position.set(x, 0, z);

  const L = 58.0;
  const D = 15.6;
  const pilotisH = 3.6;
  const upperH = (floors - 1) * 3.35;
  const totalH = pilotisH + upperH;

  // 台基散水
  box(slab, L + 2.4, 0.24, D + 2.4, 0, 0.12, 0, pbr.sidewalkTile);

  // 首层 3.6m 岭南通透架空层（11跨钢筋混凝土柱廊 + 中部“五室一站”暖光玻璃活动室）
  for (let px = -26; px <= 26; px += 5.2) {
    box(slab, 0.65, pilotisH, 0.65, px, pilotisH * 0.5, 6.2, pbr.graniteWarm);
    box(slab, 0.65, pilotisH, 0.65, px, pilotisH * 0.5, -6.2, pbr.graniteWarm);
  }
  box(slab, 18.0, pilotisH - 0.2, 10.8, 0, pilotisH * 0.5, 0, pbr.lobbyWarmGlass);
  box(slab, 8.5, pilotisH - 0.2, 10.6, -20, pilotisH * 0.5, 0, pbr.graniteWarm);
  box(slab, 8.5, pilotisH - 0.2, 10.6, 20, pilotisH * 0.5, 0, pbr.graniteWarm);

  // 2层至顶层标准宿舍层主体
  box(slab, L, upperH, D - 1.6, 0, pilotisH + upperH * 0.5, 0, facadeMat);

  // 东西两端山墙剪力墙与中央楼梯电梯核竖向线条
  box(slab, 2.2, totalH + 0.6, D + 0.4, -L * 0.5 + 1.1, (totalH + 0.6) * 0.5, 0, gableMat);
  box(slab, 2.2, totalH + 0.6, D + 0.4, L * 0.5 - 1.1, (totalH + 0.6) * 0.5, 0, gableMat);
  box(slab, 5.2, totalH + 1.8, D + 0.8, 0, (totalH + 1.8) * 0.5, 0, pbr.graniteLight);

  // 每层南向与北向生活阳台混凝土挑板 + 夹胶玻璃栏杆
  for (let f = 0; f < floors - 1; f++) {
    const fy = pilotisH + f * 3.35;
    box(slab, L - 4.4, 0.24, 1.45, 0, fy + 0.12, D * 0.5, pbr.graniteLight);
    box(slab, L - 5.0, 0.95, 0.12, 0, fy + 0.72, D * 0.5 + 0.65, pbr.balconyGlass);
  }

  // 挑檐屋顶女儿墙 + 太阳能热水集热板阵列
  box(slab, L + 1.4, 0.65, D + 1.4, 0, totalH + 0.32, 0, pbr.graniteWarm);
  for (let sx = -20; sx <= 20; sx += 8) {
    if (Math.abs(sx) < 3) continue;
    const panel = box(slab, 5.2, 0.14, 2.6, sx, totalH + 1.1, 1.2, pbr.curtainGlassCoated);
    panel.rotation.x = 0.32;
  }

  // 楼栋编号标识牌 (B1-B21)
  const codePlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 1.6),
    getArchitecturalPlaqueMaterial(buildingCode, 'STUDENT RESIDENCE')
  );
  codePlaque.position.set(0, totalH - 1.1, D * 0.5 + 0.52);
  slab.add(codePlaque);

  parent.add(slab);
}

/**
 * 生活区三大独立食堂（兰苑饭堂72m×46m / 梅苑饭堂58m×38m / 菊苑饭堂58m×38m）
 */
function buildLivingCanteen(
  rec: BuildingRecord,
  accentMat: THREE.Material,
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const L = rec.dimensions.length;
  const W = rec.dimensions.width;
  const H = rec.dimensions.height;

  box(g, L + 12, 0.32, W + 14, 0, 0.16, 2, pbr.granitePlaza);
  // 一层暖光通透餐饮大厅 + 二三层玻璃幕墙与石材遮阳立柱
  box(g, L - 4, 4.4, W - 2, 0, 2.4, 0, pbr.shopfrontLit);
  box(g, L, H - 4.4, W, 0, 4.4 + (H - 4.4) * 0.5, 0, pbr.graniteLight);
  box(g, L - 6, H - 6.2, W + 0.6, 0, 4.4 + (H - 4.4) * 0.5, 0, pbr.curtainGlassCoated);

  for (let gx = -L * 0.42; gx <= L * 0.42; gx += 6.5) {
    box(g, 0.75, H, W + 1.2, gx, H * 0.5, 0, accentMat);
  }
  box(g, L + 2.4, 0.85, W + 2.4, 0, H + 0.42, 0, pbr.graniteWarm);
  // 大悬挑入口钢构玻璃雨棚
  box(g, L * 0.46, 0.36, 5.2, 0, 4.5, W * 0.5 + 2.6, pbr.structuralSteelDark);
  box(g, L * 0.44, 0.16, 4.8, 0, 4.74, W * 0.5 + 2.6, pbr.balconyGlass);

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 2.4),
    getArchitecturalPlaqueMaterial(rec.shortName, rec.englishName.toUpperCase())
  );
  plaque.position.set(0, 6.2, W * 0.5 + 0.72);
  g.add(plaque);

  return g;
}

/**
 * 广大商业中心（广大商中 128m × 92m 多街区围合步行商业综合体 + 南街角弧形玻璃KFC圆楼 + 露天内广场）
 */
function buildCommercialCenter(rec: BuildingRecord, pbr: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  box(g, 134, 0.35, 96, 0, 0.17, 0, pbr.granitePlaza);

  // 1. 北主街综合楼（二三层美食中心与电影院 + 首层连续发光餐饮铺面）
  box(g, 118, 4.6, 24, 0, 2.5, -31, pbr.shopfrontLit);
  box(g, 120, 11.2, 25, 0, 10.4, -31, pbr.facadeAdmin);
  box(g, 56, 10.2, 25.8, 0, 10.4, -31, pbr.curtainGlassCoated);
  box(g, 122, 0.85, 26.4, 0, 16.4, -31, pbr.graniteWarm);

  // 2. 西商业骑楼街翼 & 东商业骑楼街翼（中间形成宽52米露天商业步行内街）
  for (const side of [-1, 1]) {
    const wx = side * 46;
    box(g, 24, 4.4, 54, wx, 2.4, 6, pbr.shopfrontLit);
    box(g, 25.4, 8.6, 55, wx, 8.9, 6, pbr.terracottaCladding);
    box(g, 22, 6.8, 55.8, wx, 8.9, 6, pbr.facadeHumanities);
    box(g, 26.6, 0.75, 56.4, wx, 13.5, 6, pbr.graniteLight);
    // 二层挑空外廊连桥
    box(g, 4.2, 0.45, 54, wx - side * 14, 4.8, 6, pbr.graniteLight);
  }

  // 3. 标志性南街角圆弧玻璃转角楼（面向博雅桥与中环西路方向，首层A1028肯德基等主力店）
  const cornerRotunda = new THREE.Mesh(
    new THREE.CylinderGeometry(14.5, 14.5, 14.8, 28),
    pbr.curtainGlassCoated
  );
  cornerRotunda.position.set(-44, 7.6, 33);
  cornerRotunda.castShadow = true;
  g.add(cornerRotunda);
  const cornerCap = new THREE.Mesh(
    new THREE.CylinderGeometry(15.4, 15.4, 0.9, 28),
    pbr.titaniumSilverRoof
  );
  cornerCap.position.set(-44, 15.3, 33);
  g.add(cornerCap);

  // 跨内街二层空中连廊桥与中央下沉式绿岛花坛
  box(g, 66, 0.65, 5.5, 0, 5.2, 4, pbr.titaniumSilverRoof);
  box(g, 66, 1.15, 0.14, 0, 6.1, 6.65, pbr.balconyGlass);
  const island = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10.2, 0.7, 28), pbr.graniteWarm);
  island.position.set(0, 0.6, 18);
  g.add(island);
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 0.76, 28), pbr.roofGardenLawn);
  lawn.position.set(0, 0.64, 18);
  g.add(lawn);

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 3.6),
    getArchitecturalPlaqueMaterial('广大商业中心', 'GUANGZHOU UNIVERSITY COMMERCIAL PLAZA')
  );
  sign.position.set(0, 14.2, -17.9);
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

  // 1. 广大商业中心（分翼添加碰撞体，允许第一人称直接走进商中露天步行内街！）
  const commRec = BUILDING_MAP.get('commercial-center')!;
  mount('commercial-center', buildCommercialCenter(commRec, pbr), false);
  collisions.addBoxCollider(commRec.meterPos.x, commRec.meterPos.z - 28, 118, 25, commRec.rotationY, 17);

  // 2. 菊苑学生宿舍区（6栋平行6层1:1板式公寓 B16–B21，楼间步道允许第一人称自由穿行！）
  const juyuanG = new THREE.Group();
  const juyuanOffsets: Array<[number, number, string]> = [
    [-40, -40, '菊苑 B20'],
    [34, -40, '菊苑 B21'],
    [-40, 0, '菊苑 B18'],
    [34, 0, '菊苑 B19'],
    [-40, 40, '菊苑 B16'],
    [34, 40, '菊苑 B17']
  ];
  box(juyuanG, 152, 0.16, 122, -3, 0.08, 0, pbr.sidewalkTile);
  box(juyuanG, 62, 0.28, 18, -3, 0.2, -20, pbr.roofGardenLawn);
  box(juyuanG, 62, 0.28, 18, -3, 0.2, 20, pbr.roofGardenLawn);
  for (const [ox, oz, code] of juyuanOffsets) {
    buildTrueScaleDormSlab(juyuanG, ox, oz, code, 6, pbr.facadeDormWarm, pbr.terracottaCladding, pbr);
  }
  mount('juyuan-dorms', juyuanG, false);

  // 3. 竹苑学生宿舍区（5栋平行6层公寓，含官方核实的竹苑3栋 B13 迎新架空层）
  const zhuyuanG = new THREE.Group();
  const zhuyuanOffsets: Array<[number, number, string]> = [
    [-38, -36, '竹苑 1栋 (B11)'],
    [34, -36, '竹苑 2栋 (B12)'],
    [-38, 2, '竹苑 3栋 (B13)'],
    [34, 2, '竹苑 4栋 (B14)'],
    [-2, 38, '竹苑 5栋 (B15)']
  ];
  box(zhuyuanG, 146, 0.16, 110, -2, 0.08, 0, pbr.sidewalkTile);
  box(zhuyuanG, 56, 0.28, 16, -2, 0.2, -17, pbr.roofGardenLawn);
  for (const [ox, oz, code] of zhuyuanOffsets) {
    buildTrueScaleDormSlab(zhuyuanG, ox, oz, code, 6, pbr.facadeDormCool, pbr.structuralSteelDark, pbr);
  }
  mount('zhuyuan-dorms', zhuyuanG, false);

  // 4. 兰苑学生宿舍区 & 榕轩公寓组团（6栋平行6层公寓 B6–B10 + 榕轩楼）
  const lanyuanG = new THREE.Group();
  const lanyuanOffsets: Array<[number, number, string]> = [
    [-40, -40, '兰苑 B9'],
    [34, -40, '兰苑 B10'],
    [-40, 0, '兰苑 B7'],
    [34, 0, '兰苑 B8'],
    [-40, 40, '兰苑 B6'],
    [34, 40, '榕轩公寓']
  ];
  box(lanyuanG, 156, 0.16, 122, -3, 0.08, 0, pbr.sidewalkTile);
  box(lanyuanG, 62, 0.28, 18, -3, 0.2, -20, pbr.roofGardenLawn);
  box(lanyuanG, 62, 0.28, 18, -3, 0.2, 20, pbr.roofGardenLawn);
  for (const [ox, oz, code] of lanyuanOffsets) {
    buildTrueScaleDormSlab(lanyuanG, ox, oz, code, 6, pbr.facadeDormWarm, pbr.terracottaCladding, pbr);
  }
  mount('lanyuan-dorms', lanyuanG, false);

  // 5. 梅苑学生宿舍区（西排4栋6层经典公寓 + 东排2栋2024新建8层高标准公寓，高低错落还原真实天际线）
  const meiyuanG = new THREE.Group();
  box(meiyuanG, 162, 0.16, 122, 0, 0.08, 0, pbr.sidewalkTile);
  box(meiyuanG, 64, 0.28, 18, 0, 0.2, -20, pbr.roofGardenLawn);
  for (const [ox, oz, code, fl] of [
    [-42, -40, '梅苑 B1', 6],
    [-42, 0, '梅苑 B3', 6],
    [-42, 40, '梅苑 10栋', 6],
    [36, -38, '梅苑 新1栋', 8],
    [36, 2, '梅苑 新2栋', 8],
    [36, 42, '梅苑 新3栋', 8]
  ] as Array<[number, number, string, 6 | 8]>) {
    buildTrueScaleDormSlab(
      meiyuanG,
      ox,
      oz,
      code,
      fl,
      fl === 8 ? pbr.facadeModern2024 : pbr.facadeDormWarm,
      pbr.crimsonCorridor,
      pbr
    );
  }
  mount('meiyuan-dorms', meiyuanG, false);

  // 6. 兰苑、菊苑、梅苑三大独立食堂
  mount('lanyuan-canteen', buildLivingCanteen(BUILDING_MAP.get('lanyuan-canteen')!, pbr.structuralSteelDark, pbr));
  mount('juyuan-canteen', buildLivingCanteen(BUILDING_MAP.get('juyuan-canteen')!, pbr.terracottaCladding, pbr));
  mount('meiyuan-canteen', buildLivingCanteen(BUILDING_MAP.get('meiyuan-canteen')!, pbr.crimsonCorridor, pbr));

  // 7. 广州大学门诊部 / 校医室（4层主门诊楼 + 2024加建翼楼 + 醒目立体红十字标识 + 无障碍坡道 + 医疗救护车）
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
  // 西侧4层门诊主楼 + 医疗青灰水平腰线
  box(clinicG, 26, 16.6, 15.2, -7, 8.3, -1, pbr.facadeAdmin);
  box(clinicG, 26.6, 0.52, 15.8, -7, 4.4, -1, medTealMat);
  box(clinicG, 26.6, 0.65, 15.8, -7, 16.85, -1, pbr.graniteLight);
  // 东侧3层2024加建医疗翼楼 + 中部采光玻璃候诊大厅连廊
  box(clinicG, 16, 13.6, 16.4, 13, 6.8, 0.5, pbr.facadeModern2024);
  box(clinicG, 16.5, 0.58, 17.0, 13, 13.85, 0.5, pbr.graniteLight);
  box(clinicG, 6.8, 13.2, 13.8, 2, 6.7, -0.5, pbr.curtainGlassCoated);

  // 急诊/门诊落客钢构玻璃大门廊 + 无障碍轮椅坡道
  box(clinicG, 11.5, 0.36, 5.2, -7, 4.25, 9.2, pbr.titaniumSilverRoof);
  for (const px of [-11.8, -2.2]) {
    box(clinicG, 0.35, 4.1, 0.35, px, 2.1, 11.3, pbr.structuralSteelDark);
  }
  const ramp = box(clinicG, 6.5, 0.24, 2.2, -15.5, 0.2, 8.2, pbr.sidewalkTile);
  ramp.rotation.z = 0.04;

  // 屋顶女儿墙高耸白底立体医疗红十字塔标（鸟瞰与街景一眼可辨认“校医室”）
  box(clinicG, 5.2, 3.8, 1.1, -7, 18.8, 6.2, pbr.graniteLight);
  box(clinicG, 2.5, 0.72, 1.32, -7, 18.9, 6.2, medCrossMat);
  box(clinicG, 0.72, 2.5, 1.32, -7, 18.9, 6.2, medCrossMat);
  // 东翼南立面副红十字徽标
  box(clinicG, 1.9, 0.55, 0.3, 13, 10.8, 8.75, medCrossMat);
  box(clinicG, 0.55, 1.9, 0.3, 13, 10.8, 8.75, medCrossMat);

  const clinicSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 2.2),
    getArchitecturalPlaqueMaterial('广州大学门诊部（校医室）', 'GZHU CAMPUS CLINIC & HOSPITAL')
  );
  clinicSign.position.set(-7, 5.7, 6.72);
  clinicG.add(clinicSign);

  // 门前侧位停靠的校园白色医疗救护车 (1:1 比例 5.2m × 2.0m × 2.35m)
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

  // 8. 生活区北驿站 & 中驿站（迁至菊兰北路生活区北端物流节点）
  const expG = new THREE.Group();
  box(expG, 44, 0.22, 24, 0, 0.11, 0, pbr.sidewalkTile);
  box(expG, 24, 5.8, 12, -8, 2.9, 2, pbr.graniteLight);
  box(expG, 15, 5.4, 11, 13, 2.7, 2, pbr.graniteLight);
  box(expG, 40, 0.26, 5.2, 0, 4.1, -6.5, pbr.balconyGlass);
  const expSign = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 2.0),
    getArchitecturalPlaqueMaterial('生活区快递服务中心', 'NORTH & CENTRAL PARCEL HUB')
  );
  expSign.position.set(-8, 4.6, -4.12);
  expSign.rotation.y = Math.PI;
  expG.add(expSign);
  mount('parcel-stations', expG);
}
