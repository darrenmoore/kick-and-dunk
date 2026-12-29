import type { Arena } from '../../src/content/arena.ts';
import { cfg } from '../../src/content/config.ts';
import { atan2, cos, sin } from '../../src/core/trig.ts';
import { createBots } from '../../src/simulation/ai/bot.ts';
import type { Level } from '../../src/simulation/ai/numbers.ts';
import type { Point } from '../../src/simulation/arena_shape.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { Command, MatchEvent, MatchSetup } from '../../src/simulation/types.ts';

const half = Math.SQRT1_2;
/** Every way that arrow keys can point when shooting at the goal on the right. Up is away from the camera. */
export const STICKS = {
  up: { x: 0, z: -1 }, 'up-right': { x: half, z: -half }, right: { x: 1, z: 0 }, 'down-right': { x: half, z: half }, down: { x: 0, z: 1 },
} as const satisfies Record<string, Point>;
export type Stick = keyof typeof STICKS;

/** How a shot ended. `lost` is a shot that never came: somebody took the ball first. */
export type Ending = 'goal' | 'saved' | 'frame' | 'missed' | 'lost';

export interface Try {
  /** Metres from the goal line, and down the screen from the middle. */
  out: number;
  z: number;
  stick: Stick;
  /** Seconds. */
  held: number;
  /**
   * Comes running and never lets go of the arrow, as a child does: here the button goes down. Otherwise she comes up to it slowly and
   * stands, as somebody does who takes aim.
   */
  running?: boolean;
}

/** Ann with the ball against the computer's keeper, and one more of them if asked. Nothing else happens in this match. */
export function duel(arena: Arena, level: Level, seed: number, defender = false) {
  const setup: MatchSetup = {
    arena, seed,
    points: { goal: 1, hoop: 2, longHoop: 3 },
    attacks: { blue: ['right'], red: ['left'] },
    players: [
      { id: 'ann', team: 'blue', role: 'player' }, { id: 'lee', team: 'red', role: 'keeper' },
      ...(defender ? [{ id: 'bo', team: 'red', role: 'player' } as const] : []),
    ],
  };
  const match = createMatch(setup);
  const bots = createBots(setup, { people: ['ann'], difficulty: level, seed: seed + 1 });
  return { match, pitch: arena.pitch, side: seed % 2 ? 1 : -1, step: (ann: Command) => match.step({ ...bots.commands(match.state), ann }) };
}

/** A moment after a shot, so that the keeper gets to see that it went in, and up on their feet again. */
export function rest({ step, match }: ReturnType<typeof duel>): void {
  const isUp = () => match.state.players.every(({ action }) => action === 'run');
  for (let i = 0; i < cfg('game.simulation.stepsPerSecond') * 3 && (i < 30 || !isUp()); i++) step({ move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false });
}

const COMES = { seconds: 0.5, pace: 0.35 };
/** Seconds after which a shot has gone wherever it goes. */
const LANDS = 1.6;

/** Everybody in their places, with the ball a step in front of her. */
export function setDown({ match, pitch, side }: ReturnType<typeof duel>, { x, z }: Point, way: Point): void {
  const { length, width } = pitch;
  const inside = (value: number, size: number) => Math.max(0.6 - size / 2, Math.min(size / 2 - 0.6, value));
  const start = { x: inside(x, length), z: inside(z, width) };
  const [ann, lee, bo] = match.state.players;
  const [ball] = match.state.balls;
  if (!ann || !lee || !ball) throw new Error('Nobody there');
  const still = { velocity: { x: 0, y: 0, z: 0 }, action: 'run', actionTime: 0, charge: 0, ball: null } as const;
  const ahead = cfg('game.ball.dribble.ahead');
  Object.assign(ann, structuredClone(still), { position: { ...start, y: 0 }, facing: atan2(way.x, way.z) });
  Object.assign(ball, { position: { x: start.x + way.x * ahead, y: cfg('game.ball.radius'), z: start.z + way.z * ahead }, velocity: { x: 0, y: 0, z: 0 }, held: 'free', holder: null, live: true });
  Object.assign(lee, structuredClone(still), { position: { x: length / 2 - 1, y: 0, z: Math.max(-1, Math.min(1, start.z * 0.3)) } });
  if (!bo) return;
  // Goal side of her, but a step to the left or the right, as somebody is who comes running up.
  const toGoal = atan2(length / 2 - start.x, -start.z) + side * 0.7;
  Object.assign(bo, structuredClone(still), { position: { x: start.x + sin(toGoal) * 3, y: 0, z: start.z + cos(toGoal) * 3 } });
}

/** One shot, and everything that happened from when the button went down. */
export function tryShot(game: ReturnType<typeof duel>, { out, z, stick, held, running = false }: Try): { ending: Ending; events: MatchEvent[] } {
  const { step, pitch } = game;
  const perSecond = cfg('game.simulation.stepsPerSecond');
  const way = STICKS[stick];
  const pace = running ? 1 : COMES.pace;
  const before = COMES.seconds * pace * cfg('game.player.runSpeed');
  setDown(game, { x: pitch.length / 2 - out - way.x * before, z: z - way.z * before }, way);

  const events: MatchEvent[] = [];
  let shot = false;
  let ending: Ending | undefined;
  function go(seconds: number, pace: number, shoot: boolean): void {
    for (let i = 0; i < Math.round(seconds * perSecond) && !ending; i++) {
      for (const event of step({ move: { x: way.x * pace, z: way.z * pace }, pass: false, shoot, special: false, run: false })) {
        events.push(event);
        if (event.type === 'kick' && event.player === 'ann') shot = true;
        if (event.type === 'goal' && event.side === 'right') ending = 'goal';
        else if (event.type === 'save') ending = 'saved';
        else if (!shot && (event.type === 'catch' || event.type === 'control') && event.player !== 'ann') ending = 'lost';
      }
    }
  }
  go(COMES.seconds, pace, false);
  go(held, running ? 1 : 0.02, true);
  go(LANDS, 0, false);
  return { ending: ending ?? (!shot ? 'lost' : events.some(({ type }) => type === 'post') ? 'frame' : 'missed'), events };
}
