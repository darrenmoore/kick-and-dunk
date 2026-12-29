import { expect, it } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg } from '../../src/content/config.ts';
import { pieces, settingsFor } from '../../src/presentation/arena/registry.ts';
import { EYE, lensOf } from '../../src/presentation/scenery/shared/diorama.ts';
import { buildCity } from '../../src/presentation/scenery/shared/metropolis.ts';

const arena = (id: string) => savedArenas().find((each) => each.id === id)!;
const skyline = arena('skyline-court');

it('plays exactly like the usual arena, so that the tour stays fair', () => {
  const plays = ({ pitch, walls, goal, hoop, floor, camera, elements }: typeof skyline) =>
    ({ pitch, walls, goal, hoop, grip: floor.grip, bounce: floor.bounce, camera, elements });

  expect(plays(skyline)).toEqual(plays(arena(cfg('arenas.default'))));
});

it('uses every setting it asks for, because one that is misspelt or out of range is dropped without a word', () => {
  for (const { piece, settings } of skyline.scenery) {
    expect(settingsFor(pieces.scenery[piece]!.settings, settings), piece).toMatchObject(settings);
  }
});

const inks = { brick: '#7c3048', stone: '#4d5a9c', glass: '#165a94', slate: '#2c3f7c', roof: '#2a3f80', lamp: '#ffd890', gold: '#ffc24a' };
const city = (low: boolean) => buildCity({ horizon: 2.99, zoom: 9 }, inks, low, 19).build().getAttribute('position');

it('builds a city light enough to draw behind ten players, and a lighter one on Low', () => {
  const [high, low] = [city(false).count / 3, city(true).count / 3];

  expect(high).toBeLessThan(24_000);
  expect(low).toBeLessThan(high * 0.9);
});

it('leaves the big screen free: nothing nearer reaches up in front of it', () => {
  const lens = lensOf(skyline);
  const defaults = pieces.scenery['big-screen']!.settings;
  const item = skyline.scenery.find(({ piece }) => piece === 'big-screen')!;
  const { across, up, wide, tall, away } = settingsFor(defaults, item.settings) as Record<string, number>;
  const at = buildCity(lens, inks, false, 19).build().getAttribute('position');
  // Its lowest part may hide behind roofs, and lamp posts are thin: what counts is where most of the city ends.
  const [left, right, middle] = [across! - wide! / 2, across! + wide! / 2, up! * lens.horizon];
  let inFront = 0;
  for (let i = 0; i < at.count; i++) {
    const distance = -at.getZ(i);
    const x = (at.getX(i) * lens.zoom) / distance;
    const y = lens.horizon + ((at.getY(i) - EYE) * lens.zoom) / distance;
    if (distance < away! && x > left && x < right && y > middle - tall! * 0.15) inFront++;
  }

  expect(inFront).toBe(0);
});

it('keeps the whole city on the far side of the fence, so nothing stands on the court', () => {
  const at = city(false);
  let nearest = -Infinity;
  for (let i = 0; i < at.count; i++) nearest = Math.max(nearest, at.getZ(i));

  expect(nearest).toBeLessThan(0);
});
