import {
  BackSide, type BufferGeometry, Color, Euler, Group, InstancedMesh, type Material, Matrix4, MeshBasicMaterial, Quaternion, Vector3,
} from 'three';

/** How far the dark line sticks out, as a share of the size. Good for round things. 0 is no line, for what lies on something else. */
const LINE = 1.07;

/**
 * Lots of the same thing, each somewhere else, in one draw and one more for the line round them, like the players have.
 * The script puts each in its place, which is fine for a hundred. For more, let the graphics card do it, as paper.ts does.
 */
export function createMany(geometry: BufferGeometry, material: Material, count: number, { line = LINE, shadows = false } = {}) {
  const things = new InstancedMesh(geometry, material, count);
  const lines = new InstancedMesh(geometry, new MeshBasicMaterial({ color: '#1a1230', side: BackSide }), count);
  lines.visible = line > 0;
  things.castShadow = shadows;
  things.frustumCulled = lines.frustumCulled = false;
  const matrix = new Matrix4();
  const at = new Vector3();
  const big = new Vector3();
  const euler = new Euler();
  const turned = new Quaternion();
  const ink = new Color();
  const white = new Color('#ffffff');
  for (let i = 0; i < count; i++) things.setColorAt(i, white);

  return {
    object: new Group().add(things, lines),
    count,
    /** `size` 0 hides one. Angles are in radians. */
    put(i: number, x: number, y: number, z: number, size: number, turn: { x?: number; y?: number; z?: number } = {}, tall = 1): void {
      turned.setFromEuler(euler.set(turn.x ?? 0, turn.y ?? 0, turn.z ?? 0));
      things.setMatrixAt(i, matrix.compose(at.set(x, y, z), turned, big.set(size, size * tall, size)));
      lines.setMatrixAt(i, matrix.scale(big.setScalar(line)));
    },
    tint(i: number, color: string): void {
      things.setColorAt(i, ink.set(color));
      if (things.instanceColor) things.instanceColor.needsUpdate = true;
    },
    /** After everything has been put in its place. */
    placed(): void {
      things.instanceMatrix.needsUpdate = lines.instanceMatrix.needsUpdate = true;
    },
  };
}
