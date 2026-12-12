import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PbrMaterialLibrary } from '../materials/pbrLibrary';

const loader = new GLTFLoader();
const modelCache = new Map<string, Promise<THREE.Group>>();

/**
 * 异步加载并缓存独立 .glb 建筑模型，自动升级镀膜玻璃与 PBR 阴影属性，支持按区域非阻塞加载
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
              const mat = mesh.material as THREE.MeshStandardMaterial;
              if (mat && mat.name && mat.name.toLowerCase().includes('glass')) {
                mesh.material = mat.name.toLowerCase().includes('rail')
                  ? pbr.balconyGlass
                  : pbr.curtainGlassCoated;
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
