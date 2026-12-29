import { describe, expect, it } from 'vitest';
import type { Arena } from '../../src/content/arena.ts';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg } from '../../src/content/config.ts';
import { createRandom } from '../../src/core/random.ts';
import { arenaShape, insideWalls } from '../../src/simulation/arena_shape.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { Command, MatchState } from '../../src/simulation/types.ts';
import { plainArena, seconds } from './practice.ts';

const STEPS = 3600;
const limits = cfg('arenas.limits');
const usual = plainArena();

const place = (x: number, z: number, turn = 0) => ({ x, y: 0, z, turn, size: 1 });
const crowded: Arena['elements'] = [
  { piece: 'barrier', settings: {}, places: [place(0, 0, 30), place(3, -2, 90), place(-4, 3.2), place(5.6, 3.6, 45)] },
  { piece: 'boost-pad', settings: {}, places: [place(2, 2), place(-3, -2, 180), place(6.5, 0), place(-6.5, 0, 180)] },
];

const smallest = plainArena({
  pitch: { length: limits.length.min, width: limits.width.min, corner: limits.corner.max / 2 },
  goal: { width: limits.goalWidth.min, height: limits.goalHeight.min, depth: limits.goalDepth.min },
  hoop: { height: limits.hoopHeight.min, radius: limits.hoopRadius.min, reach: limits.hoopReach.min, turn: limits.hoopTurn.max },
  walls: { height: limits.wallHeight.min, bounce: limits.bounce.max },
  floor: { ...usual.floor, bounce: limits.bounce.max, grip: limits.grip.min },
  elements: crowded,
});
const largest = plainArena({
  pitch: { length: limits.length.max, width: limits.width.max, corner: limits.corner.max },
  goal: { width: limits.goalWidth.max, height: limits.goalHeight.max, depth: limits.goalDepth.max },
  hoop: { height: limits.hoopHeight.max, radius: limits.hoopRadius.max, reach: limits.hoopReach.max, turn: limits.hoopTurn.min },
  walls: { height: limits.wallHeight.max, bounce: limits.bounce.min },
  floor: { ...usual.floor, bounce: limits.bounce.min, grip: limits.grip.max },
});
const arenas = [
  ...savedArenas().map((arena) => [arena.name, arena] as const),
  ['the smallest arena', smallest] as const,
  ['the largest arena', largest] as const,
  ['a crowded arena', plainArena({ elements: crowded })] as const,
];

const PLAYERS = ['ann', 'kim', 'bo', 'lee'];

/** Four players pressing anything, and running after the ball or anywhere at all. They change their minds a few times a second. */
function play(arena: Arena, steps: number, look: (state: MatchState) => void = () => {}) {
  const random = createRandom(99);
  const match = createMatch({
    arena,
    seed: 5,
    balls: 3,
    players: PLAYERS.map((id, i) => ({ id, team: i < 2 ? 'blue' : 'red', role: i % 2 ? 'keeper' : 'player' })),
    attacks: { blue: ['right'], red: ['left'] },
    points: { goal: 1, hoop: 2, longHoop: 3 },
  });
  const commands: Record<string, Command> = {};
  const counts: Record<string, number> = {};
  for (let i = 0; i < steps; i++) {
    for (const [n, id] of PLAYERS.entries()) {
      if (commands[id] && random() > 0.06) continue;
      const press = () => random() < 0.25;
      const { players, balls } = match.state;
      const [player, ball] = [players[n], balls[Math.floor(random() * balls.length)]];
      const chase = player && ball && player.ball === null && random() < 0.7;
      const [x, z] = chase ? [ball.position.x - player.position.x, ball.position.z - player.position.z] : [random() * 2.4 - 1.2, random() * 2.4 - 1.2];
      commands[id] = { move: { x, z }, pass: press(), shoot: press(), special: press(), run: press() };
    }
    for (const { type } of match.step(commands)) counts[type] = (counts[type] ?? 0) + 1;
    look(match.state);
  }
  return { state: match.state, counts };
}

describe.each(arenas)('four players and three balls gone wild in %s', (_name, arena) => {
  it('stay sensible for a minute', () => {
    const { walls } = arenaShape(arena);
    const { radius } = cfg('game.ball');
    const problems: string[] = [];
    const idle: number[] = [];
    const { counts } = play(arena, STEPS, ({ tick, players, balls }) => {
      for (const { id, position, velocity, facing, charge } of players) {
        const numbers = [position.x, position.y, position.z, velocity.x, velocity.y, velocity.z, facing, charge];
        if (!numbers.every(Number.isFinite)) problems.push(`${tick}: ${id} is not a number`);
        if (!insideWalls(walls, position) || position.y < 0) problems.push(`${tick}: ${id} is outside`);
      }
      for (const { id, position, velocity, live, held } of balls) {
        const numbers = [position.x, position.y, position.z, velocity.x, velocity.y, velocity.z];
        if (!numbers.every(Number.isFinite)) problems.push(`${tick}: ball ${id} is not a number`);
        if (!insideWalls(walls, position) || position.y < radius / 2) problems.push(`${tick}: ball ${id} is outside`);
        const stopped = held === 'free' && Math.hypot(velocity.x, velocity.y, velocity.z) < 0.5 && (position.y > 1.3 || !live);
        idle[id] = stopped ? (idle[id] ?? 0) + 1 : 0;
        if (idle[id] === seconds(cfg('game.ball.stuckSeconds') + 0.5)) problems.push(`${tick}: ball ${id} is stuck`);
      }
    });
    expect(problems.slice(0, 5)).toEqual([]);
    expect(counts).toMatchObject({ kick: expect.any(Number), throw: expect.any(Number), jump: expect.any(Number), goal: expect.any(Number) });
    // On a busy machine this takes many times longer.
  }, 30_000);

  it('come out exactly the same a second time', () => {
    const [one, two] = [play(arena, 900), play(arena, 900)];
    expect(two).toEqual(one);
  });
});

it('gives a copy that later steps do not change', () => {
  let copy: MatchState | undefined;
  const { state } = play(usual, 60, (now) => (copy ??= structuredClone(now)));
  expect(copy?.tick).toBe(1);
  expect(state.tick).toBe(60);
});
