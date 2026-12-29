import { type Material, type Mesh, type Object3D, Texture } from 'three';

/** Takes something out of the scene and frees all it put on the graphics card. */
export function disposeAll(object: Object3D): void {
  object.removeFromParent();
  object.traverse((part) => {
    if (!('geometry' in part)) return;
    const mesh = part as Mesh;
    mesh.geometry.dispose();
    for (const material of [mesh.material].flat()) disposeMaterial(material);
    if ('dispose' in mesh && typeof mesh.dispose === 'function') mesh.dispose();
  });
}

function disposeMaterial(material: Material): void {
  for (const value of Object.values(material)) if (value instanceof Texture) value.dispose();
  if ('uniforms' in material) {
    for (const { value } of Object.values(material.uniforms as Record<string, { value: unknown }>)) {
      if (value instanceof Texture) value.dispose();
    }
  }
  material.dispose();
}
