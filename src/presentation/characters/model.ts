import { type Group, Mesh, type Vector3 } from 'three';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { JOINTS, type Pose } from '../animation/pose.ts';
import { paintArtwork, PLAIN_UV } from './artwork.ts';
import { sculptBody } from './body.ts';
import { wornBy } from './extras.ts';
import type { FaceId } from './faces.ts';
import { createBrush, hairStyle } from './hair.ts';
import { sculptHead } from './head.ts';
import { lookOf, type Parts } from './look.ts';
import { takeMaterials } from './materials.ts';
import { Sculpt } from './shapes.ts';
import { createSkeleton, type Skeleton } from './skeleton.ts';

export interface CharacterModel {
  /** Origin between the feet, facing +Z. */
  root: Group;
  /** For finding where a hand or foot has got to. Poses overwrite how these are turned. */
  joints: Skeleton['joints'];
  setPose(pose: Pose): void;
  /** Costs nothing: every face is already in the player's one picture. */
  setFace(id: FaceId): void;
  /** Frees everything this model put on the graphics card. */
  dispose(): void;
}

/** One mesh per joint, plus its outline. Everything is drawn from code: there are no model files. */
export function createCharacterModel(character: Character): CharacterModel {
  const { height } = character.body;
  const { headRadius } = cfg('characters.proportions');
  const look = lookOf(character);
  const worn = wornBy(character.extras);
  const { root, hips, joints, setPose } = createSkeleton(character.body, Math.max(1, ...worn.map(({ hands }) => hands ?? 1)));

  const names = ['hips', ...JOINTS] as const;
  const parts = Object.fromEntries(names.map((name) => [name, new Sculpt(PLAIN_UV)])) as Parts;
  sculptBody(parts, look);
  sculptHead(parts.head, look);
  const press = (p: Vector3) => {
    for (const { hair } of worn) hair?.(p);
  };
  hairStyle(character.hair.style).build(createBrush(parts.head, press, look));
  for (const extra of worn) extra.build?.(parts, look);

  const artwork = paintArtwork(look, worn.flatMap(({ paint }) => paint ?? []));
  const materials = takeMaterials(artwork);
  const made: { dispose(): void }[] = [artwork];
  for (const name of names) {
    const geometry = name === 'head'
      ? parts.head.build(headRadius * height, [0, 0.93, 0])
      : parts[name].build(height);
    if (!geometry) continue;
    const mesh = new Mesh(geometry, materials.toon);
    mesh.castShadow = true;
    const parent = name === 'hips' ? hips : joints[name];
    parent.add(mesh, new Mesh(geometry, materials.outline));
    made.push(geometry);
  }

  let gone = false;
  return {
    root,
    joints,
    setPose,
    setFace: materials.setFace,
    dispose() {
      if (gone) return;
      gone = true;
      root.removeFromParent();
      materials.release();
      for (const item of made) item.dispose();
    },
  };
}
