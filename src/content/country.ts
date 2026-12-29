import { checksFor } from './check.ts';
import { cfg } from './config.ts';

/** The numbers that say how good a team is and what it likes to do, each from 0 to 1: see `means` in difficulty.json. */
export type SkillName = keyof ReturnType<typeof cfg<'difficulty.means'>>;

/** One place on the tour, as saved in content/tour/<id>.json. Which come after which is the list in tour.json. */
export interface Country {
  version: 1;
  id: string;
  name: string;
  /** The file in src/game/campaign/places/ that draws its flag, its little picture and what stands on the globe there. */
  flag: string;
  /** Where it is on a flat map of the world: 0, 0 is the top left corner and 1, 1 the bottom right one. */
  map: { x: number; y: number };
  arena: string;
  /** The team she plays, from teams.json, and the one of them who says hello. */
  team: string;
  captain: string;
  /** A match type. */
  match: string;
  /**
   * Only what differs. The rest comes from the difficulty of the kind of match, and from the style in difficulty.json that has the
   * same name as this country, if there is one.
   */
  skill: Partial<Record<SkillName, number>>;
  /** What winning teaches her. She hears nothing of it until the game has it: see src/game/campaign/later.ts. */
  move?: string;
  /** One more thing to do in the match, and what that teaches her. Waits in the same way. */
  gold?: { rule: string; move?: string; words: string };
  /** Winning here wins the whole tour, so there is a cup. */
  cup?: true;
  /** How wet the floor is when players pose there, from 0 to 1. In the sun it would be white with light. */
  shine: number;
  /**
   * Animations of the captain: what they do as they say hello, and the dance after she won. By name, from the animations. And the way they
   * like to celebrate, from src/game/ending/parties/. Without one there are fireworks.
   */
  shows: { hello: string; dance: string; party?: string };
  /** What the captain says, one short line each. */
  lines: { hello: string; won: string; lost: string };
}

const { fail, object, name, slug, within } = checksFor('Country');
const SHARE = { min: 0, max: 1 };

export function parseCountry(value: unknown): Country {
  const c = object(value, 'file');
  const { nameLength, lineLength } = cfg('tour.limits');
  const [map, shows, lines] = [object(c.map, 'map'), object(c.shows, 'shows'), object(c.lines, 'lines')];
  const skills = Object.keys(cfg('difficulty.means')) as SkillName[];
  const given = object(c.skill ?? {}, 'skill');
  for (const each of Object.keys(given)) if (!skills.some((skill) => skill === each)) fail(`skill "${each}"`, `one of ${skills.join(', ')}`);
  if (c.version !== 1) fail('version', '1');
  if (c.cup !== undefined && c.cup !== true) fail('cup', 'true or left out');

  const country: Country = {
    version: 1,
    id: slug(c.id, 'id'),
    name: name(c.name, 'name', nameLength),
    flag: slug(c.flag, 'flag'),
    map: { x: within(map.x, 'map x', SHARE), y: within(map.y, 'map y', SHARE) },
    arena: slug(c.arena, 'arena'),
    team: slug(c.team, 'team'),
    captain: slug(c.captain, 'captain'),
    match: slug(c.match, 'match'),
    shine: within(c.shine ?? 1, 'shine', SHARE),
    skill: Object.fromEntries(Object.entries(given).map(([each, share]) => [each, within(share, `skill ${each}`, SHARE)])),
    shows: { hello: name(shows.hello, 'hello animation', nameLength), dance: name(shows.dance, 'dance', nameLength), ...(shows.party === undefined ? {} : { party: slug(shows.party, 'party') }) },
    lines: { hello: name(lines.hello, 'hello', lineLength), won: name(lines.won, 'words after she won', lineLength), lost: name(lines.lost, 'words after she lost', lineLength) },
    ...(c.cup ? { cup: true } : {}),
  };
  if (c.move !== undefined) country.move = slug(c.move, 'move');
  if (c.gold !== undefined) {
    const gold = object(c.gold, 'gold');
    country.gold = { rule: slug(gold.rule, 'gold rule'), words: name(gold.words, 'gold words', lineLength), ...(gold.move === undefined ? {} : { move: slug(gold.move, 'gold move') }) };
  }
  return country;
}
