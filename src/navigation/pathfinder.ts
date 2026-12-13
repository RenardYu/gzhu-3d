import * as THREE from 'three';
import {
  getBuildingEntryPoint,
  getNearestNavNodeId,
  NAV_EDGES,
  NAV_NODES,
  NavNode
} from '../data/roadNetwork';

export interface RouteSolution {
  fromBuildingId: string;
  toBuildingId: string;
  points: THREE.Vector3[];
  distanceMeters: number;
  walkMinutes: number;
  passesBoyaBridge: boolean;
}

const NODE_MAP = new Map<string, NavNode>(NAV_NODES.map((n) => [n.id, n]));
const ADJ = new Map<string, Array<{ to: string; cost: number }>>();

for (const n of NAV_NODES) {
  ADJ.set(n.id, []);
}
for (const [a, b] of NAV_EDGES) {
  const na = NODE_MAP.get(a);
  const nb = NODE_MAP.get(b);
  if (!na || !nb) continue;
  const dist = Math.hypot(na.x - nb.x, na.z - nb.z);
  ADJ.get(a)!.push({ to: b, cost: dist });
  ADJ.get(b)!.push({ to: a, cost: dist });
}

/**
 * 基于真实校园道路节点的 A* 最短步行路线规划（自动识别是否跨越博雅桥、菊兰步桥或跨中环天桥并贴合桥面高程）
 */
export function computeCampusRoute(fromBuildingId: string, toBuildingId: string): RouteSolution | null {
  const startEntry = getBuildingEntryPoint(fromBuildingId);
  const endEntry = getBuildingEntryPoint(toBuildingId);
  if (!startEntry || !endEntry) return null;

  const startNodeId = getNearestNavNodeId(startEntry.x, startEntry.z);
  const goalNodeId = getNearestNavNodeId(endEntry.x, endEntry.z);
  const goalNode = NODE_MAP.get(goalNodeId)!;

  const open = new Set<string>([startNodeId]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startNodeId, 0]]);
  const fScore = new Map<string, number>([
    [
      startNodeId,
      Math.hypot(NODE_MAP.get(startNodeId)!.x - goalNode.x, NODE_MAP.get(startNodeId)!.z - goalNode.z)
    ]
  ]);

  while (open.size > 0) {
    let current = '';
    let bestF = Infinity;
    for (const id of open) {
      const f = fScore.get(id) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        current = id;
      }
    }

    if (current === goalNodeId) break;
    open.delete(current);

    for (const edge of ADJ.get(current) ?? []) {
      const tentativeG = (gScore.get(current) ?? Infinity) + edge.cost;
      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        cameFrom.set(edge.to, current);
        gScore.set(edge.to, tentativeG);
        const targetN = NODE_MAP.get(edge.to)!;
        fScore.set(edge.to, tentativeG + Math.hypot(targetN.x - goalNode.x, targetN.z - goalNode.z));
        open.add(edge.to);
      }
    }
  }

  const nodeChain: string[] = [goalNodeId];
  let cur = goalNodeId;
  while (cameFrom.has(cur)) {
    cur = cameFrom.get(cur)!;
    nodeChain.unshift(cur);
  }

  const pts: THREE.Vector3[] = [new THREE.Vector3(startEntry.x, 0.55, startEntry.z)];
  let passesBoya = false;

  for (let i = 0; i < nodeChain.length; i++) {
    const nid = nodeChain[i];
    const n = NODE_MAP.get(nid)!;
    const prevId = i > 0 ? nodeChain[i - 1] : '';

    const isLakeBoya =
      (prevId === 'n_lake_east' && nid === 'n_boya_lake_west') ||
      (prevId === 'n_boya_lake_west' && nid === 'n_lake_east');
    const isJulanFootbridge =
      (prevId === 'n_juyuan2_creek_w' && nid === 'n_julan_bridge_e') ||
      (prevId === 'n_julan_bridge_e' && nid === 'n_juyuan2_creek_w');
    const isOverpass =
      (prevId === 'n_boya_sw' && nid === 'n_boya_ne') ||
      (prevId === 'n_boya_ne' && nid === 'n_boya_sw');
    const isEastBridge =
      (prevId === 'n_zhuyuan_gate' && nid === 'n_east_bridge_s') ||
      (prevId === 'n_east_bridge_s' && nid === 'n_zhuyuan_gate');

    if (isLakeBoya) {
      passesBoya = true;
      const prevN = NODE_MAP.get(prevId)!;
      pts.push(new THREE.Vector3((prevN.x + n.x) * 0.5, 2.05, (prevN.z + n.z) * 0.5));
    } else if (isJulanFootbridge) {
      const prevN = NODE_MAP.get(prevId)!;
      pts.push(new THREE.Vector3((prevN.x + n.x) * 0.5, 1.68, (prevN.z + n.z) * 0.5));
    } else if (isOverpass || isEastBridge) {
      if (isOverpass) passesBoya = true;
      const prevN = NODE_MAP.get(prevId)!;
      pts.push(new THREE.Vector3((prevN.x + n.x) * 0.5, 7.1, (prevN.z + n.z) * 0.5));
    }
    pts.push(new THREE.Vector3(n.x, 0.55, n.z));
  }
  pts.push(new THREE.Vector3(endEntry.x, 0.55, endEntry.z));

  let totalDist = 0;
  for (let i = 1; i < pts.length; i++) {
    totalDist += pts[i].distanceTo(pts[i - 1]);
  }

  return {
    fromBuildingId,
    toBuildingId,
    points: pts,
    distanceMeters: Math.round(totalDist),
    walkMinutes: Math.max(1, Math.round(totalDist / 78)),
    passesBoyaBridge: passesBoya
  };
}
