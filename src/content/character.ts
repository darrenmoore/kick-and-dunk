import { checksFor, freeId } from './check.ts';
import { cfg } from './config.ts';
import { isTeam, teamIds } from './lookup.ts';

/** A coach shows how things are done, and is never in a match. */
export type Role = 'player' | 'keeper' | 'coach';

/** One player or coach, as saved in content/characters/<id>.json. Lengths in metres, colours as #rrggbb. */
export interface Character {
  version: 1;
  id: string;
  name: string;
  number: number;
  team: string;
  role: Role;
  /**
   * The style is a name from the hair registry in presentation; an unknown one draws the default. With `more`, it goes through those colours
   * as well, one after another across the head.
   */
  hair: { style: string; color: string; more?: string[] };
  skin: string;
  /** Names from the extras registry in presentation; unknown ones are not drawn. */
  extras: string[];
  body: { height: number; build: number; headSize: number };
}

/** Somebody who can be in a team. */
export type Player = Character & { role: Exclude<Role, 'coach'> };
export const isPlayer = (each: Character): each is Player => each.role !== 'coach';

const { fail, object, list, name, slug, color, within } = checksFor('Character');

// Pulled into range rather than refused, so changing a slider's limits never makes a player vanish.
function size(value: unknown, field: string, limit: { readonly min: number; readonly max: number }): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fail(field, 'a number');
  return Math.min(limit.max, Math.max(limit.min, value));
}

/** Checks anything loaded from a file or the server. Throws with the name of the first bad field. */
export function parseCharacter(value: unknown): Character {
  const c = object(value, 'file');
  const hair = object(c.hair, 'hair');
  const body = object(c.body, 'body');
  const limits = cfg('characters.limits');

  if (c.version !== 1) fail('version', '1');
  if (c.role !== 'player' && c.role !== 'keeper' && c.role !== 'coach') return fail('role', 'player, keeper or coach');
  if (typeof c.team !== 'string' || !isTeam(c.team)) return fail('team', teamIds().join(' or '));
  const number = within(c.number, 'number', limits.number);
  if (!Number.isInteger(number)) fail('number', 'a whole number');

  return {
    version: 1,
    id: slug(c.id, 'id'),
    name: name(c.name, 'name', limits.nameLength),
    number,
    team: c.team,
    role: c.role,
    hair: {
      style: slug(hair.style, 'hair style'),
      color: color(hair.color, 'hair colour'),
      ...(hair.more === undefined ? {} : { more: list(hair.more, 'more hair colours').map((each) => color(each, 'more hair colours')) }),
    },
    skin: color(c.skin, 'skin'),
    extras: list(c.extras, 'extras').map((extra) => slug(extra, 'extras')),
    body: {
      height: size(body.height, 'height', limits.height),
      build: size(body.build, 'build', limits.build),
      headSize: size(body.headSize, 'head size', limits.headSize),
    },
  };
}

export const newCharacter = (): Character => parseCharacter(cfg('characters.new'));

export const characterId = (name: string, taken: readonly string[]) => freeId(name, taken, 'player');
