import { type Arena, parseArena } from '../../src/content/arena.ts';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg, setCfg } from '../../src/content/config.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { BallState, Command, Match, MatchEvent, MatchRules, MatchSetup, PlayerState } from '../../src/simulation/types.ts';

const saved = savedArenas();

/** The usual size of arena, with nothing standing in it. */
export function plainArena(change: Partial<Arena> = {}): Arena {
  const usual = saved.find(({ id }) => id === cfg('arenas.default'));
  if (!usual) throw new Error('The default arena is missing');
  return parseArena({ ...structuredClone(usual), scenery: [], elements: [], ...change });
}

/** For tests about something else: every shot goes exactly where it leans, however long it was held. */
export function sureShots(): void {
  for (const path of ['game.shot.off.usual', 'game.shot.off.best', 'game.shot.off.wild', 'game.shot.off.sharp', 'game.shot.off.swung', 'game.shot.besideLess', 'game.shot.wildHigher'] as const) setCfg(path, 0);
}

export const seconds = (time: number) => Math.round(time * cfg('game.simulation.stepsPerSecond'));

export interface Practice {
  match: Match;
  ann: PlayerState;
  ball: BallState;
  /** Plays for this many seconds and gives everything that happened. What is not said is let go. */
  play(time: number, ann?: Partial<Command>): MatchEvent[];
  /** A quick press: down for a few steps, then up for one. */
  tap(button: 'pass' | 'shoot' | 'special', move?: Command['move']): MatchEvent[];
}

const STILL: Command = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };

/** Ann on her own, scoring at both ends. Tests may put her and the ball somewhere before play starts. */
export function practice(change: Partial<MatchSetup> = {}): Practice {
  const match = createMatch({
    arena: plainArena(),
    seed: 1,
    players: [{ id: 'ann', team: 'blue', role: 'player' }],
    attacks: { blue: ['left', 'right'] },
    points: { goal: 1, hoop: 2, longHoop: 3 },
    ...change,
  });
  const [ann] = match.state.players;
  const [ball] = match.state.balls;
  if (!ann || !ball) throw new Error('A practice needs a player and a ball');
  const steps = (count: number, command: Partial<Command>) =>
    Array.from({ length: count }, () => match.step({ ann: { ...STILL, ...command } })).flat();
  return {
    match,
    ann,
    ball,
    play: (time, command = {}) => steps(seconds(time), command),
    tap: (button, move = STILL.move) => [...steps(3, { [button]: true, move }), ...steps(1, { move })],
  };
}

const headingTo = { right: Math.PI / 2, left: -Math.PI / 2, camera: 0, back: Math.PI };

/** Puts Ann here with the ball at her feet or in her hands. */
export function withBall(game: Practice, x: number, z: number, facing: keyof typeof headingTo, held: 'feet' | 'hands' = 'feet'): void {
  put(game, x, z, facing);
  const ahead = cfg('game.ball.dribble.ahead');
  game.ball.position = { x: x + Math.sin(game.ann.facing) * ahead, y: cfg('game.ball.radius'), z: z + Math.cos(game.ann.facing) * ahead };
  game.play(0.05);
  if (held === 'hands') {
    game.tap('special');
    game.play(0.3);
  }
}

/** Puts Ann here without the ball, which stays where it is. */
export function put({ ann }: Practice, x: number, z: number, facing: keyof typeof headingTo): void {
  ann.position = { x, y: 0, z };
  ann.facing = headingTo[facing];
}

/** Sends a loose ball off from somewhere, with Ann well out of its way. */
export function launch(game: Practice, position: BallState['position'], velocity: BallState['velocity']): void {
  put(game, 0, 4, 'camera');
  game.ball.position = { ...position };
  game.ball.velocity = { ...velocity };
}

export const types = (events: readonly MatchEvent[]) => events.map(({ type }) => type);
export const only = <T extends MatchEvent['type']>(events: readonly MatchEvent[], type: T) =>
  events.filter((event): event is MatchEvent & { type: T } => event.type === type);

/** Ann and her keeper Kim in blue, against Bo and his keeper Lee. Blue scores on the right. */
export function versus(rules: Partial<MatchRules> | null = null, change: Partial<MatchSetup> = {}) {
  const game = practice({
    players: [
      { id: 'ann', team: 'blue', role: 'player' }, { id: 'kim', team: 'blue', role: 'keeper' },
      { id: 'bo', team: 'red', role: 'player' }, { id: 'lee', team: 'red', role: 'keeper' },
    ],
    attacks: { blue: ['right'], red: ['left'] },
    ...(rules ? { rules: { halves: 1, secondsPerHalf: 60, targetScore: 0, draw: 'golden-goal', ...rules } } : {}),
    ...change,
  });
  const find = (id: string) => {
    const player = game.match.state.players.find((each) => each.id === id);
    if (!player) throw new Error(`No ${id}`);
    return player;
  };
  return {
    ...game,
    kim: find('kim'),
    bo: find('bo'),
    lee: find('lee'),
    /** Everybody named holds these buttons for this long. */
    all(time: number, commands: Record<string, Partial<Command>> = {}): MatchEvent[] {
      const whole = Object.fromEntries(Object.entries(commands).map(([id, command]) => [id, { ...STILL, ...command }]));
      return Array.from({ length: Math.max(1, seconds(time)) }, () => game.match.step(whole)).flat();
    },
  };
}
