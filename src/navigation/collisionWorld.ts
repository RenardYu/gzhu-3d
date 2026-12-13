import { galleryDeck, gallerySurface, galleryDistance, galleryEnds, stairRun } from '../data/cultureGallery';
import {upstream,outfall,inLake,boya,bridgeHeight,placements} from '../data/campusSurvey';

export interface OrientedCollider {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  rotY: number;
  maxY: number;
  isWalkableDeck?: boolean;
  deckMinY?: number;
}

function distToPolyline(px: number, pz: number, pts: Array<[number, number]>): number {
  let bestSq = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const vx = bx - ax;
    const vz = bz - az;
    const lenSq = vx * vx + vz * vz;
    let t = lenSq > 1e-4 ? ((px - ax) * vx + (pz - az) * vz) / lenSq : 0;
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
 * 轻量高性能 2.5D OBB 物理碰撞与地形/桥面高程采样系统
 * 支撑第一人称 1.70m 真实成年人视角在校园道路、广场、博雅桥、菊兰步桥与过街天桥上的重力行走与水岸阻挡。
 */
export class CollisionWorld {
  readonly colliders: OrientedCollider[] = [];

  public clear() {
    this.colliders.length = 0;
  }

  public addBoxCollider(
    cx: number,
    cz: number,
    width: number,
    depth: number,
    rotY = 0,
    maxY = 25,
    isWalkableDeck = false,
    deckMinY = 0
  ) {
    this.colliders.push({
      cx,
      cz,
      halfW: width * 0.5,
      halfD: depth * 0.5,
      rotY,
      maxY,
      isWalkableDeck,
      deckMinY
    });
  }

  public resolvePlayerMovement(
    prevX: number,
    prevZ: number,
    nextX: number,
    nextZ: number,
    feetY: number,
    radius = 0.55
  ): { x: number; z: number; groundY: number } {
    let rx = nextX;
    let rz = nextZ;
    let groundY = .1;
    let onWalkableBridge = false;

    for (const col of this.colliders) {
      const dx = rx - col.cx;
      const dz = rz - col.cz;
      const cosR = Math.cos(-col.rotY);
      const sinR = Math.sin(-col.rotY);
      const lx = dx * cosR + dz * sinR;
      const lz = -dx * sinR + dz * cosR;

      if (col.isWalkableDeck) {
        if (Math.abs(lx) <= col.halfW && Math.abs(lz) <= col.halfD) {
          if (feetY >= (col.deckMinY ?? 0) - 1.2) {
            groundY = Math.max(groundY, col.maxY);
            onWalkableBridge = true;
          }
        }
        continue;
      }

      if (feetY > col.maxY + 0.2) continue;

      const exW = col.halfW + radius;
      const exD = col.halfD + radius;
      if (Math.abs(lx) < exW && Math.abs(lz) < exD) {
        const penX = exW - Math.abs(lx);
        const penZ = exD - Math.abs(lz);
        let pushLx = lx;
        let pushLz = lz;
        if (penX < penZ) {
          pushLx = lx >= 0 ? exW : -exW;
        } else {
          pushLz = lz >= 0 ? exD : -exD;
        }
        const invCos = Math.cos(col.rotY);
        const invSin = Math.sin(col.rotY);
        rx = col.cx + pushLx * invCos + pushLz * invSin;
        rz = col.cz - pushLx * invSin + pushLz * invCos;
      }
    }

    if (rx < -452) rx = -452;
    if (rx > 895) rx = 895;
    if (rz < -630) rz = -630;
    if (rz > 488) rz = 488;

    // Walk across the same profiles used for the mesh and route line.
    // The upper deck does not attract pedestrians walking underneath it.
    // Keep the player inside the rails even when rounding a bend.
    const high = feetY >= galleryDeck-1;
    if (high && gallerySurface(prevX,prevZ,feetY) === galleryDeck &&
        galleryDistance(rx,rz,4) > 2.74 && galleryDistance(rx,rz,4) > galleryDistance(prevX,prevZ,4)) {
      const leaving = galleryEnds.some(([ex,ez])=>rx>=ex && Math.abs(rz-ez)<2.4);
      if (!leaving) {rx=prevX;rz=prevZ;}
    }
    for(const [ex,ez] of galleryEnds){
      if(rx<ex || rx>ex+stairRun || Math.abs(rz-ez)>3.2)continue;
      if(prevX<=ex && high && Math.abs(rz-ez)>2.35){
        rx=prevX;rz=prevZ;
        continue;
      }
      if(Math.abs(prevZ-ez)<2.65 && prevX>ex && prevX<ex+stairRun) {
        rz = ez + Math.min(2.35,Math.max(-2.35,rz-ez));
      } else if(rx<ex+stairRun-.5 && (Math.abs(prevZ-ez)>=2.65 || (prevX<=ex && !high))) {
        rx=prevX;rz=prevZ;
      }
    }
    const deck = surfaceY(rx,rz,feetY);
    if (deck !== null) groundY = Math.max(groundY, deck);
    else if (!onWalkableBridge && waterAt(rx,rz)) {
      rx=prevX;
      rz=prevZ;
      groundY=surfaceY(rx,rz) ?? .1;
    }
    for (const id of overpasses) {
      const [x,z,rotation]=placements[id];
      const u=(rx-x)*Math.cos(rotation)-(rz-z)*Math.sin(rotation);
      const v=(rx-x)*Math.sin(rotation)+(rz-z)*Math.cos(rotation);
      const height=stairHeight(id,u,v);
      if(height!==null && feetY>height-1) groundY=Math.max(groundY,height);
    }
    return { x:rx,z:rz,groundY };
  }
}

export const overpasses=['zhonghuan-overpass','east-zhonghuan-overpass'];
export function stairHeight(id:string,u:number,v:number) {
  const east=id===overpasses[1], end=east?21:22;
  if (Math.abs(v)>end || Math.abs(u)>6 || u*v<0) return null;
  if (Math.abs(v)>=7.5 && Math.abs(v)<=9.5) return 6.45;
  if(Math.abs(u)<2.8 || Math.abs(v)<9.5) return null;
  return .15+6.3*(end-Math.abs(v))/(end-9.5);
}

export function waterAt(x:number,z:number) {
  return inLake(x,z) || distToPolyline(x,z,upstream)<5.5 || distToPolyline(x,z,outfall)<4.6;
}

export function surfaceY(x:number,z:number,feetY=0) {
  const gallery=gallerySurface(x,z,feetY);
  if(gallery!==null)return gallery;
  if (Math.abs(z-boya.z)<2.3 && x>=boya.west-3.1 && x<=boya.east+3.1){
    const run=Math.max(boya.west-x,x-boya.east,0);
    if(run>0)return .76-.135*Math.min(4,Math.floor(run/.62));
    return bridgeHeight((x-boya.west)/(boya.east-boya.west));
  }
  if (Math.hypot(x+143,z+17)<7.2) return 1.08;
  if (Math.abs(x+143)<1.65 && z>=-12 && z<=-5) return .79;
  if (Math.abs(x)<=19.6 && z<48 && z>=16.5)
    return Math.min(4.82,.22+Math.max(0,47.6-z)*.31);
  const u=(x-404)*Math.cos(.65)+(z+220)*Math.sin(.65);
  const v=-(x-404)*Math.sin(.65)+(z+220)*Math.cos(.65);
  if (Math.abs(u)<13 && Math.abs(v)<2.15){
    if(Math.abs(u)>11)return .78-.28*(Math.abs(u)-11);
    return .78+.86*Math.max(0,Math.cos(Math.PI*u/22));
  }
  return null;
}
