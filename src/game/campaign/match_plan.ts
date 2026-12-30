import { type Arena, AT_THE_MIDDLE, type Item } from '../../content/arena.ts';
import { savedArenas } from '../../content/arena_files.ts';
import type { Character } from '../../content/character.ts';
import { savedCharacters } from '../../content/character_files.ts';
import { cfg, setCfg } from '../../content/config.ts';
import type { Country, SkillName } from '../../content/country.ts';
import { tour } from '../../content/country_files.ts';
import { matchType, rivalsOf, team } from '../../content/lookup.ts';
import { isLevel, isStyle } from '../../simulation/ai/numbers.ts';
import { herTeam } from '../arcade/choice.ts';
import { type Plan, planGame } from '../setup.ts';
import { movesOfHome } from './moves.ts';

export interface HomeSide { team: string; captain: Character; people: readonly Character[]; arena: Arena; lines: Country['lines']; isStandIn: boolean }

/**
 * Who is at home in a country, who leads them and what they say, and where they play. The hello, the match, the ending and the map all ask here. Her own team
 * cannot be at home against itself, nor can one that looks like it: then the first team that she can meet is there instead. Whatever is
 * missing is replaced by the usual, so that she can always play.
 */
export function homeSide(country: Country, hers: string = herTeam()): HomeSide {
  const rivals = rivalsOf(hers);
  const isStandIn = !rivals.includes(country.team);
  const theirs = isStandIn ? rivals[0] ?? country.team : country.team;
  const people = savedCharacters().filter((each) => each.team === theirs);
  const captain = people.find(({ id }) => id === country.captain) ?? people.find(({ id }) => id === team(theirs).star) ?? people[0];
  const arenas = savedArenas();
  const arena = arenas.find(({ id }) => id === country.arena) ?? arenas.find(({ id }) => id === cfg('arenas.default'));
  if (!captain || !arena) throw new Error(`Nobody can be played in ${country.name}`);
  return { team: theirs, captain, people, arena, lines: isStandIn ? cfg('tour.standIn') : country.lines, isStandIn };
}

/** Whoever is at home in each of `countries`, but nobody twice: not who she plays in `now`, nor one team that stands in for two. */
export function othersMet(countries: readonly Country[], now: Country, hers: string = herTeam()): HomeSide[] {
  const seen = new Set([homeSide(now, hers).team]);
  return countries.map((each) => homeSide(each, hers)).filter(({ team: theirs }) => !seen.has(theirs) && seen.add(theirs));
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
function withGuests(arena: Arena, country: Country, hers: string): Arena {
  const { groupsAt, apart, each, y, z } = cfg('tour.guests');
  const others = othersMet(tour(), country, hers);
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

/** Of two moves for one moment a team does the first, so they go in the usual order. */
function inUsualOrder(moves: readonly string[]): string[] {
  const usual: readonly string[] = cfg('tricks.usual');
  return [...usual.filter((id) => moves.includes(id)), ...moves.filter((id) => !usual.includes(id))];
}

/** The match in a country. `knows` is what her team can do. `address` can still change it, for checks. */
export function planCountry(country: Country, address: URLSearchParams, knows: readonly string[] = cfg('tour.moves.basic')): Plan {
  const hers = savedCharacters().find(({ id }) => id === address.get('player'))?.team ?? herTeam();
  const { arena, team: theirs, isStandIn } = homeSide(country, hers);
  const asked = new URLSearchParams({ arena: arena.id, against: theirs, match: country.match, ...(isStyle(country.id) ? { style: country.id } : {}), ...(isStandIn && country.move ? { likes: country.move } : {}) });
  for (const [name, value] of address) asked.set(name, value);
  const plan = planGame('match', asked, { moves: { hers: inUsualOrder(knows), theirs: inUsualOrder(movesOfHome(country, tour())) } });
  // Only in the picture. The match itself and a saved game know nothing of them.
  return country.cup ? { ...plan, arena: withGuests(plan.arena, country, hers) } : plan;
}
