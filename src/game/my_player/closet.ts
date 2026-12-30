import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { extraParts, wear, withoutAny, type WornPlace } from '../../presentation/characters/extras.ts';
import { hairStyles } from '../../presentation/characters/hair.ts';
import type { PortraitView } from '../../presentation/characters/portrait.ts';

/** One thing to try on: what she looks like with it, and whether that is how she is now. */
export interface Thing {
  id: string;
  name: string;
  /** Which part of her its picture shows. For her back, she turns round on the stand as well. */
  view: PortraitView;
  with(now: Character): Character;
  isOn(now: Character): boolean;
}

export interface Tab {
  id: string;
  label: string;
  things(): readonly Thing[];
}

const VIEW_OF: Readonly<Record<WornPlace, PortraitView>> = { hat: 'hat', eyes: 'face', face: 'face', neck: 'body', hands: 'body', back: 'back' };

/** Something to put on from the list in extras.ts, for each place that it can be worn in. The first card takes all of it off. */
const worn = (none: string, ...places: readonly [WornPlace, ...WornPlace[]]) => (): Thing[] => [
  {
    id: 'nothing', name: none, view: VIEW_OF[places[0]],
    with: (now) => ({ ...now, extras: withoutAny(now.extras, places) }),
    isOn: ({ extras }) => withoutAny(extras, places).length === extras.length,
  },
  ...places.flatMap((place) => Object.entries(extraParts).filter(([, part]) => part.worn === place).map(([id, { label }]): Thing => ({
    id, name: label, view: VIEW_OF[place],
    with: (now) => ({ ...now, extras: wear(now.extras, id) }),
    isOn: ({ extras }) => extras.includes(id),
  }))),
];

function styles(): Thing[] {
  return Object.entries(hairStyles).map(([style, { label }]) => ({
    id: style, name: label, view: 'head',
    with: (now) => ({ ...now, hair: { ...now.hair, style } }),
    isOn: ({ hair }) => hair.style === style,
  }));
}

const isSame = (one: string, two: string) => one.toLowerCase() === two.toLowerCase();

const skins = (): Thing[] => cfg('characters.swatches.skin').map((color) => ({
  id: `skin-${color.slice(1)}`, name: 'Skin', view: 'head', with: (now) => ({ ...now, skin: color }), isOn: (now) => isSame(now.skin, color),
}));

function hairColors(): Thing[] {
  const { hair, hairMixes, names } = cfg('characters.swatches');
  const called: Readonly<Record<string, string>> = names;
  return [
    ...hairMixes.map(({ name, color, more }): Thing => ({
      id: name, name: `${name} hair`, view: 'head',
      with: (now) => ({ ...now, hair: { style: now.hair.style, color, more: [...more] } }),
      isOn: (now) => now.hair.more?.join() === more.join(),
    })),
    ...hair.map((color): Thing => ({
      id: `hair-${color.slice(1)}`, name: `${called[color] ?? 'New'} hair`, view: 'head',
      with: (now) => ({ ...now, hair: { style: now.hair.style, color } }),
      isOn: (now) => !now.hair.more?.length && isSame(now.hair.color, color),
    })),
  ];
}

/** Everything there is to wear, on six tabs at the most. A new hair style, extra or colour is on its tab by itself. */
export const tabs: readonly Tab[] = [
  { id: 'hair', label: 'Hair', things: styles },
  { id: 'hats', label: 'Hats', things: worn('No hat', 'hat') },
  { id: 'faces', label: 'Faces', things: worn('Just my face', 'eyes', 'face') },
  { id: 'skin', label: 'Skin', things: skins },
  { id: 'hair-colors', label: 'Hair colours', things: hairColors },
  { id: 'hands-and-capes', label: 'Hands and capes', things: () => [...worn('Bare hands', 'hands')(), ...worn('No cape', 'back', 'neck')()] },
];
