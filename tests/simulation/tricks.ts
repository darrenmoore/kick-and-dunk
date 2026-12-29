import { cfg } from '../../src/content/config.ts';
import { createRandom, type Random } from '../../src/core/random.ts';
import type { Command, MatchEvent, MatchState } from '../../src/simulation/types.ts';
import { duel, setDown } from './shooting.ts';

/**
 * Ways to attack that somebody found, each with more to it than a place and a stick, so that `tryShot()` cannot play them. Each has been
 * a sure goal, or a sure disappointment, once. They are played a little sloppily, as a person would.
 */
interface Moment {
  state: MatchState;
  /** Metres from the goal line, and down the screen from the middle. */
  out: number;
  z: number;
  /** 1 or -1: every trick is played from above and from below. */
  side: number;
  /** Steps since the start. */
  steps: number;
  /** From 0 to 1, or a number of steps up to `most`: another one for each try, the same all through it. */
  luck: number;
  late: number;
}
type Press = Partial<Command> & { move: Command['move'] };
interface Trick {
  /** Where she starts: metres from the goal line and to the side. */
  from: { out: number; z: number };
  play(moment: Moment): (moment: Moment) => Press;
}

const towards = ({ out, z }: Moment, to: { out: number; z: number }) => {
  const [x, across] = [out - to.out, to.z - z];
  const away = Math.hypot(x, across) || 1;
  return { x: x / away, z: across / away };
};
const AHEAD = { x: 1, z: 0 };
const NOWHERE = { x: 0, z: 0 };
const half = Math.SQRT1_2;

/** Runs straight in from far off, and presses shoot from here for so long, without ever letting go of the arrow. */
const runIn = (out: number, held: number): Trick => ({
  from: { out: 8.5, z: 0 },
  play({ late }) {
    let [holding, done] = [-1, false];
    return (now) => {
      if (holding < 0 && now.out < out) holding = Math.max(3, Math.round(held * cfg('game.simulation.stepsPerSecond')) + (held > 0.1 ? late : 0));
      done ||= holding === 0;
      return { move: AHEAD, shoot: holding-- > 0 && !done };
    };
  },
});

/** Runs to one side near the goal, turns along the goal line and shoots. */
const cutIn = (held: number): Trick => ({
  from: { out: 7.5, z: 0 },
  play({ side, luck, late }) {
    const to = { out: 3.2 + (luck - 0.5), z: side * (1 + luck * 1.6) };
    let turned = -1;
    return (now) => {
      if (turned < 0 && Math.hypot(now.out - to.out, now.z - to.z) < 0.35) turned = now.steps;
      if (turned < 0) return { move: towards(now, to) };
      const since = now.steps - turned;
      const from = 6 + late;
      return { move: { x: 0, z: -side }, shoot: since >= from && since < from + Math.max(3, held * cfg('game.simulation.stepsPerSecond')) };
    };
  },
});

/** Flicks it up and throws it at the hoop. */
const throwFrom = (out: number): Trick => ({
  from: { out, z: 1 },
  play: ({ late }) => ({ steps }) => ({ move: steps < 3 ? AHEAD : NOWHERE, special: steps >= 3 && steps < 6, shoot: steps > 30 + late && steps < 36 + late }),
});

/** Holds shoot straight at the goal, and points at the side where the keeper is not at the last moment. */
const lastMoment: Trick = {
  from: { out: 5, z: 0 },
  play({ late }) {
    const steps = Math.round(cfg('game.shot.best.at') * cfg('game.ball.shotChargeSeconds') * cfg('game.simulation.stepsPerSecond')) + Math.round(late / 2);
    const seen: number[] = [];
    let way = 0;
    return (now) => {
      seen.push(now.state.players[1]?.position.z ?? 0);
      const since = now.steps - 20;
      if (since < 0) return { move: { x: 0.02, z: 0 } };
      // By where they were a quarter of a second ago, as a person sees it.
      if (since === steps - 6) way = -Math.sign((seen.at(-15) ?? 0) - now.z * 0.5) || now.side;
      return { move: way ? { x: half, z: half * way } : { x: 0.02, z: 0 }, shoot: since < steps };
    };
  },
};

export const TRICKS = {
  'carry it in': {
    from: { out: 6, z: 0.6 },
    play: ({ side, luck }) => (now) => ({ move: now.out > 2.5 ? towards(now, { out: 0, z: side * luck * 1.3 }) : AHEAD, special: now.steps >= 3 && now.steps < 6 }),
  },
  'cut in, tap': cutIn(0.05),
  'cut in, best': cutIn(0.67),
  'across from 3 m, tap': {
    from: { out: 3, z: 1.5 },
    play: ({ side, late }) => ({ steps }) => ({ move: { x: 0, z: -side * (steps < 100 ? 0.02 : 1) }, shoot: steps > 104 + late && steps < 109 + late }),
  },
  'throw from 4 m': throwFrom(4),
  'throw from 6 m': throwFrom(6),
  'throw from 8 m': throwFrom(8),
  'point at the last moment': lastMoment,
  'run in, tap at 2 m': runIn(2, 0.05),
  'run in, tap at 3 m': runIn(3, 0.05),
  'run in, tap at 4.5 m': runIn(4.5, 0.05),
  'run in, best from 7 m': runIn(7, 0.67),
  'run in, full from 7 m': runIn(7, 1),
} as const satisfies Record<string, Trick>;
export type TrickName = keyof typeof TRICKS;

/** Points for it, or 0. `events` is everything that happened. */
export function tryTrick(game: ReturnType<typeof duel>, name: TrickName, random: Random = createRandom(1)): { points: number; events: MatchEvent[] } {
  const { from, play }: Trick = TRICKS[name];
  const { match, step, pitch, side } = game;
  const [ann] = match.state.players;
  if (!ann) throw new Error('Nobody there');
  const about = () => (random() - 0.5) * 0.6;
  setDown(game, { x: pitch.length / 2 - from.out + about(), z: side * from.z + about() }, AHEAD);
  const moment = (steps: number): Moment => ({ state: match.state, out: pitch.length / 2 - ann.position.x, z: ann.position.z, side, steps, luck, late });
  const [luck, late] = [random(), Math.round((random() * 2 - 1) * 5)];
  const next = play(moment(0));
  const events: MatchEvent[] = [];
  const longest = 6 * cfg('game.simulation.stepsPerSecond');
  let gone = 0;
  for (let steps = 0; steps < longest && gone < 100; steps++) {
    const press = gone ? { move: NOWHERE } : next(moment(steps));
    const now = step({ pass: false, shoot: false, special: false, run: false, ...press });
    events.push(...now);
    const scored = now.find((event) => (event.type === 'goal' || event.type === 'hoop') && event.side === 'right');
    if (scored) return { points: 'points' in scored ? scored.points : 0, events };
    if (now.some((event) => (event.type === 'catch' || event.type === 'control') && event.player !== 'ann')) return { points: 0, events };
    if (now.some((event) => (event.type === 'kick' || event.type === 'throw') && event.player === 'ann')) gone = 1;
    if (gone) gone++;
  }
  return { points: 0, events };
}
