import { type Arena, AT_THE_MIDDLE, type Item } from '../content/arena.ts';
import { savedArenas } from '../content/arena_files.ts';
import { cfg } from '../content/config.ts';

type Dressing = Readonly<Record<string, Item['settings']>>;

/**
 * The street court as the title and the end of a match show it: a darker floor, some scenery left out or in other colours,
 * and some added. `dressing` changes the colours of a few pieces once more, `light` is a share of the usual, and `floor` is for a
 * court in other colours, which tells two of them apart more than anything else.
 */
export function nightStreet({ dressing = {}, light = 1, floor }: { dressing?: Dressing; light?: number; floor?: readonly string[] } = {}): Arena {
  const { arena: wanted, floor: usualFloor, leaveOut, dressing: usual, add } = cfg('showcase.title');
  const arenas = savedArenas();
  const arena = arenas.find(({ id }) => id === wanted) ?? arenas[0];
  if (!arena) throw new Error('There is no arena in content/ to show players on');
  const dressed: Dressing = usual;
  const { skyStrength, sunStrength } = arena.light;
  return {
    ...arena,
    floor: { ...arena.floor, colors: [...(floor ?? usualFloor)] },
    light: { ...arena.light, skyStrength: skyStrength * light, sunStrength: sunStrength * light },
    scenery: [
      ...arena.scenery
        .filter(({ piece }) => !leaveOut.includes(piece))
        .map((item) => ({ ...item, settings: { ...item.settings, ...dressed[item.piece], ...dressing[item.piece] } })),
      ...add.map((item) => ({ ...item, places: item.places.map((place) => ({ ...AT_THE_MIDDLE, ...place })) })),
    ],
  };
}
