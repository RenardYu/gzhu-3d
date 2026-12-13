import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Keep LOD branches, picking IDs and moving parts independent. Never bake a
// vehicle or a swan into the paving just because they share a material.
export function batchCampus(root: THREE.Group, dynamic: Set<THREE.Object3D>, pickables: THREE.Object3D[]) {
  root.updateMatrixWorld(true);
  const batches = new Map<string, { parent: THREE.Object3D; meshes: THREE.Mesh[] }>();
  function visit(node: THREE.Object3D, parent: THREE.Object3D) {
    if (dynamic.has(node)) return;
    if (node instanceof THREE.LOD) {
      node.autoUpdate = false;
      for (const level of node.levels) visit(level.object, level.object);
      return;
    }
    for (const child of node.children) visit(child, parent);
    if (!(node instanceof THREE.Mesh) || node instanceof THREE.InstancedMesh ||
        node === parent || node.children.length || Array.isArray(node.material) ||
        node.material.transparent || node.userData.keep || !node.visible) return;
    const pos = node.matrixWorld.elements;
    const cell = parent === root ? [Math.round(pos[12]/180), Math.round(pos[14]/180)] : [];
    const key = [parent.id, node.material.id, node.userData.buildingId, ...cell,
      node.castShadow, node.receiveShadow, !!node.geometry.index,
      ...Object.keys(node.geometry.attributes).sort()].join('/');
    if (!batches.has(key)) batches.set(key, {parent, meshes: []});
    batches.get(key)!.meshes.push(node);
  }
  visit(root, root);
  const removed = new Set<THREE.Object3D>();
  for (const {parent, meshes} of batches.values()) {
    if (meshes.length < 2) continue;
    const inverse = parent.matrixWorld.clone().invert();
    const parts = meshes.map(m => m.geometry.clone().applyMatrix4(
      new THREE.Matrix4().multiplyMatrices(inverse, m.matrixWorld)));
    const geometry = mergeGeometries(parts, false);
    if (!geometry) continue;
    const first = meshes[0];
    const merged = new THREE.Mesh(geometry, first.material);
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    merged.userData = {...first.userData};
    parent.add(merged);
    if (merged.userData.buildingId) pickables.push(merged);
    for (const m of meshes) {
      removed.add(m);
      m.removeFromParent();
    }
  }
  const retained = pickables.filter(o => !removed.has(o));
  pickables.length = 0;
  pickables.push(...retained);
}
