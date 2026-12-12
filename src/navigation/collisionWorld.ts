export interface OrientedCollider {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  rotY: number;
  maxY: number;
  isWalkableDeck?: boolean; // 例如博雅桥桥面或图书馆二层大台阶平台，允许行人踏上行走
  deckMinY?: number;
}

/**
 * 轻量高性能 2.5D OBB 物理碰撞与地形/桥面高程采样系统
 * 支撑第一人称 1.70m 真实成年人视角在校园道路、广场、大台阶与博雅桥天桥上的重力行走与墙壁阻挡。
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

  /**
   * 解析玩家水平移动碰撞，并返回当前脚下真实地面/台阶/天桥高程 groundY
   */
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

    for (const col of this.colliders) {
      const dx = rx - col.cx;
      const dz = rz - col.cz;
      const cosR = Math.cos(-col.rotY);
      const sinR = Math.sin(-col.rotY);
      const lx = dx * cosR + dz * sinR;
      const lz = -dx * sinR + dz * cosR;

      if (col.isWalkableDeck) {
        if (Math.abs(lx) <= col.halfW && Math.abs(lz) <= col.halfD) {
          // 斜坡或天桥平坦桥面采样
          if (feetY >= (col.deckMinY ?? 0) - 1.2) {
            groundY = Math.max(groundY, col.maxY);
          }
        }
        continue;
      }

      // 若玩家处于建筑屋顶上方（如无人机切换），不阻挡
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

    // 校园外围边界保护（珠江岸堤防溺水阻挡）
    if (rx < -452) rx = -452;
    if (rx > 895) rx = 895;
    if (rz < -535) rz = -535;
    if (rz > 488) rz = 488;
    // 至善湖水岸防落水保护（保留博雅桥跨湖走廊 z ∈ [-25, -16] 可自由通行）
    const lakeDx = (rx + 109) / 37;
    const lakeDz = (rz + 37) / 66;
    const onBoyaLakeBridge = rz >= -25.5 && rz <= -15.5 && rx >= -132 && rx <= -68;
    if (!onBoyaLakeBridge && lakeDx * lakeDx + lakeDz * lakeDz < 0.88) {
      rx = prevX;
      rz = prevZ;
    }

    return { x: rx, z: rz, groundY };
  }
}
