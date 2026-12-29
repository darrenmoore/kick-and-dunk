import { expect, it } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg } from '../../src/content/config.ts';
import { pieces, settingsFor } from '../../src/presentation/arena/registry.ts';

const arena = (id: string) => savedArenas().find((each) => each.id === id)!;
const hill = arena('blossom-hill');

it('plays exactly like the usual arena, so that the tour stays fair', () => {
  const plays = ({ pitch, walls, goal, hoop, floor, camera, elements }: typeof hill) =>
    ({ pitch, walls, goal, hoop, grip: floor.grip, bounce: floor.bounce, camera, elements });

  expect(plays(hill)).toEqual(plays(arena(cfg('arenas.default'))));
});

it('uses every setting it asks for, because one that is misspelt or out of range is dropped without a word', () => {
  for (const { piece, settings } of hill.scenery) {
    expect(settingsFor(pieces.scenery[piece]!.settings, settings), piece).toMatchObject(settings);
  }
});
