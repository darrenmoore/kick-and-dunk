import { expect, it } from 'vitest';
import type { Arena } from '../../src/content/arena.ts';
import { savedArenas } from '../../src/content/arena_files.ts';

const saved = (id: string): Arena => {
  const arena = savedArenas().find((each) => each.id === id);
  if (!arena) throw new Error(`No arena called ${id}`);
  return arena;
};

/** Everything about an arena that changes how a match goes. */
const howItPlays = ({ pitch, walls, goal, hoop, floor: { grip, bounce }, camera, elements }: Arena) =>
  ({ pitch, walls, goal, hoop, grip, bounce, camera, elements });

it('Carnival Bay plays exactly like Sunset City, so that the campaign stays fair', () => {
  expect(howItPlays(saved('carnival-bay'))).toEqual(howItPlays(saved('sunset-city')));
});

it('everything at Carnival Bay stands behind the fence or beyond the ends', () => {
  const { scenery, pitch, goal } = saved('carnival-bay');
  const onThePitch = scenery.flatMap(({ piece, places }) => places.map((place) => ({ piece, ...place })))
    .filter(({ x, z }) => z > 0 && Math.abs(x) < pitch.length / 2 + goal.depth);
  expect(onThePitch).toEqual([]);
});
