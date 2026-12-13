import { galleryDistance, galleryPoint, galleryBays } from '../data/cultureGallery';
import { shore, islet, inLake, inside, island, dormPlans } from '../data/campusSurvey';
import { foliageLayer } from './foliage';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAMPUS_ROADS } from '../data/roadNetwork';
import { BUILDING_REGISTRY } from '../data/buildingRegistry';
import {
  HEYIWEI_TEACHING_INLET_PTS,
  HEYIWEI_UPSTREAM_PTS,
  HEYIWEI_WEST_OUTFALL_PTS
} from './terrainAndRoads';
import {
  PbrMaterialLibrary,
  getShopSignMaterial
} from '../materials/pbrLibrary';

type CarriagewayRef = { id: string; halfWidth: number; samples: Array<[number, number]> };

function distToSamples(px: number, pz: number, samples: Array<[number, number]>): number {
  let bestSq = Infinity;
  for (let i = 0; i < samples.length - 1; i++) {
    const [ax, az] = samples[i];
    const [bx, bz] = samples[i + 1];
    if (px<Math.min(ax,bx)-32 || px>Math.max(ax,bx)+32 ||
        pz<Math.min(az,bz)-32 || pz>Math.max(az,bz)+32)continue;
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
 * 树种 1 & 2：岭南细叶榕（宽冠浓荫） & 宫粉紫荆（粉白花冠）差异化有机树冠
 */
function createSubtropicalCanopyGeo(kind: 'banyan' | 'bauhinia' | 'kapok'): THREE.BufferGeometry {
  const clusters: Array<[number, number, number, number, number]> =
    kind === 'kapok'
      ? [
          // 广州市花红棉（木棉树）：高耸分层轮生树冠，完全不同于榕树的伞状轮廓，消除复制感！
          [0, 2.8, 0, 2.4, 0.55],
          [-2.6, 0.9, 1.1, 2.2, 0.48],
          [2.7, 1.1, -0.9, 2.25, 0.48],
          [0.4, 0.7, 2.5, 2.1, 0.48],
          [-0.6, -0.9, -2.4, 2.2, 0.5],
          [1.9, -1.1, 1.7, 2.05, 0.48]
        ]
      : kind === 'bauhinia'
        ? [
            [0, 0.2, 0, 3.1, 0.74],
            [-2.1, -0.4, 1.4, 2.35, 0.7],
            [2.2, -0.35, 0.9, 2.4, 0.72],
            [0.4, -0.3, -2.1, 2.3, 0.68],
            [-0.4, 1.65, -0.2, 2.2, 0.66]
          ]
        : [
            // 细叶榕：横向舒展大伞冠
            [0, 0.35, 0, 3.85, 0.66],
            [-2.7, -0.35, 1.4, 2.95, 0.62],
            [2.8, -0.3, 1.2, 3.0, 0.64],
            [0.8, -0.35, -2.5, 2.9, 0.62],
            [-2.2, -0.25, -2.1, 2.7, 0.64],
            [0.3, 1.85, 0.2, 2.75, 0.6]
          ];

  const geos: THREE.BufferGeometry[] = [];
  const shadowC = new THREE.Color(
    kind === 'kapok' ? 0x35421a : kind === 'bauhinia' ? 0x3b4c35 : 0x1f331b
  );
  const midC = new THREE.Color(
    kind === 'kapok' ? 0x536830 : kind === 'bauhinia' ? 0x557134 : 0x48632d
  );
  const sunC = new THREE.Color(
    kind === 'kapok' ? 0x92aa4b : kind === 'bauhinia' ? 0x859d4d : 0x799249
  );

  for (const [cx, cy, cz, rad, sqY] of clusters) {
    const g = new THREE.IcosahedronGeometry(rad, 1);
    const pos = g.attributes.position;
    const cols = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i) * sqY;
      let vz = pos.getZ(i);
      const n =
        1 +
        0.14 * Math.sin(vx * 1.9 + cz) +
        0.12 * Math.cos(vy * 2.2 + cx) +
        0.1 * Math.sin(vz * 2.5);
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
    const normal=g.attributes.normal;
    for(let i=0;i<pos.count;i++){
      const n=new THREE.Vector3(pos.getX(i)-cx,(pos.getY(i)-cy)/sqY,pos.getZ(i)-cz).normalize();
      normal.setXYZ(i,n.x,n.y,n.z);
    }
    geos.push(g);
  }
  return mergeGeometries(geos, false)!;
}

function createBanyanTrunkGeo(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(.19, .33, 4.6, 7);
  trunk.translate(0, 2.3, 0);
  const b1 = new THREE.CylinderGeometry(0.16, 0.26, 2.5, 6);
  b1.rotateZ(0.52);
  b1.translate(-0.72, 4.4, 0.15);
  const b2 = new THREE.CylinderGeometry(0.16, 0.24, 2.3, 6);
  b2.rotateZ(-0.48);
  b2.rotateY(1.0);
  b2.translate(0.64, 4.3, -0.35);
  // 岭南榕树板根/气根细节
  const r1 = new THREE.CylinderGeometry(0.06, 0.12, 1.8, 5);
  r1.rotateZ(0.28);
  r1.translate(-0.24, 0.9, 0.25);
  return mergeGeometries([trunk, b1, b2, r1], false)!;
}

function createTallKapokTrunkGeo(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.28, 0.48, 7.6, 7);
  trunk.translate(0, 3.8, 0);
  const b1 = new THREE.CylinderGeometry(0.14, 0.2, 2.6, 5);
  b1.rotateZ(0.72);
  b1.translate(-0.85, 6.2, 0);
  const b2 = new THREE.CylinderGeometry(0.14, 0.2, 2.5, 5);
  b2.rotateZ(-0.7);
  b2.rotateY(1.8);
  b2.translate(0.75, 6.5, -0.45);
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
    const f = new THREE.PlaneGeometry(1.1,4.35,4,18);
    const coords=f.attributes.position;
    for(let j=0;j<coords.count;j++){
      const t=coords.getY(j)/4.35+.5, u=coords.getX(j);
      const width=Math.pow(Math.sin(Math.PI*t),.52);
      coords.setXYZ(j,u*width,3.8*t-(4.3+tilt*2.4)*t*t-Math.abs(u)*.4,
        4.2*t+Math.abs(u)*.45);
    }
    f.computeVertexNormals();
    f.rotateY(angle);
    f.translate(0, 11.1, 0);
    frondList.push(f);
  }
  return {
    trunk: mergeGeometries([t1, t2], false)!,
    fronds: mergeGeometries(frondList, false)!
  };
}

/**
 * 构建真实中国大学校园带遮雨小挑檐玻璃宣传栏（校训文化/学术讲座/社团招新海报栏）
 */
function buildCampusBulletinBoard(
  title: string,
  sub: string,
  themeHex: string,
  pbr: PbrMaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  for (const px of [-1.85, 1.85]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 0.14), pbr.structuralSteelDark);
    post.position.set(px, 1.28, 0);
    post.castShadow = true;
    g.add(post);
  }
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.38, 0.18), pbr.structuralSteelDark);
  cabinet.position.y = 1.68;
  cabinet.castShadow = true;
  g.add(cabinet);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.88), pbr.titaniumSilverRoof);
  roof.position.y = 2.56;
  roof.castShadow = true;
  g.add(roof);

  const posterMat = getShopSignMaterial(title, sub, themeHex, '#ffffff', '#ffd166');
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.38, 1.18), posterMat);
    face.position.set(0, 1.68, side * 0.1);
    if (side < 0) face.rotation.y = Math.PI;
    g.add(face);
  }
  return g;
}

export function buildSubtropicalVegetationAndFurniture(
  root: THREE.Group,
  pbr: PbrMaterialLibrary,
  carriageways: CarriagewayRef[] = [],
  courtyardCanopies: THREE.Mesh[] = []
) {
  const leaves=foliageLayer(root);
  const banyanPts: Array<[number, number]> = [];
  const bauhiniaPts: Array<[number, number]> = [];
  const kapokPts: Array<[number, number]> = [];
  const palmPts: Array<[number, number]> = [];
  const treePitPts: Array<[number, number]> = [];
  const hedgeSegPts: Array<[number, number, number]> = [];
  const lampPts: Array<[number, number, number]> = [];
  const benchPts: Array<[number, number, number]> = [];
  const trashBinPts: Array<[number, number, number]> = [];
  const bikeBayPts: Array<[number, number, number]> = [];

  const isInWaterOrPlaza = (x: number, z: number): boolean => {
    // 1. 避开河道与桥头。
    if (distToSamples(x, z, HEYIWEI_UPSTREAM_PTS) < 9.2) return true;
    if (distToSamples(x, z, HEYIWEI_TEACHING_INLET_PTS) < 9.2) return true;
    if (distToSamples(x, z, HEYIWEI_WEST_OUTFALL_PTS) < 8.4) return true;

    if(inLake(x,z) || !inside(x,z,island))return true;
    if(Math.abs(x-22)<19 && z>457 && z<511)return true;
    if(Math.abs(x-786)<16 && z>45 && z<90)return true;
    if(Math.abs(x+205)<22 && Math.abs(z-38)<11)return true;
    if(Math.hypot(x+80,z-92)<13 || Math.hypot(x+143,z+17)<12)return true;
    if(Math.abs(z+5)<4 && x<-68 && x>-158)return true;
    if(Math.hypot(x-404,z+220)<16)return true;
    // 3. 严格避让图书馆南礼仪大广场、中轴礼仪广场中通道与正门升旗圆岛
    if (x > -58 && x < 62 && z > 22 && z < 82) return true;
    if (Math.abs(x - 8) < 16 && z > 80 && z < 455) return true;
    if (Math.hypot(x - 16.5, z - 368) < 26) return true;
    return false;
  };

  const isInsideBuilding = (x: number, z: number, pad = 5.5): boolean => {
    const clearance = pad >= 3.5 ? 12.5 : 5 + pad;
    if (isInWaterOrPlaza(x,z) || galleryDistance(x,z,clearance)<clearance) return true;
    if (Math.abs(x+86) < 30+pad && Math.abs(z+286)<31+pad) return true;
    for (const b of BUILDING_REGISTRY) {
      if (dormPlans[b.id]) {
        if(dormPlans[b.id].some(([,cx,cz,r])=> Math.abs((x-cx)*Math.cos(r)-(z-cz)*Math.sin(r))<33+pad &&
          Math.abs((x-cx)*Math.sin(r)+(z-cz)*Math.cos(r))<23+pad))return true;
        continue;
      }
      if (b.id === 'culture-gallery') continue;
      if (b.id === 'zhishan-lake' || b.id === 'heyiwei-stream') continue;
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

  const isOnAnyCarriageway = (x: number, z: number, margin = 2.4): boolean => {
    for (const cw of carriageways) {
      if (distToSamples(x, z, cw.samples) < cw.halfWidth + margin) {
        return true;
      }
    }
    return false;
  };

  // 0. 沿合益围涌（菊二后方—菊兰步桥—兰苑溪段及商中北溪段）外侧生态绿岸点缀自然垂荫细叶榕与宫粉紫荆（严格落在步道外侧绿地，不侵占水面与步道！）
  const streamCurve = new THREE.CatmullRomCurve3(
    HEYIWEI_UPSTREAM_PTS.map(([sx, sz]) => new THREE.Vector3(sx, 0, sz)),
    false,
    'catmullrom',
    0.26
  );
  for (let i = 1; i <= 18; i++) {
    const u = i / 19;
    const pt = streamCurve.getPoint(u);
    const tan = streamCurve.getTangent(u).setY(0).normalize();
    const nx = -tan.z;
    const nz = tan.x;
    for (const side of [-1, 1]) {
      const tx = pt.x + nx * side * 13.8;
      const tz = pt.z + nz * side * 13.8;
      if (!isInWaterOrPlaza(tx, tz) && !isOnAnyCarriageway(tx, tz, 3.2) && !isInsideBuilding(tx, tz, 2.5)) {
        if ((i + (side > 0 ? 1 : 0)) % 3 === 0) bauhiniaPts.push([tx, tz]);
        else banyanPts.push([tx, tz]);
      }
    }
  }

  // 1. 沿全校 29 条三级校道两侧精准布设 4 类差异化乔木、树池、修剪绿篱带、路灯、长椅与分类垃圾桶
  for (const road of CAMPUS_ROADS) {
    if (road.type === 'greenway' || road.id === 'culture-gallery-walk') continue;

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
        if (Math.abs(pt.z - 368) < 18 || pt.z<170) continue;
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
        ? 15
        : road.type === 'campus_walkway'
          ? 13
          : 11;
    const steps = Math.floor(len / spacing);
    const sw = road.sidewalkWidth ?? 0;
    const treeOffset = road.width * 0.5 + (sw > 0 ? sw + 1.15 : 2.4);
    const hedgeOffset = road.width * 0.5 + (sw > 0 ? sw + 0.55 : 1.7);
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
          // 红棉路与环校南路点缀高耸红棉（木棉树，呼应“红棉路”真名！），外环/步道点缀宫粉紫荆，主校道以浓荫细叶榕为主
          const isKapok =
            (road.id === 'hongmian-road' && i % 2 === 0) ||
            (road.id === 'campus-ring-south' && i % 5 === 0);
          const isBauhinia =
            !isKapok &&
            ((road.id === 'outer-ring-west' && i % 3 === 0) ||
              (road.id === 'guangda-road' && i % 4 === 0) ||
              (road.type === 'campus_walkway' && i % 3 === 0));

          if (isKapok) kapokPts.push([tx, tz]);
          else if (isBauhinia) bauhiniaPts.push([tx, tz]);
          else banyanPts.push([tx, tz]);

          if (road.type === 'campus_main' || road.type === 'campus_loop') {
            treePitPts.push([tx, tz]);
          }
        }

        // 主校道两侧行道树之间连续修剪灌木绿篱带（彻底消除树木孤立插在平地上的单薄感）
        if (
          (road.type === 'campus_main' || road.id === 'campus-ring-south' || road.id === 'campus-ring-west') &&
          i < steps - 1
        ) {
          const uMid = (i + 0.5) / steps;
          const pMid = curve.getPoint(uMid);
          const tMid = curve.getTangent(uMid);
          const hx = pMid.x - tMid.z * hedgeOffset * side;
          const hz = pMid.z + tMid.x * hedgeOffset * side;
          if (!isInsideBuilding(hx, hz, 3.2) && !isOnAnyCarriageway(hx, hz, 1.8)) {
            hedgeSegPts.push([hx, hz, Math.atan2(tMid.x, tMid.z)]);
          }
        }
      }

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
          // 每隔两张长椅旁配置一座双桶垃圾分类果皮箱
          if (i % 8 === 1) {
            trashBinPts.push([bx + tan.x * 1.65, bz + tan.z * 1.65, rot + Math.PI * 0.5]);
          }
        }
      }

      if (road.id === 'middle-ring-west' && i % 2 === 1) {
        if (Math.hypot(pt.x-139,pt.z+4)>19 && Math.hypot(pt.x-408,pt.z-130)>19) {
          banyanPts.push([pt.x, pt.z]);
        }
      }
    }
  }

  // Lake banks and approach to the library: continuous canopy in the
  // reference photos, gaps at the steps and on the bridge axis.
  for(const side of [-1,1]) for(let z=49;z<145;z+=8.4) {
    const x=side*(z<83?32:26);
    if (!inLake(x,z)) {
      banyanPts.push([x,z]);
      hedgeSegPts.push([x-side*3,z,0]);
      if(z>85 && z<136)lampPts.push([side*20,z,0]);
    }
  }
  for(const ring of [shore,islet]){
    ring.forEach(([x,z],i)=>{
      const [u,v]=ring[(i+1)%ring.length];
      const len=Math.hypot(x-u,z-v);
      for(let d=0;d<len;d+=4.6)for(const side of [-1,1]){
        const offset=side*(2.3+(i*3+d)%3.3);
        const a=x+((u-x)*d-(v-z)*offset)/len;
        const b=z+((v-z)*d+(u-x)*offset)/len;
        if(inLake(a,b) || Math.abs(b+5)<5 || Math.hypot(a+143,b+17)<11 ||
           Math.hypot(a+80,b-92)<9 || isOnAnyCarriageway(a,b,.8) ||
           Math.abs(a)<42 && b>31 && b<148 || (b>0 && a>0))continue;
        (i%5===0?bauhiniaPts:banyanPts).push([a,b]);
      }
    });
  }
  for(const pt of [[-87,8],[-89,14],[-90,21],[-70,-44],[-144,-41]] as [number,number][]) palmPts.push(pt);
  for(const [ax,az,bx,bz] of [[-537,-145,-492,97],[-434,235,-290,439],[-231,489,2,531],
    [2,531,450,510],[450,510,920,425],[-93,-698,214,-739],[305,-641,869,-272],[780,-246,1150,46]]){
    const n=Math.floor(Math.hypot(bx-ax,bz-az)/5);
    for(let i=0;i<n;i++){
      const x=ax+(bx-ax)*i/n+12*Math.sin(2.41*i);
      const z=az+(bz-az)*i/n+11*Math.sin(1.71*i);
      if(inside(x,z,island)&&!isOnAnyCarriageway(x,z,1))banyanPts.push([x,z]);
    }
  }

  // 园区绿地自然生态树丛补植（图书馆东北林带、行政楼南侧园林、科学城西侧绿带、生活区庭院周边）
  const groveSeeds: Array<[number, number, number]> = [
    [76, -34, 4],
    [-148, 96, 5],
    [-82, 182, 4],
    [105, 198, 4],
    [352, 275, 5],
    [-285, -165, 5],
    [486, -112, 4],
    [352, -158, 4]
  ];
  for (const [gx, gz, cnt] of groveSeeds) {
    for (let k = 0; k < cnt; k++) {
      const ang = k * 2.35;
      const dist = 8 + (k % 3) * 7.5;
      const tx = gx + Math.cos(ang) * dist;
      const tz = gz + Math.sin(ang) * dist;
      if (!isInsideBuilding(tx, tz, 4.5) && !isOnAnyCarriageway(tx, tz, 2.8)) {
        if (k % 3 === 1) bauhiniaPts.push([tx, tz]);
        else banyanPts.push([tx, tz]);
      }
    }
  }

  // Keep the canopy clear of the railings and preserve openings at paths.
  // Grouped shade trees and shrub beds are inferred, not surveyed tree IDs.
  for (let i=1;i<galleryBays;i++) {
    for (const side of [-1,1]) {
      const [x,z]=galleryPoint(i/galleryBays,side*(13+1.5*Math.cos(i*3)));
      if (i%3===0 && !isInsideBuilding(x,z,4) && !isOnAnyCarriageway(x,z,3) &&
          !banyanPts.some(([a,b])=>Math.hypot(x-a,z-b)<7)) banyanPts.push([x,z]);
      const [a,b]=galleryPoint(i/galleryBays,side*5.35);
      if (i%4!==1 || isInsideBuilding(a,b,0) || isOnAnyCarriageway(a,b,5) ||
          Math.abs(b-38)<14 || Math.abs(b+110)<16) continue;
      const [c,d]=galleryPoint((i+.3)/galleryBays,side*5.35);
      hedgeSegPts.push([a,b,Math.atan2(c-a,d-b)]);
    }
  }

  // 3. 共享单车泊位示意
  bikeBayPts.push(
    [52, 74, 0.04],     // 图书馆南广场东侧单车区
    [-34, 61, 0.04],    // 图书馆西南至善湖/校训塔单车区
    [168, 334, 0.04],   // 文清楼南环校南路单车区
    [282, 334, 0.04],   // 文新楼南环校南路单车区
    [-142, 142, 1.57],  // 理科南楼东格物路单车区
    [-215, 53, 1.57],  // 2024创新大楼门前单车区
    [134, -84, 1.2],    // 商中过街天桥北侧高密度单车区
    [248, -228, 0.05],  // 菊苑南入口单车区
    [522, -152, 0.02],  // 兰苑饭堂南广大路单车区
    [382, -230, 1.57],  // 菊苑饭堂与校医室交界单车区
    [738, -22, 1.57]    // 梅苑饭堂西环校东路单车区
  );

  const dummy = new THREE.Object3D();

  // Instanced 细叶榕 & 宫粉紫荆 & 高耸红棉树 + 非均匀三维缩放与色彩微扰 + 树下柔和接触阴影盘！
  const banyanTrunkGeo = createBanyanTrunkGeo();
  const kapokTrunkGeo = createTallKapokTrunkGeo();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x524134, roughness: 0.94 });
  const banyanCanopyGeo = createSubtropicalCanopyGeo('banyan');
  const bauhiniaCanopyGeo = createSubtropicalCanopyGeo('bauhinia');
  const kapokCanopyGeo = createSubtropicalCanopyGeo('kapok');
  // A low-contrast tile of overlapping leaflets keeps the base crown
  // readable between the close-range cutouts and on the far bank.
  const tile=document.createElement('canvas');
  tile.width=tile.height=512;
  const paint=tile.getContext('2d')!;
  paint.fillStyle='#657965';paint.fillRect(0,0,512,512);
  let seed=410;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<29000;i++){
    const x=rand()*512,y=rand()*512;
    const l=170+40*Math.sin(x*.11)*Math.sin(y*.17)+rand()*67;
    paint.fillStyle='rgb('+l+','+(l+7)+','+(l-15)+')';
    paint.beginPath();paint.ellipse(x,y,1+2*rand(),1+rand()*5,rand()*3,0,2*Math.PI);paint.fill();
  }
  const texture=new THREE.CanvasTexture(tile);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(2,1);
  texture.colorSpace=THREE.SRGBColorSpace;
  const canopyMat = new THREE.MeshLambertMaterial({map:texture,vertexColors:true,emissive:0x0b1106});

  const regularTrunkPts = [...banyanPts, ...bauhiniaPts];
  if (regularTrunkPts.length > 0) {
    const trunkInst = new THREE.InstancedMesh(banyanTrunkGeo, trunkMat, regularTrunkPts.length);
    trunkInst.castShadow = true;
    regularTrunkPts.forEach(([x, z], idx) => {
      const sy = 0.78 + ((idx * 37) % 11) * 0.046;
      const sxz = 0.82 + ((idx * 23) % 9) * 0.045;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, ((idx * 67) % 360) * (Math.PI / 180), 0);
      dummy.scale.set(sxz, sy, sxz);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
    });
    root.add(trunkInst);
  }

  if (kapokPts.length > 0) {
    const kTrunkInst = new THREE.InstancedMesh(kapokTrunkGeo, trunkMat, kapokPts.length);
    const kCanopyInst = new THREE.InstancedMesh(kapokCanopyGeo, canopyMat, kapokPts.length);
    kTrunkInst.castShadow = true;
    kCanopyInst.castShadow = true;
    kCanopyInst.receiveShadow = true;
    kapokPts.forEach(([x, z], idx) => {
      const sc = 0.9 + ((idx * 17) % 7) * 0.05;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, ((idx * 83) % 360) * (Math.PI / 180), 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      kTrunkInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, 7.6 * sc, z);
      dummy.scale.set(sc * 1.05, sc, sc * 0.95);
      dummy.updateMatrix();
      kCanopyInst.setMatrixAt(idx, dummy.matrix);
    });
    root.add(kTrunkInst, kCanopyInst);
    leaves.attach(kCanopyInst);
  }

  if (banyanPts.length > 0) {
    const greenInst = new THREE.InstancedMesh(banyanCanopyGeo, canopyMat, banyanPts.length);
    greenInst.castShadow = true;
    greenInst.receiveShadow = true;
    const tint = new THREE.Color();
    banyanPts.forEach(([x, z], idx) => {
      const sy = 0.76 + ((idx * 37) % 11) * 0.046;
      const sx = 0.85 + ((idx * 19) % 9) * 0.055;
      const sz = 0.85 + ((idx * 43) % 9) * 0.052;
      dummy.position.set(x, 5.25 * sy, z);
      dummy.rotation.set(
        (((idx * 13) % 7) - 3) * 0.02,
        ((idx * 53) % 360) * (Math.PI / 180),
        (((idx * 17) % 7) - 3) * 0.02
      );
      dummy.scale.set(sx * 1.08, sy * 0.88, sz * 1.05);
      dummy.updateMatrix();
      greenInst.setMatrixAt(idx, dummy.matrix);

      // 每棵树微调叶色冷暖明暗，彻底消除复制感！
      const hShift = (((idx * 29) % 11) - 5) * 0.012;
      const lShift = (((idx * 41) % 9) - 4) * 0.025;
      tint.setHSL(0.28 + hShift, 0.12, 0.92 + lShift);
      greenInst.setColorAt(idx, tint);
    });
    if (greenInst.instanceColor) greenInst.instanceColor.needsUpdate = true;
    root.add(greenInst);
    leaves.attach(greenInst);
  }

  if (bauhiniaPts.length > 0) {
    const flowerInst = new THREE.InstancedMesh(bauhiniaCanopyGeo, canopyMat, bauhiniaPts.length);
    flowerInst.castShadow = true;
    flowerInst.receiveShadow = true;
    bauhiniaPts.forEach(([x, z], idx) => {
      const sc = 0.82 + ((idx * 29) % 8) * 0.045;
      dummy.position.set(x, 5.1 * sc, z);
      dummy.rotation.set(0, ((idx * 41) % 360) * (Math.PI / 180), 0);
      dummy.scale.set(sc * 1.04, sc * 0.9, sc * 0.96);
      dummy.updateMatrix();
      flowerInst.setMatrixAt(idx, dummy.matrix);
    });
    root.add(flowerInst);
    leaves.attach(flowerInst);
  }

  // 所有乔木底部柔和环境光遮蔽接触暗影圆盘（让每棵树稳稳扎根大地！）
  const allGroundShadowTrees = [...banyanPts, ...bauhiniaPts, ...kapokPts, ...palmPts];
  if (allGroundShadowTrees.length > 0) {
    const aoGeo = new THREE.PlaneGeometry(7.2, 7.2);
    aoGeo.rotateX(-Math.PI / 2);
    const aoInst = new THREE.InstancedMesh(aoGeo, pbr.treeShadowAo, allGroundShadowTrees.length);
    allGroundShadowTrees.forEach(([x, z], idx) => {
      const sc = 0.85 + (idx % 5) * 0.1;
      dummy.position.set(x, 0.035, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sc, 1, sc);
      dummy.updateMatrix();
      aoInst.setMatrixAt(idx, dummy.matrix);
    });
    root.add(aoInst);
  }

  // Instanced 校道两侧连续修剪灌木绿篱带
  if (hedgeSegPts.length > 0) {
    const hedgeGeo = new THREE.BoxGeometry(0.92, 0.62, 11.5);
    hedgeGeo.translate(0, 0.32, 0);
    const hedges = new THREE.InstancedMesh(hedgeGeo, pbr.hedgeFoliage, hedgeSegPts.length);
    hedges.castShadow = true;
    hedges.receiveShadow = true;
    hedgeSegPts.forEach(([x, z, rot], idx) => {
      dummy.position.set(x, 0.04, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 0.9 + (idx % 3) * 0.1, 1);
      dummy.updateMatrix();
      hedges.setMatrixAt(idx, dummy.matrix);
    });
    root.add(hedges);
  }

  // Instanced 行道树花岗岩树池石框 + 树穴深褐种植土
  if (treePitPts.length > 0) {
    const pitOuter = new THREE.BoxGeometry(1.85, 0.22, 1.85);
    pitOuter.translate(0, 0.11, 0);
    const pits = new THREE.InstancedMesh(pitOuter, pbr.curbGranite, treePitPts.length);
    const soilGeo = new THREE.BoxGeometry(1.38, 0.24, 1.38);
    soilGeo.translate(0, 0.12, 0);
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x453528, roughness: 0.96 });
    const soils = new THREE.InstancedMesh(soilGeo, soilMat, treePitPts.length);
    pits.receiveShadow = true;
    treePitPts.forEach(([x, z], idx) => {
      dummy.position.set(x, 0.02, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pits.setMatrixAt(idx, dummy.matrix);
      soils.setMatrixAt(idx, dummy.matrix);
    });
    root.add(pits, soils);
  }

  // Instanced 大王椰礼仪树列
  if (palmPts.length > 0) {
    const palmGeos = createRoyalPalmGeo();
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x9b958a, roughness: 0.86 });
    const palmFrondMat = new THREE.MeshStandardMaterial({ color: 0x3b6032, roughness: 0.82,side:THREE.DoubleSide });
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

  // Instanced 校园路灯 (约高8.2m + 花岗岩灯柱基础底座)
  if (lampPts.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.16, 8.2, 6);
    poleGeo.translate(0, 4.1, 0);
    const armGeo = new THREE.BoxGeometry(1.6, 0.12, 0.16);
    armGeo.translate(-0.7, 8.15, 0);
    const fullPole = mergeGeometries([poleGeo, armGeo], false)!;
    const headGeo = new THREE.BoxGeometry(0.65, 0.14, 0.32);
    headGeo.translate(-1.35, 8.05, 0);
    const plinthGeo = new THREE.BoxGeometry(0.48, 0.26, 0.48);
    plinthGeo.translate(0, 0.13, 0);

    const poles = new THREE.InstancedMesh(fullPole, pbr.structuralSteelDark, lampPts.length);
    const heads = new THREE.InstancedMesh(headGeo, pbr.streetLampEmissive, lampPts.length);
    const plinths = new THREE.InstancedMesh(plinthGeo, pbr.graniteWarm, lampPts.length);
    lampPts.forEach(([x, z, rot], idx) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);
      heads.setMatrixAt(idx, dummy.matrix);
      plinths.setMatrixAt(idx, dummy.matrix);
    });
    root.add(poles, heads, plinths);
  }

  // Instanced 校道林荫休息长椅 + 长椅下方独立砖石休憩小铺地
  if (benchPts.length > 0) {
    const seat = new THREE.BoxGeometry(1.85, 0.1, 0.48);
    seat.translate(0, 0.48, 0);
    const back = new THREE.BoxGeometry(1.85, 0.38, 0.08);
    back.translate(0, 0.72, -0.2);
    const leg1 = new THREE.BoxGeometry(0.1, 0.46, 0.44);
    leg1.translate(-0.75, 0.23, 0);
    const leg2 = new THREE.BoxGeometry(0.1, 0.46, 0.44);
    leg2.translate(0.75, 0.23, 0);
    const benchWoodGeo = mergeGeometries([seat, back, leg1, leg2], false)!;
    const benches = new THREE.InstancedMesh(benchWoodGeo, pbr.teakTimber, benchPts.length);
    const benchPadGeo = new THREE.BoxGeometry(2.55, 0.08, 1.35);
    benchPadGeo.translate(0, 0.04, 0.12);
    const benchPads = new THREE.InstancedMesh(benchPadGeo, pbr.warmSandstonePlaza, benchPts.length);
    benches.castShadow = true;
    benchPads.receiveShadow = true;
    benchPts.forEach(([x, z, rot], idx) => {
      dummy.position.set(x, 0.14, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      benches.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(x, 0.1, z);
      dummy.updateMatrix();
      benchPads.setMatrixAt(idx, dummy.matrix);
    });
    root.add(benches, benchPads);
  }

  // Instanced 双桶分类环保果皮箱（可回收蓝色 + 其他垃圾墨绿 + 金属防雨遮顶）
  if (trashBinPts.length > 0) {
    const binLeft = new THREE.BoxGeometry(0.36, 0.78, 0.34);
    binLeft.translate(-0.21, 0.42, 0);
    const binRight = new THREE.BoxGeometry(0.36, 0.78, 0.34);
    binRight.translate(0.21, 0.42, 0);
    const binCap = new THREE.BoxGeometry(0.92, 0.08, 0.44);
    binCap.translate(0, 0.92, 0);
    const binMat = new THREE.MeshStandardMaterial({ color: 0x2c5e43, roughness: 0.55 });
    const binsL = new THREE.InstancedMesh(binLeft, binMat, trashBinPts.length);
    const binsR = new THREE.InstancedMesh(
      binRight,
      new THREE.MeshStandardMaterial({ color: 0x225484, roughness: 0.55 }),
      trashBinPts.length
    );
    const caps = new THREE.InstancedMesh(binCap, pbr.structuralSteelDark, trashBinPts.length);
    trashBinPts.forEach(([x, z, rot], idx) => {
      dummy.position.set(x, 0.12, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      binsL.setMatrixAt(idx, dummy.matrix);
      binsR.setMatrixAt(idx, dummy.matrix);
      caps.setMatrixAt(idx, dummy.matrix);
    });
    root.add(binsL, binsR, caps);
  }

  // 4. 校园文化与社团招新玻璃宣传栏（布设于图书馆广场、文清楼前、理南格物路、广大商中口、兰苑广大路）
  const bulletinConfigs: Array<[number, number, number, string, string, string]> = [
    [-26, 78, 0.046, '博学笃行 · 与时俱进', '广州大学高水平大学建设成果展 · 学术讲座预告', '#7a2022'],
    [122, 326, 0.046, '广大青年 · 百团大战社团文化节', '文清楼 & 文新楼教学区校园文化公告栏', '#1e3a5f'],
    [-175, 108, 1.61, '理学与天文科普专栏', '理科北楼天文台开放夜 · 挑战杯科技创新竞赛', '#1d4e68'],
    [164, -56, 0.34, '生活区一站式学生社区公告', '心理健康教育 · 医保门诊指南 · 垃圾分类倡议', '#245c48'],
    [542, -166, 0.34, '舌尖上的广大 · 后勤饮食服务栏', '兰苑 · 菊苑 · 梅苑 · 竹苑四季新品菜式公示', '#8a3b2c']
  ];
  for (const [bx, bz, ry, title, sub, hex] of bulletinConfigs) {
    const board = buildCampusBulletinBoard(title, sub, hex, pbr);
    board.position.set(bx, 0.1, bz);
    board.rotation.y = ry;
    root.add(board);
  }

  // 5. 共享单车划线停放区（升级带车把与车轮剪影的写实单车排阵）
  const meituanMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.42, metalness: 0.32 });
  const helloMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.42, metalness: 0.32 });
  const didiMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.42, metalness: 0.32 });
  const bikeTireMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.85 });
  const bikeLineMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

  for (const [bx, bz, rot] of bikeBayPts) {
    const bay = new THREE.Group();
    bay.position.set(bx, 0.14, bz);
    bay.rotation.y = rot;
    // 单车停放点下方独立硬质地砖港湾铺装（告别共享单车停在草地上的不真实感）
    const bikePavingPad = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.07, 2.8), pbr.granitePlaza);
    bikePavingPad.position.y = -0.025;
    bikePavingPad.receiveShadow = true;
    bay.add(bikePavingPad);

    const lineFrame = new THREE.Mesh(new THREE.RingGeometry(3.6, 3.76, 4), bikeLineMat);
    lineFrame.rotation.x = -Math.PI / 2;
    lineFrame.rotation.z = Math.PI / 4;
    lineFrame.scale.set(2.3, 0.65, 1);
    lineFrame.position.y = 0.015;
    bay.add(lineFrame);

    for (let i = -5; i <= 5; i++) {
      if ((i + Math.round(bx)) % 7 === 0) continue; // 自然留出个别已被骑走的空车位，更真实！
      const frameMat = i % 3 === 0 ? meituanMat : i % 3 === 1 || i % 3 === -2 ? helloMat : didiMat;
      const bikeG = new THREE.Group();
      bikeG.position.set(i * 0.74, 0, ((i * 13) % 3) * 0.06);
      bikeG.rotation.y = (((i * 19) % 5) - 2) * 0.04;

      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 1.15), frameMat);
      frame.position.y = 0.52;
      frame.castShadow = true;
      bikeG.add(frame);

      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.08), pbr.structuralSteelDark);
      handle.position.set(0, 0.96, 0.46);
      bikeG.add(handle);

      for (const wz of [-0.55, 0.55]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 10), bikeTireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(0, 0.32, wz);
        bikeG.add(wheel);
      }
      bay.add(bikeG);
    }
    root.add(bay);
  }
  // Sedge and grass patches at the edge of the planting strip, never
  // across a road, on the bridge or on the open water.
  const blades:THREE.BufferGeometry[]=[];
  for(let i=0;i<18;i++){
    const b=new THREE.ConeGeometry(.034,.29+rand()*.59,3);
    b.translate(0,.24,0);b.rotateZ(rand()-.5);b.rotateY(rand()*6.28);
    b.translate(rand()*.54-.27,0,rand()*.54-.27);blades.push(b);
  }
  const patches=new THREE.InstancedMesh(mergeGeometries(blades,false)!,
    new THREE.MeshLambertMaterial({color:0x90a867}),1200);
  let count=0;
  for(let j=0;j<2200 && count<1200;j++){
    const i=Math.floor(rand()*shore.length);
    const [ax,az]=shore[i],[bx,bz]=shore[(i+1)%shore.length];
    const t=rand(),len=Math.hypot(bx-ax,bz-az);
    const off=(rand()>.5?1:-1)*(.9+rand()*2.8)/len;
    const x=ax+(bx-ax)*t+(bz-az)*off,z=az+(bz-az)*t-(bx-ax)*off;
    if(isInWaterOrPlaza(x,z)||isOnAnyCarriageway(x,z,.9))continue;
    dummy.position.set(x,.04,z);dummy.rotation.set(0,rand()*6,0);
    dummy.scale.set(1,.53+rand()*.85,1);dummy.updateMatrix();
    patches.setMatrixAt(count,dummy.matrix);
    patches.setColorAt(count++,new THREE.Color().setScalar(.42+rand()*.64));
  }
  patches.count=count;patches.receiveShadow=true;root.add(patches);
  if (courtyardCanopies.length) {
    const batch = new THREE.InstancedMesh(courtyardCanopies[0].geometry, canopyMat, courtyardCanopies.length);
    courtyardCanopies.forEach((tree,i) => batch.setMatrixAt(i,tree.matrixWorld));
    leaves.attach(batch);
  }
  return leaves.update;
}
