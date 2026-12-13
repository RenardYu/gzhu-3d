import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PbrMaterialLibrary } from '../materials/pbrLibrary';

const loader = new GLTFLoader();
const modelCache = new Map<string, Promise<THREE.Group>>();

/**
 * 为无 UV 的程序化 .glb 网格生成世界尺度三平面立方体投影 UV（Box Planar UV），
 * 使花岗岩干挂缝、陶土劈开砖、金属屋面板法线与粗糙度贴图在 GLB 地标上呈现统一尺度的纹理。
 */
function ensureArchitecturalBoxUvs(geo: THREE.BufferGeometry, tileMeters = 12.0) {
  if (geo.attributes.uv) return;
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  if (!pos || !norm) return;

  const uvs = new Float32Array(pos.count * 2);
  const inv = 1.0 / tileMeters;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x * inv;
      uvs[i * 2 + 1] = z * inv;
    } else if (nx >= nz) {
      uvs[i * 2] = z * inv;
      uvs[i * 2 + 1] = y * inv;
    } else {
      uvs[i * 2] = x * inv;
      uvs[i * 2 + 1] = y * inv;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function resolveGlbPbrMaterial(matName: string, pbr: PbrMaterialLibrary): THREE.Material | null {
  const n = matName.toLowerCase();
  if (n.includes('library_glass')) return pbr.readingRoomGlass;
  if (n.includes('glass')) {
    if (n.includes('rail')) return pbr.balconyGlass;
    if (n.includes('warm') || n.includes('lobby')) return pbr.lobbyWarmGlass;
    return pbr.curtainGlassCoated;
  }
  if (n.includes('bougainvillea')) return pbr.bougainvilleaFlower;
  if (n.includes('hedge') || n.includes('planter_green')) return pbr.hedgeFoliage;
  if (n.includes('lawn') || n.includes('grass')) return pbr.roofGardenLawn;
  if (n.includes('terracotta') || n.includes('redbrick')) return pbr.terracottaCladding;
  if (n.includes('crimson')) return pbr.crimsonCorridor;
  if (
    n.includes('silver') ||
    n.includes('sunshade') ||
    n.includes('shell_metal') ||
    n.includes('whitesteel') ||
    n.includes('aluminum')
  ) {
    return pbr.titaniumSilverRoof;
  }
  if (
    n.includes('darksteel') ||
    n.includes('truss') ||
    n.includes('diagrid') ||
    n.includes('bridge_column') ||
    n.includes('dark_stone') ||
    n.includes('mullion') ||
    n.includes('louver')
  ) {
    return pbr.structuralSteelDark;
  }
  if (
    n.includes('granite_warm') ||
    n.includes('podium') ||
    n.includes('granite_base') ||
    n.includes('deck_granite')
  ) {
    return pbr.graniteWarm;
  }
  if (
    n.includes('granite_light') ||
    n.includes('tower_granite') ||
    n.includes('wall_cladding') ||
    n.includes('stone_base') ||
    n.includes('marble')
  ) {
    return pbr.graniteLight;
  }
  return null;
}

/**
 * 异步加载并缓存独立 .glb 建筑模型，自动生成建筑尺度 UV 并绑定多通道 PBR 石材/陶砖/金属/镀膜玻璃材质
 */
export function loadCachedGlbAsset(url: string, pbr: PbrMaterialLibrary): Promise<THREE.Group> {
  if (!modelCache.has(url)) {
    const promise = new Promise<THREE.Group>((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          const group = gltf.scene;
          group.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              ensureArchitecturalBoxUvs(mesh.geometry, 14.0);
              const mat = mesh.material as THREE.MeshStandardMaterial;
              if (mat && mat.name) {
                const mapped = resolveGlbPbrMaterial(mat.name, pbr);
                if (mapped) {
                  mesh.material = mapped;
                }
              }
            }
          });
          resolve(group);
        },
        undefined,
        (err) => reject(err)
      );
    });
    modelCache.set(url, promise);
  }
  return modelCache.get(url)!.then((proto) => proto.clone(true));
}

export function tagBuildingPickable(
  obj: THREE.Object3D,
  buildingId: string,
  pickableList: THREE.Object3D[]
) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.userData.buildingId = buildingId;
      pickableList.push(child);
    }
  });
}
