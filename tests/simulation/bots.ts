import type { Arena } from '../../src/content/arena.ts';
import { cfg } from '../../src/content/config.ts';
import { formation } from '../../src/content/lookup.ts';
import { createBots } from '../../src/simulation/ai/bot.ts';
import type { Level, Style } from '../../src/simulation/ai/numbers.ts';
import { createMatch } from '../../src/simulation/match.ts';
import { matchFor } from '../../src/simulation/match_type.ts';
import type { Assist, Command, MatchEvent, MatchSetup, MatchState } from '../../src/simulation/types.ts';
import { createClumsy } from './clumsy.ts';
import { knowingMoves } from './knowing.ts';
import { createOwner } from './owner.ts';

export interface Tally {
  winner: string | null;
  score: Record<string, number>;
  golden: boolean;
  /** Seconds the whole match took, and the longest that nobody touched the ball while it was in play. */
  seconds: number;
  untouched: number;
  /** By team, the seconds each had the ball. */
  possession: Record<string, number>;
  /** By team and then by what happened. */
  counts: Record<string, Record<string, number>>;
  /** Anything that should never happen. */
  problems: string[];
}

/** Everybody has all moves, as in Arcade. */
export function setUp(arena: Arena, seed: number, playersPerSide = 2, rules: Partial<NonNullable<MatchSetup['rules']>> = {}): MatchSetup {
  const { points, rules: usual } = matchFor();
  return {
    arena,
    seed,
    players: ['blue', 'red'].flatMap((team) => formation(playersPerSide).map(({ role }, i) =>
      ({ id: `${team}-${i}`, team, role: role === 'keeper' ? 'keeper' as const : 'player' as const }))),
    attacks: { blue: ['right'], red: ['left'] },
    points,
    rules: { ...usual, ...rules },
    moves: { blue: cfg('tricks.usual'), red: cfg('tricks.usual') },
  };
}

/** For a test about something else that moves would get in the way of. */
export function withoutMoves({ moves: _none, ...setup }: MatchSetup): MatchSetup {
  return setup;
}

/** The first blue player who is not a keeper: the one a person would be. */
export const personIn = ({ players }: MatchSetup) => players.find(({ team, role }) => team === 'blue' && role === 'player')?.id ?? '';

/** Who plays the first blue player: the clumsy child, the same one mashing shoot, or somebody as good as the owner. */
export type Hands = 'clumsy' | 'masher' | 'owner' | 'owner in the green';

function handsOf(who: Hands, setup: MatchSetup, player: string, seed: number): (state: MatchState) => Command {
  if (who === 'clumsy' || who === 'masher') return createClumsy(setup, player, seed, who === 'masher');
  return createOwner(setup, player, seed, who === 'owner' ? 'as he did' : 'in the green');
}

/** Plays a whole match as fast as it can. Without anybody in blue the computer plays everybody. `knows` is whether they use the moves. */
export function playMatch(plain: MatchSetup, computer: Level | { difficulty: Level; style?: Style; assist?: Assist; knows?: boolean }, who: Hands | null, look: (state: MatchState, events: MatchEvent[]) => void = () => {}): Tally {
  const { assist, knows, ...good } = typeof computer === 'string' ? { difficulty: computer } : computer;
  const setup = { ...plain, ...(assist ? { assist } : {}) };
  const match = createMatch(setup);
  const { state } = match;
  const her = personIn(setup);
  const hands = who ? handsOf(who, setup, her, setup.seed + 1) : undefined;
  const child = hands && knows ? knowingMoves(hands, her, setup.seed + 3) : hands;
  const bots = createBots(setup, { people: who ? [her] : [], ...good, seed: setup.seed + 2 });
  const perSecond = cfg('game.simulation.stepsPerSecond');
  const tally: Tally = { winner: null, score: state.score, golden: false, seconds: 0, untouched: 0, possession: {}, counts: {}, problems: [] };
  const teamOf = Object.fromEntries(setup.players.map(({ id, team }) => [id, team]));
  let alone = 0;
  const longest = 15 * 60 * perSecond;
  while (state.clock?.phase !== 'over' && state.tick < longest) {
    const commands: Record<string, Command> = bots.commands(state);
    if (child) commands[her] = child(state);
    const events = match.step(commands);
    look(state, events);
    for (const event of events) {
      const team = event.type === 'goal' || event.type === 'hoop' ? event.team : 'player' in event ? teamOf[event.player ?? ''] : undefined;
      if (!team) continue;
      const counts = (tally.counts[team] ??= {});
      const what = event.type === 'tackle' ? (event.from ? 'tackled' : 'missed tackle') : event.type;
      counts[what] = (counts[what] ?? 0) + 1;
    }
    const holder = state.balls[0]?.holder;
    const team = holder ? teamOf[holder] : undefined;
    if (team) tally.possession[team] = (tally.possession[team] ?? 0) + 1 / perSecond;
    alone = holder || state.clock?.phase !== 'play' ? 0 : alone + 1 / perSecond;
    tally.untouched = Math.max(tally.untouched, alone);
    for (const { position } of [...state.players, ...state.balls]) {
      if (![position.x, position.y, position.z].every(Number.isFinite)) tally.problems.push(`${state.tick}: not a number`);
    }
  }
  if (state.clock?.phase !== 'over') tally.problems.push('never ended');
  tally.winner = state.clock?.winner ?? null;
  tally.golden = state.clock?.golden ?? false;
  tally.seconds = state.tick / perSecond;
  return tally;
}
