import { Color } from 'three';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { team } from '../../content/lookup.ts';
import type { JointName } from '../animation/pose.ts';
import type { Sculpt } from './shapes.ts';
import { contrast } from './shapes.ts';

/** Everything the parts of one player need to know about them. */
export interface Look {
  number: number;
  build: number;
  /** How thick arms and legs are. They grow less than the body does. */
  girth: number;
  skin: Color;
  hair: Color;
  shirt: Color;
  shorts: Color;
  socks: Color;
  trim: Color;
  digits: Color;
  shoes: Color;
  soles: Color;
  /** Laces, toe cap and the line above the sole. */
  laces: Color;
  /** Caps, bands and hair ties. */
  accent: Color;
  gloves: Color;
  eyes: Color;
  /** How thick the eyebrows are, in degrees of the face. */
  brow: number;
}

/** The mesh being made for each joint, in body heights. The head's is in head radii about its middle. */
export type Parts = Record<JointName | 'hips', Sculpt>;

export const sides = [['left', 1], ['right', -1]] as const;

export function lookOf(character: Character): Look {
  const kit = team(character.team)[character.role];
  const { build } = character.body;
  const soles = new Color(cfg('characters.look.soles'));
  const { usual, withHair } = cfg('characters.look.face.eyes');
  const eyes: Readonly<Record<string, string>> = withHair;
  const accent = character.role === 'keeper' ? kit.shorts : kit.shirt;
  return {
    number: character.number,
    build,
    girth: 1 + (build - 1) * 0.75,
    skin: new Color(character.skin),
    hair: new Color(character.hair.color),
    shirt: new Color(kit.shirt),
    shorts: new Color(kit.shorts),
    socks: new Color(kit.socks),
    trim: new Color(kit.trim),
    digits: new Color(kit.number),
    shoes: new Color(kit.shoes),
    soles,
    laces: contrast(new Color(kit.shoes), soles, new Color(kit.shirt)),
    accent: new Color(accent),
    gloves: new Color(cfg('characters.look.gloves')),
    // From what is in the file already, so every saved player has eyes and brows that suit them.
    eyes: new Color(eyes[character.hair.color] ?? usual),
    brow: 4.5 + (build - 1) * 9,
  };
}
