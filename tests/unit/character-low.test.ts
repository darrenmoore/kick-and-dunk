import { Box3, CustomBlending, Mesh, MeshBasicMaterial, MeshToonMaterial, type Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { savedCharacters } from '../../src/content/character_files.ts';
import { createAnimator } from '../../src/presentation/animation/animator.ts';
import { type CharacterModel, createCharacterModel } from '../../src/presentation/characters/model.ts';
import { createPersonMarks, createPlayerView } from '../../src/presentation/match/player.ts';
import { withoutScreen } from './no_screen.ts';

const meshesOf = (root: Object3D): Mesh[] => {
  const found: Mesh[] = [];
  root.traverse((each) => void (each instanceof Mesh && found.push(each)));
  return found;
};
const trianglesOf = (meshes: Mesh[]) => meshes.reduce((sum, { geometry }) => sum + (geometry.index?.count ?? geometry.getAttribute('position').count) / 3, 0);

/** The room that somebody takes up as they stand now, bones and all. */
function roomOf({ root }: CharacterModel): Box3 {
  root.updateMatrixWorld(true);
  const box = new Box3();
  const at = new Vector3();
  for (const mesh of meshesOf(root)) {
    const { count } = mesh.geometry.getAttribute('position');
    for (let i = 0; i < count; i++) box.expandByPoint(mesh.getVertexPosition(i, at).applyMatrix4(mesh.matrixWorld));
  }
  return box;
}

withoutScreen();

describe('a player on Low', () => {
  it.each(savedCharacters().map((each) => [each.id, each] as const))('is %s, in 2 meshes, in the same places', (_, character) => {
    const [high, low] = [createCharacterModel(character), createCharacterModel(character, 'low')];
    expect(meshesOf(low.root)).toHaveLength(2);
    expect(trianglesOf(meshesOf(low.root))).toBeLessThan(0.75 * trianglesOf(meshesOf(high.root)));
    for (const clip of ['run', 'cheer'] as const) {
      for (const model of [high, low]) {
        const animator = createAnimator(model.setPose);
        animator.play(clip);
        animator.update(0.4);
      }
      const [is, was] = [roomOf(low), roomOf(high)];
      // Rounder shapes reach a little further than ones with fewer sides.
      const most = 0.03 * character.body.height;
      for (const corner of ['min', 'max'] as const) expect(is[corner].distanceTo(was[corner]), `${clip} ${corner}`).toBeLessThan(most);
    }
    high.dispose();
    low.dispose();
  });
});

describe('somebody whom two people have played, in turn', () => {
  it.each(['high', 'low'] as const)('shows through others and never through their own arm, on %s', (quality) => {
    const [character] = savedCharacters();
    const view = createPlayerView(character!, 'me', 0, 'friend', quality);
    view.takeOff();
    view.putOn(createPersonMarks('Two', 1));
    const [shapes, body] = [[], []] as [Mesh[], Mesh[]];
    for (const mesh of meshesOf(view.object)) {
      const { material } = mesh;
      if (material instanceof MeshBasicMaterial && material.blending === CustomBlending) shapes.push(mesh);
      else if (material instanceof MeshToonMaterial) body.push(mesh);
    }
    expect(new Set(shapes.map(({ material }) => material)).size).toBe(2);
    // Whatever has the lower number is drawn first.
    expect(Math.max(...shapes.map(({ renderOrder }) => renderOrder))).toBeLessThan(Math.min(...body.map(({ renderOrder }) => renderOrder)));
    view.dispose();
  });
});
