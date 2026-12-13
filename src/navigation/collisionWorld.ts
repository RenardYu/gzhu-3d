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

const HEYIWEI_LIVING_COLLISION_PTS: Array<[number, number]> = [
  [555, -422],
  [492, -382],
  [442, -342],
  [405, -304],
  [384, -272],
  [374, -228],
  [348, -184],
  [295, -162],
  [215, -152],
  [124, -142],
  [42, -136]
];

const HEYIWEI_WEST_COLLISION_PTS: Array<[number, number]> = [
  [-138, -8],
  [-164, -10],
  [-218, -28],
  [-272, -48],
  [-332, -64],
  [-402, -64],
  [-482, -66]
];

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
  private colliders: OrientedCollider[] = [];

  public clear() {
    this.colliders = [];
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
    let groundY = 0;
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
    if (rz < -535) rx = -535;
    if (rz > 488) rz = 488;

    // 至善湖水岸防落水保护（开放博雅桥跨湖通道与北涵桥）
    const lakeDx = (rx + 109) / 37;
    const lakeDz = (rz + 37) / 66;
    const onBoyaLakeBridge = rz >= -25.5 && rz <= -15.5 && rx >= -132 && rx <= -68;
    if (!onBoyaLakeBridge && !onWalkableBridge && lakeDx * lakeDx + lakeDz * lakeDz < 0.88) {
      rx = prevX;
      rz = prevZ;
    }

    // 合益围涌溪岸防落水保护（在菊兰步桥、菊兰北桥、门诊部桥、红棉路桥、格物路桥等可通行桥面处自动放行）
    if (!onWalkableBridge) {
      const dUp = distToPolyline(rx, rz, HEYIWEI_LIVING_COLLISION_PTS);
      const dWest = distToPolyline(rx, rz, HEYIWEI_WEST_COLLISION_PTS);
      if (dUp < 4.4 || dWest < 3.8) {
        rx = prevX;
        rz = prevZ;
      }
    }

    return { x: rx, z: rz, groundY };
  }
}
