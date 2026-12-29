import { Group } from 'three';
import type { Arena } from '../../src/content/arena.ts';
import type { Character } from '../../src/content/character.ts';
import { formation, teamIds } from '../../src/content/lookup.ts';
import { createAnimator } from '../../src/presentation/animation/animator.ts';
import { createCharacterModel } from '../../src/presentation/characters/model.ts';
import { startingSpots } from '../../src/simulation/formation.ts';

const SIDES = ['left', 'right'] as const;

/** Two teams standing where they will be at kick-off. Someone plays twice if there are too few of them. */
export function createSquad(characters: readonly Character[], playersPerSide: number) {
  const object = new Group();
  const players = SIDES.flatMap((side, team) => {
    const members = characters.filter((character) => character.team === teamIds()[team]);
    const used = { player: 0, keeper: 0 };
    return formation(playersPerSide).flatMap(({ role }, spot) => {
      const position = role === 'keeper' ? 'keeper' : 'player';
      const able = members.filter((character) => character.role === position);
      const character = able[used[position]++ % able.length];
      if (!character) return [];
      const model = createCharacterModel(character);
      const animator = createAnimator(model.setPose);
      object.add(model.root);
      return [{ model, animator, side, spot }];
    });
  });
  // Started at different moments, or they would all breathe together.
  players.forEach(({ animator }, i) => animator.update(i * 0.37));

  return {
    object,
    placeIn(arena: Arena) {
      const spots = { left: startingSpots(arena, 'left', playersPerSide), right: startingSpots(arena, 'right', playersPerSide) };
      for (const { model: { root }, side, spot } of players) {
        const { x, z } = spots[side][spot] ?? { x: 0, z: 0 };
        root.position.set(x, 0, z);
        root.rotation.y = side === 'left' ? Math.PI / 2 : -Math.PI / 2;
      }
    },
    update: (seconds: number) => players.forEach(({ animator }) => animator.update(seconds)),
  };
}
