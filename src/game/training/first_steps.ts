import { cfg } from '../../content/config.ts';
import { arrange } from '../../simulation/moves/scenes.ts';
import { bestMoment } from '../../simulation/shot.ts';
import type { AnyButton, Command, MatchEvent, MatchState, PlayerState } from '../../simulation/types.ts';
import { matchType } from '../../content/lookup.ts';
import { startMatch } from '../start_match.ts';
import { type Attempt, type Circumstances, STILL } from './attempt.ts';

type Point = Command['move'];
interface Going {
  me: PlayerState;
  state: MatchState;
  events: readonly MatchEvent[];
  /** Since the start, and how many of them she ran faster. */
  seconds: number;
  ran: number;
}

/** Something every player can do, without a move: where it is practised, when it counts, and how the coach does it. */
interface FirstStep {
  button: AnyButton;
  /** She has to run as well. */
  runs?: true;
  /** Somebody of the other team, or of hers. */
  with?: 'them' | 'mate';
  /** Which scene of the moves it borrows, and where she stands in it, as in `arrange()`. */
  scene: string;
  at: { out: number; z: number };
  /** Whether it has been done, asked after each step. */
  isDone(going: Going): boolean;
  /** Whether it can still be done. Left out, always. */
  isOpen?(going: Going): boolean;
  /** What the coach does, `seconds` after the start. */
  show(going: Going): Command;
}

const RUNS_FOR = 0.8;
/** Metres. */
const FRIEND_AHEAD = 4.5;
const CLOSE = 1.1;
/** Seconds that the coach stands there before pressing. */
const LOOKS = 0.5;

const ahead = ({ facing }: PlayerState): Point => ({ x: Math.sin(facing), z: Math.cos(facing) });
const tapped = (seconds: number) => seconds > LOOKS && seconds < LOOKS + 0.06;
const did = (events: readonly MatchEvent[], me: PlayerState, type: 'pass' | 'flick') => events.some((event) => event.type === type && event.player === me.id);
const herBall = ({ state, me }: Going) => state.balls.find(({ holder }) => holder === me.id)?.held;

function towardsThem({ me, state }: Going): { way: Point; away: number } {
  const them = state.players.find(({ team, role }) => team !== me.team && role === 'player');
  const [x, z] = [(them?.position.x ?? 0) - me.position.x, (them?.position.z ?? 0) - me.position.z];
  const away = Math.hypot(x, z) || 1;
  return { way: { x: x / away, z: z / away }, away };
}

/** By the id that training.json has the words for. */
export const firstSteps: Readonly<Record<string, FirstStep>> = {
  'run-fast': {
    button: 'run', runs: true, scene: 'over-them', at: { out: 15, z: 1 },
    isDone: ({ ran }) => ran >= RUNS_FOR,
    show: ({ me, seconds }) => ({ ...STILL, move: ahead(me), run: seconds > LOOKS }),
  },
  'flick-up': {
    button: 'special', scene: 'over-them', at: { out: 6, z: 1 },
    isDone: ({ events, me }) => did(events, me, 'flick'),
    isOpen: (going) => herBall(going) === 'feet',
    show: ({ seconds }) => ({ ...STILL, special: tapped(seconds) }),
  },
  pass: {
    button: 'pass', with: 'mate', scene: 'over-them', at: { out: 10, z: 1.5 },
    isDone: ({ events, me }) => did(events, me, 'pass'),
    isOpen: (going) => herBall(going) !== undefined,
    show: ({ seconds }) => ({ ...STILL, pass: tapped(seconds) }),
  },
  shoot: {
    button: 'shoot', scene: 'over-them', at: { out: 7, z: 0 },
    isDone: ({ events, me }) => events.some((event) => event.type === 'kick' && event.player === me.id && event.timing === 'perfect'),
    isOpen: (going) => herBall(going) === 'feet',
    show: ({ me, seconds }) => ({ ...STILL, shoot: seconds > LOOKS && me.charge < bestMoment().from + 0.05 }),
  },
  tackle: {
    button: 'pass', runs: true, with: 'them', scene: 'running-after', at: { out: 10, z: 1 },
    isDone: ({ events, me }) => events.some((event) => event.type === 'tackle' && event.player === me.id && event.from !== null),
    show(going) {
      const { way, away } = towardsThem(going);
      return { ...STILL, move: way, pass: away < CLOSE && Math.round(going.seconds * 10) % 4 === 0 };
    },
  },
};

/** One go at one of them, in a match of its own. With `byHand` nobody presses for her. */
export function createFirstStep(id: string, { arena, cast: { her, them, mate }, seed }: Circumstances, { byHand = false } = {}): Attempt {
  const step = firstSteps[id];
  if (!step) throw new Error(`Nobody knows how to practise "${id}"`);
  const other = step.with === 'them' ? them : step.with === 'mate' ? mate : undefined;
  const setup = {
    arena, seed,
    points: matchType().points,
    players: [her, ...(other ? [other] : [])].map((each) => ({ id: each.id, team: each.team, role: 'player' as const })),
    attacks: { [her.team]: ['right' as const], [them.team]: ['left' as const] },
  };
  const { match } = startMatch({ setup, people: setup.players.map((each) => each.id) });
  arrange(match, setup, step.scene, { her: her.id, them: other?.id ?? them.id, at: step.at });
  const me = match.state.players.find((each) => each.id === her.id);
  const friend = step.with === 'mate' ? match.state.players.find((each) => each.id === mate?.id) : undefined;
  if (!me) throw new Error(`${her.id} is not in the match`);
  if (friend) {
    const { x, z } = ahead(me);
    // To the side of the way to the goal, so that the ball does not go in without them.
    Object.assign(friend.position, { x: me.position.x + x * FRIEND_AHEAD, z: me.position.z + z * FRIEND_AHEAD - 1.5 });
    friend.facing = me.facing + Math.PI;
  }
  let [ticks, ran, hasStarted, isOpen] = [0, 0, false, true];
  const second = 1 / cfg('game.simulation.stepsPerSecond');
  const going = (events: readonly MatchEvent[]): Going => ({ me, state: match.state, events, ran, seconds: ticks * second });

  return {
    id, match, button: step.button, her: me, isBrief: false,
    players: setup.players.map((each) => each.id),
    isReady: true,
    get isOffered() { return isOpen && !hasStarted; },
    get hasStarted() { return hasStarted; },
    get cameOff() { return hasStarted; },
    step(hers = STILL) {
      const { x, z } = towardsThem(going([])).way;
      const events = match.step({
        [her.id]: byHand ? hers : hasStarted ? STILL : step.show(going([])),
        // Slowly away, or there would be nobody to run after.
        ...(step.with === 'them' ? { [them.id]: { ...STILL, move: { x: x * 0.3, z: z * 0.3 } } } : {}),
      });
      ticks++;
      if (me.sprinting) ran += second;
      hasStarted ||= step.isDone(going(events));
      isOpen = step.isOpen?.(going(events)) ?? true;
      return events;
    },
  };
}
