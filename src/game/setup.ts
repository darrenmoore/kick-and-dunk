import type { Arena } from '../content/arena.ts';
import { savedArenas } from '../content/arena_files.ts';
import type { Player } from '../content/character.ts';
import { savedCharacters } from '../content/character_files.ts';
import { cfg } from '../content/config.ts';
import { tour } from '../content/country_files.ts';
import { peopleOf } from '../content/squads.ts';
import { endOf, formation, isOwnTeam, matchType, matchTypeIds, moveIds, pitchSizeIds, rivalsOf, team } from '../content/lookup.ts';
import { arenaOfSize } from '../presentation/arena/size.ts';
import { createRandom } from '../core/random.ts';
import { isLevel, isStyle } from '../simulation/ai/numbers.ts';
import { matchFor } from '../simulation/match_type.ts';
import { isChangeHow } from '../simulation/steering.ts';
import type { MatchRules, MatchState, Side } from '../simulation/types.ts';
import { matesOf, whoSheIs } from './arcade/choice.ts';
import { afterMatch, helpAtStart, quickStyle } from './assist/between.ts';
import { memory } from './assist/kept.ts';
import { ownerOf } from './my_player/kept.ts';
import { who } from './profiles/who.ts';
import type { Settings } from './settings.ts';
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
  cast: readonly Player[];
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
  start(how?: Partial<Pick<Settings, 'ballHelp' | 'changePlayer' | 'surprises'>>): Running;
  /** How it stands when she leaves, also in the middle. For the next match against them. */
  left?(state: MatchState, surprises?: readonly string[]): void;
}

function chosen<T extends { id: string }>(from: readonly T[], id: string | null, usual: (each: T) => boolean): T {
  const found = from.find((each) => each.id === id) ?? from.find(usual) ?? from[0];
  if (!found) throw new Error('There is nothing saved in content/ to play with');
  return found;
}

/** With a team's own light round the end that it defends, so that nobody wonders whose goal it is. */
function inTheirColors(arena: Arena, left: string, right: string): Arena {
  const { colors } = arena;
  return { ...arena, colors: { ...colors, left: endOf(left, colors), right: endOf(right, colors) } };
}

/** What the captain of a team likes to do best: the move of their country, which is also what she learns there, or another one each time that they have. */
function favouriteOf(team: string, luck: number, has: readonly string[]): string | undefined {
  const some = cfg('tricks.favourites').filter((id) => has.includes(id));
  return tour().find((country) => country.team === team)?.move ?? some[Math.floor(createRandom(luck)() * some.length)];
}

const isStar = ({ id, team: of }: Player) => team(of).star === id;

/** Enough of a team's players for its places, with `first` and `friend` among them. A team with too few plays with who it has. */
function squad(of: string, playersPerSide: number, first?: Player, friend?: Player): Player[] {
  const free = first ? matesOf(first, friend) : peopleOf(of);
  const wanted = [first ?? [], friend ?? []].flat();
  return formation(playersPerSide).flatMap(({ role }) => {
    const next = wanted.findIndex((each) => each.role === role);
    if (next >= 0) return wanted.splice(next, 1);
    const i = free.findIndex((each) => each.role === role);
    return i < 0 ? [] : free.splice(i, 1);
  });
}

/**
 * For checks, the address can say `seed`, `arena`, `size` (of the pitch: an id from arenas.json), `player`, `against` (a team), `match` (a match type), `difficulty`, `minutes`, `style` (one
 * from difficulty.json, or `none`), `assist` (0 to 1: that much help for the whole match, and nothing is remembered) and `moves` (such as
 * `dodge,header`, or `none`, for both teams), `likes` (the move that their captain likes best), `change` (`button` or `itself`: people can take over a
 * teammate) and `two` (`against` or `together`: a second person plays).
 *
 * `her` and `friend` are people with a player of their own, already in their teams. `moves` is what each side can do, for a match where that is not
 * everything.
 */
export function planGame(mode: Mode, address: URLSearchParams, { her, friend: other, moves: some }: { her?: Player; friend?: Player; moves?: { hers: readonly string[]; theirs: readonly string[] } } = {}): Plan {
  const place = arenaOfSize(chosen(savedArenas(), address.get('arena'), ({ id }) => id === cfg('arenas.default')), pitchSizeIds().find((id) => id === address.get('size')));
  // Whoever she chose to be, also in the campaign and in practice.
  const me = savedCharacters().find(({ id }) => id === address.get('player')) ?? her ?? whoSheIs() ?? chosen(savedCharacters(), null, () => true);
  const seed = () => Number(address.get('seed') ?? Date.now());
  const wanted = address.get('moves')?.split(',').filter((id) => moveIds().includes(id));
  const moves = wanted ?? some?.hers ?? cfg('tricks.usual');
  const theirMoves = wanted ?? some?.theirs ?? cfg('tricks.usual');

  if (mode === 'practice') {
    return {
      arena: place, cast: [me], mine: me.id, people: [me.id], teams: [me.team],
      start: ({ ballHelp = true } = {}) => startMatch({
        setup: {
          arena: place,
          seed: seed(),
          players: [{ id: me.id, team: me.team, role: me.role }],
          attacks: { [me.team]: ['left', 'right'] },
          points: matchType().points,
          moves: { [me.team]: moves },
          ...(ballHelp ? { helped: [me.id] } : {}),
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
  // Each of two people can have a team of their own, and those two have been told apart already: see teamAgainst().
  const visitors = two === 'against' && other && isOwnTeam(other.team) && other.team !== me.team ? other.team : undefined;
  const theirs = visitors ?? others.find((id) => id === address.get('against')) ?? others[0] ?? me.team;
  const arena = inTheirColors(place, me.team, theirs);
  const rival = peopleOf(theirs).find(isStar);
  const opponent = `${theirs} ${difficulty}`;
  const fixed = address.has('assist') ? Math.max(0, Math.min(1, Number(address.get('assist')) || 0)) : undefined;
  // Left out when the address asks for another way of playing, or another team.
  const second = two && other?.team === (two === 'against' ? theirs : me.team) ? other : undefined;
  const cast = [
    ...squad(me.team, playersPerSide, me, two === 'together' ? second : undefined),
    ...squad(theirs, playersPerSide, two === 'against' ? second ?? rival : rival),
  ];
  const friend = second ?? cast.find(({ id, team, role }) => (two === 'against' ? id === rival?.id : team === me.team && role === 'player' && id !== me.id));
  const people = two && friend ? [me.id, friend.id] : [me.id];
  const isAgainst = two === 'against' && people.length > 1;
  return {
    arena, cast, mine: me.id, people, teams: [me.team, theirs], goal: 'right', rules,
    ...(two && friend ? { two } : {}),
    start({ ballHelp = true, changePlayer = {}, surprises = true } = {}) {
      const luck = seed();
      const players = cast.map(({ id, team, role }) => ({ id, team, role }));
      const word = address.get('style');
      const style = isAgainst ? undefined : word === null ? quickStyle(luck, address.has('seed') ? undefined : memory.lastStyle()) : isStyle(word) ? word : undefined;
      if (word === null && style) memory.keepStyle(style);
      const favourite = address.get('likes') ?? favouriteOf(theirs, luck, theirMoves);
      const asks = address.get('change');
      const hasMate = (person: string) => {
        const side = cast.find(({ id }) => id === person)?.team;
        return cast.some(({ id, team, role }) => team === side && role === 'player' && !people.includes(id));
      };
      const how = Object.fromEntries(people.flatMap((id, i) => {
        if (!hasMate(id)) return [];
        // Without a player of her own she is one of the saved ones, but still whoever is playing.
        const its = isChangeHow(asks) ? asks : changePlayer[ownerOf(id) ?? (i === 0 ? who.now() : '')];
        return its ? [[id, its]] : [];
      }));
      const help = helpAtStart(fixed === undefined ? memory.against(opponent) : { help: fixed, sharper: 0, easyWins: 0 }, people, players);
      return startMatch({
        setup: {
          arena, points, rules,
          seed: luck,
          players,
          attacks: { [me.team]: ['right'], [theirs]: ['left'] },
          moves: { [me.team]: moves, [theirs]: theirMoves },
          ...(ballHelp ? { helped: people } : {}),
          ...(surprises && address.get('surprises') !== 'none' ? { surprises: { last: address.has('seed') ? [] : memory.lastSurprises() } } : {}),
          ...(isAgainst ? {} : { quickAfter: [theirs] }),
          ...(Object.keys(how).length ? { switching: { people, how } } : {}),
          ...(rival && !isAgainst && favourite !== undefined && theirMoves.includes(favourite) ? { favourites: { [rival.id]: favourite } } : {}),
          ...(help ? { assist: { ...help, ...(fixed === undefined ? {} : { fixed: true }) } } : {}),
        },
        people,
        computer: { difficulty, ...(style ? { style } : {}), seed: luck + 1 },
      });
    },
    left(state, seen = []) {
      memory.keepSurprises(seen);
      // Against a person it says nothing about how she does against the computer.
      if (fixed === undefined && !isAgainst) memory.keep(opponent, afterMatch(memory.against(opponent), me.team, state));
    },
  };
}
