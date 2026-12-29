import { type Arena, AT_THE_MIDDLE, type Item } from '../../content/arena.ts';
import { savedArenas } from '../../content/arena_files.ts';
import type { Character } from '../../content/character.ts';
import { savedCharacters } from '../../content/character_files.ts';
import { cfg, setCfg } from '../../content/config.ts';
import type { Country, SkillName } from '../../content/country.ts';
import { tour } from '../../content/country_files.ts';
import { matchType, team, teamIds } from '../../content/lookup.ts';
import { isLevel, isStyle } from '../../simulation/ai/numbers.ts';
import { type Plan, planGame } from '../setup.ts';

/** A country's team, whoever leads it, and where they play. Whatever is missing is replaced by the usual, so that she can always play. */
export function homeSide(country: Country): { team: string; captain: Character; people: readonly Character[]; arena: Arena } {
  const theirs = teamIds().includes(country.team) ? country.team : teamIds()[1] ?? '';
  const people = savedCharacters().filter((each) => each.team === theirs);
  const captain = people.find(({ id }) => id === country.captain) ?? people.find(({ id }) => id === team(theirs).star) ?? people[0];
  const arenas = savedArenas();
  const arena = arenas.find(({ id }) => id === country.arena) ?? arenas.find(({ id }) => id === cfg('arenas.default'));
  if (!captain || !arena) throw new Error(`Nobody can be played in ${country.name}`);
  return { team: theirs, captain, people, arena };
}

/**
 * Lays a country's numbers over the usual ones for as long as its match lasts, and gives back what puts them right again. The computer reads
 * them live and a saved game keeps them, so the match plays the same when it is watched again.
 */
export function laySkill({ id, match, skill }: Country): () => void {
  if (isStyle(id)) {
    // Only the home team has a style. The level is also how good her own keeper and friends are, and they would get better with every country.
    const path = `difficulty.styles.${id}` as const;
    const usual = cfg(path);
    setCfg(path, { ...usual, ...skill });
    return () => setCfg(path, usual);
  }
  const level = matchType(match).difficulty;
  if (!isLevel(level)) return () => {};
  const usual = cfg(`difficulty.levels.${level}`);
  const names = Object.keys(usual) as SkillName[];
  // What somebody tuned meanwhile stays: only the numbers that are laid here are put back.
  const was = names.flatMap((name) => {
    const wanted = skill[name];
    if (wanted === undefined) return [];
    setCfg(`difficulty.levels.${level}.${name}`, wanted);
    return [() => setCfg(`difficulty.levels.${level}.${name}`, usual[name])];
  });
  return () => was.forEach((put) => put());
}

/** Everybody she has met on the way, behind the fence: the captain of each other country in the middle of two of the team. */
function withGuests(arena: Arena, country: Country): Arena {
  const { groupsAt, apart, each, y, z } = cfg('tour.guests');
  const others = tour().filter(({ id }) => id !== country.id).map(homeSide);
  const guests = others.slice(0, groupsAt.length).flatMap(({ captain, people }, group) =>
    [captain, ...people.filter((one) => one !== captain)].slice(0, each).map(({ id }, i): Item => ({
      piece: 'guest',
      settings: { who: id, bestOnly: i > 0 },
      // 0, then left and right of that.
      places: [{ ...AT_THE_MIDDLE, x: (groupsAt[group] ?? 0) + Math.ceil(i / 2) * (i % 2 ? -apart : apart), y, z }],
    })));
  return { ...arena, scenery: [...arena.scenery, ...guests] };
}

/** What kind of match she plays there, in a word or two. */
export const kindOf = ({ match }: Country): string => matchType(match).label;

/** The match in a country. `address` can still change it, for checks. */
export function planCountry(country: Country, address: URLSearchParams): Plan {
  const asked = new URLSearchParams({ arena: homeSide(country).arena.id, against: homeSide(country).team, match: country.match, ...(isStyle(country.id) ? { style: country.id } : {}) });
  for (const [name, value] of address) asked.set(name, value);
  const plan = planGame('match', asked);
  // Only in the picture. The match itself and a saved game know nothing of them.
  return country.cup ? { ...plan, arena: withGuests(plan.arena, country) } : plan;
}
