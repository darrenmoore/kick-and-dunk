import {
  Bone, BufferGeometry, Float32BufferAttribute, type Group, type Material, Matrix4, Mesh, type Object3D, Skeleton as Bones, SkinnedMesh, Uint16BufferAttribute,
  type Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { JOINTS, type Pose } from '../animation/pose.ts';
import type { Quality } from '../arena/piece.ts';
import { paintArtwork, PLAIN_UV } from './artwork.ts';
import { sculptBody } from './body.ts';
import { wornBy } from './extras.ts';
import type { FaceId } from './faces.ts';
import { createBrush, hairStyle } from './hair.ts';
import { sculptHead } from './head.ts';
import { lookOf, type Parts } from './look.ts';
import { type Materials, takeMaterials } from './materials.ts';
import { Sculpt } from './shapes.ts';
import { createSkeleton, type Skeleton } from './skeleton.ts';

/** What hangs on one joint. */
export interface BodyPart { on: Object3D; geometry: BufferGeometry }

export interface CharacterModel {
  /** Origin between the feet, facing +Z. */
  root: Group;
  /** The body in pieces, for whoever draws it again somewhere else. */
  parts: readonly BodyPart[];
  /** Draws the whole body once more with this material, wherever it goes. */
  cover(material: Material): Mesh[];
  /** For finding where a hand or foot has got to. Poses overwrite how these are turned. */
  joints: Skeleton['joints'];
  setPose(pose: Pose): void;
  /** Costs nothing: every face is already in the player's one picture. */
  setFace(id: FaceId): void;
  /** Frees everything this model put on the graphics card. */
  dispose(): void;
}

/** How the pieces are put on the skeleton. Everything it makes is freed by `dispose()`. */
interface Body { meshes: readonly Mesh[]; cover(material: Material): Mesh[]; dispose(): void }

/** One mesh for each joint. */
function inPieces(parts: readonly BodyPart[], materials: Materials): Body {
  const meshes = parts.map(({ on, geometry }) => {
    const mesh = new Mesh(geometry, materials.toon);
    on.add(mesh, new Mesh(geometry, materials.outline));
    return mesh;
  });
  return {
    meshes,
    cover: (material) => meshes.map((mesh) => {
      const copy = new Mesh(mesh.geometry, material);
      mesh.add(copy);
      return copy;
    }),
    dispose() {},
  };
}

/**
 * All joints in one mesh, so that somebody is drawn in 3 goes and not in 39. Every point goes along with one joint only, so it looks the same.
 */
function inOnePiece(root: Group, parts: readonly BodyPart[], materials: Materials): Body {
  const whole = mergeGeometries(parts.map(({ geometry }, joint) => {
    const { count } = geometry.getAttribute('position');
    const part = geometry.clone();
    part.setAttribute('skinIndex', new Uint16BufferAttribute(Array.from({ length: count }, () => [joint, 0, 0, 0]).flat(), 4));
    part.setAttribute('skinWeight', new Float32BufferAttribute(Array.from({ length: count }, () => [1, 0, 0, 0]).flat(), 4));
    return part;
  }));
  const bones = new Bones(parts.map(({ on }) => {
    const bone = new Bone();
    on.add(bone);
    return bone;
  }), parts.map(() => new Matrix4()));
  const add = (material: Material, to: Object3D) => {
    const mesh = new SkinnedMesh(whole, material);
    mesh.bind(bones, new Matrix4());
    // Its size is only known for the pose that it had first.
    mesh.frustumCulled = false;
    to.add(mesh);
    return mesh;
  };
  const mesh = add(materials.toon, root);
  add(materials.outline, root);
  return {
    meshes: [mesh],
    cover: (material) => [add(material, mesh)],
    dispose() {
      whole.dispose();
      bones.dispose();
    },
  };
}

/**
 * Everything is drawn from code: there are no model files. On `low` it looks the same from the camera of a match, and costs the computer much less.
 */
export function createCharacterModel(character: Character, quality: Quality = 'high'): CharacterModel {
  const { height } = character.body;
  const { headRadius } = cfg('characters.proportions');
  const fine = quality === 'low' ? cfg('characters.lowDetail') : 1;
  const look = lookOf(character);
  const worn = wornBy(character.extras);
  const { root, hips, joints, setPose } = createSkeleton(character.body, Math.max(1, ...worn.map(({ hands }) => hands ?? 1)));

  const names = ['hips', ...JOINTS] as const;
  const parts = Object.fromEntries(names.map((name) => [name, new Sculpt(PLAIN_UV, fine)])) as Parts;
  sculptBody(parts, look);
  sculptHead(parts.head, look);
  const press = (p: Vector3) => {
    for (const { hair } of worn) hair?.(p);
  };
  hairStyle(character.hair.style).build(createBrush(parts.head, press, look));
  for (const extra of worn) extra.build?.(parts, look);

  const artwork = paintArtwork(look, worn.flatMap(({ paint }) => paint ?? []));
  const materials = takeMaterials(artwork, quality === 'low');
  const pieces = names.flatMap((name): BodyPart[] => {
    const geometry = name === 'head' ? parts.head.build(headRadius * height, [0, 0.93, 0]) : parts[name].build(height);
    return geometry ? [{ on: name === 'hips' ? hips : joints[name], geometry }] : [];
  });
  const body = quality === 'low' ? inOnePiece(root, pieces, materials) : inPieces(pieces, materials);
  for (const mesh of body.meshes) mesh.castShadow = true;

  let gone = false;
  return {
    root,
    joints,
    parts: pieces,
    cover: body.cover,
    setPose,
    setFace: materials.setFace,
    dispose() {
      if (gone) return;
      gone = true;
      root.removeFromParent();
      materials.release();
      artwork.dispose();
      body.dispose();
      for (const { geometry } of pieces) geometry.dispose();
    },
  };
}
