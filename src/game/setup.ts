import type { Arena } from '../content/arena.ts';
import { savedArenas } from '../content/arena_files.ts';
import type { Character } from '../content/character.ts';
import { savedCharacters } from '../content/character_files.ts';
import { cfg } from '../content/config.ts';
import { tour } from '../content/country_files.ts';
import { formation, glowOf, matchType, matchTypeIds, moveIds, rivalsOf, team } from '../content/lookup.ts';
import { createRandom } from '../core/random.ts';
import { isLevel, isStyle } from '../simulation/ai/numbers.ts';
import { matchFor } from '../simulation/match_type.ts';
import type { MatchRules, MatchState, Side } from '../simulation/types.ts';
import { whoSheIs } from './arcade/choice.ts';
import { afterMatch, helpAtStart, quickStyle } from './assist/between.ts';
import { memory } from './assist/kept.ts';
import { type Running, startMatch } from './start_match.ts';

/** Practice is her on her own with both ends to score in. A match has two teams, rules and an end. */
export type Mode = 'practice' | 'match';

/** How two people play: each for a team of their own, or both for hers against the computer. */
export const WAYS_OF_TWO = ['against', 'together'] as const;
export type TwoPeople = (typeof WAYS_OF_TWO)[number];
/** Two people and a keeper. With fewer there would be nobody for the second one to be. */
const TOGETHER_PER_SIDE = 3;
/** How many a side it is when two people play like that. */
export const perSide = (playersPerSide: number, two?: TwoPeople): number => (two === 'together' ? Math.max(TOGETHER_PER_SIDE, playersPerSide) : playersPerSide);

/** Who plays whom, where, and by what rules. */
export interface Plan {
  arena: Arena;
  cast: readonly Character[];
  /** The player she steers. */
  mine: string;
  /** Everybody whom a person steers: her first, and then whoever plays with or against her. */
  people: readonly string[];
  /** Left out when she is the only one. */
  two?: TwoPeople;
  /** Hers first. */
  teams: readonly string[];
  /** Where she scores. None in practice, where both ends count. */
  goal?: Side;
  /** None in practice. */
  rules?: MatchRules;
  /** A new match with the same everything, such as for a rematch. */
  start(): Running;
  /** How it stands when she leaves, also in the middle. For the next match against them. */
  left?(state: MatchState): void;
}

function chosen<T extends { id: string }>(from: readonly T[], id: string | null, usual: (each: T) => boolean): T {
  const found = from.find((each) => each.id === id) ?? from.find(usual) ?? from[0];
  if (!found) throw new Error('There is nothing saved in content/ to play with');
  return found;
}

/** With a team's own light round the end that it defends, if it has one, so that nobody wonders whose goal it is. */
function inTheirColors(arena: Arena, left: string, right: string): Arena {
  const { colors } = arena;
  return { ...arena, colors: { ...colors, left: glowOf(left) ?? colors.left, right: glowOf(right) ?? colors.right } };
}

/** What the captain of a team likes to do best: the move of their country, which is also what she learns there, or another one each time. */
function favouriteOf(team: string, luck: number): string | undefined {
  const some = cfg('tricks.favourites');
  return tour().find((country) => country.team === team)?.move ?? some[Math.floor(createRandom(luck)() * some.length)];
}

const isStar = ({ id, team: of }: Character) => team(of).star === id;

/** Enough of a team's saved players for its places, with `first` among them. A team with too few plays with who it has. */
function squad(of: string, playersPerSide: number, first?: Character): Character[] {
  const free = savedCharacters().filter((each) => each.team === of && each.id !== first?.id);
  let wanted = first;
  return formation(playersPerSide).flatMap(({ role }) => {
    if (wanted?.role === role) {
      const picked = wanted;
      wanted = undefined;
      return [picked];
    }
    const i = free.findIndex((each) => each.role === role);
    return i < 0 ? [] : free.splice(i, 1);
  });
}

/**
 * For checks, the address can say `seed`, `arena`, `player`, `against` (a team), `match` (a match type), `difficulty`, `minutes`, `style` (one
 * from difficulty.json, or `none`), `assist` (0 to 1: that much help for the whole match, and nothing is remembered) and `moves` (such as
 * `dodge,header`, or `none`, for both teams), `likes` (the move that their captain likes best) and `two` (`against` or `together`: a second
 * person plays).
 */
export function planGame(mode: Mode, address: URLSearchParams): Plan {
  const place = chosen(savedArenas(), address.get('arena'), ({ id }) => id === cfg('arenas.default'));
  // Whoever she chose to be, also in the campaign and in practice.
  const usual = whoSheIs();
  const me = chosen(savedCharacters(), address.get('player'), (each) => each.id === usual?.id);
  const seed = () => Number(address.get('seed') ?? Date.now());
  const moves = address.get('moves')?.split(',').filter((id) => moveIds().includes(id)) ?? cfg('tricks.usual');

  if (mode === 'practice') {
    const arena = place;
    return {
      arena, cast: [me], mine: me.id, people: [me.id], teams: [me.team],
      start: () => startMatch({
        setup: {
          arena,
          seed: seed(),
          players: [{ id: me.id, team: me.team, role: me.role }],
          attacks: { [me.team]: ['left', 'right'] },
          points: matchType().points,
          moves: { [me.team]: moves },
        },
        people: [me.id],
      }),
    };
  }

  const { points, rules: fromType, difficulty: level, playersPerSide: usualPerSide } = matchFor(matchTypeIds().find((id) => id === address.get('match')));
  const two = WAYS_OF_TWO.find((way) => way === address.get('two'));
  const playersPerSide = perSide(usualPerSide, two);
  const asked = address.get('difficulty') ?? level;
  const difficulty = isLevel(asked) ? asked : level;
  const rules = { ...fromType, secondsPerHalf: Number(address.get('minutes') ?? fromType.secondsPerHalf / 60) * 60 };
  const others = rivalsOf(me.team);
  const theirs = others.find((id) => id === address.get('against')) ?? others[0] ?? me.team;
  const arena = inTheirColors(place, me.team, theirs);
  const rival = savedCharacters().find((each) => each.team === theirs && isStar(each));
  const opponent = `${theirs} ${difficulty}`;
  const fixed = address.has('assist') ? Math.max(0, Math.min(1, Number(address.get('assist')) || 0)) : undefined;
  const cast = [...squad(me.team, playersPerSide, me), ...squad(theirs, playersPerSide, rival)];
  const friend = cast.find(({ id, team, role }) => (two === 'against' ? id === rival?.id : team === me.team && role === 'player' && id !== me.id));
  const people = two && friend ? [me.id, friend.id] : [me.id];
  const isAgainst = two === 'against' && people.length > 1;
  return {
    arena, cast, mine: me.id, people, teams: [me.team, theirs], goal: 'right', rules,
    ...(two && friend ? { two } : {}),
    start() {
      const luck = seed();
      const players = cast.map(({ id, team, role }) => ({ id, team, role }));
      const word = address.get('style');
      const style = isAgainst ? undefined : word === null ? quickStyle(luck, address.has('seed') ? undefined : memory.lastStyle()) : isStyle(word) ? word : undefined;
      if (word === null && style) memory.keepStyle(style);
      const favourite = address.get('likes') ?? favouriteOf(theirs, luck);
      const help = helpAtStart(fixed === undefined ? memory.against(opponent) : { help: fixed, sharper: 0, easyWins: 0 }, people, players);
      return startMatch({
        setup: {
          arena, points, rules,
          seed: luck,
          players,
          attacks: { [me.team]: ['right'], [theirs]: ['left'] },
          moves: { [me.team]: moves, [theirs]: moves },
          ...(rival && !isAgainst && favourite !== undefined && moves.includes(favourite) ? { favourites: { [rival.id]: favourite } } : {}),
          ...(help ? { assist: { ...help, ...(fixed === undefined ? {} : { fixed: true }) } } : {}),
        },
        people,
        computer: { difficulty, ...(style ? { style } : {}), seed: luck + 1 },
      });
    },
    left(state) {
      // Against a person it says nothing about how she does against the computer.
      if (fixed === undefined && !isAgainst) memory.keep(opponent, afterMatch(memory.against(opponent), me.team, state));
    },
  };
}
