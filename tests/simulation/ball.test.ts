import { afterEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { arenaShape, insideWalls } from '../../src/simulation/arena_shape.ts';
import { launch, only, plainArena, practice, put, types, withBall } from './practice.ts';

const usual = plainArena();
const fair = { radius: () => cfg('game.ball.radius') };

afterEach(resetCfg);

it('falls, bounces lower each time, and comes to rest on the ground', () => {
  const game = practice();
  launch(game, { x: 3, y: 2, z: -2 }, { x: 0, y: 0, z: 0 });
  const strengths = only(game.play(6), 'bounce').map(({ strength }) => strength);
  expect(strengths.length).toBeGreaterThan(2);
  expect(strengths).toEqual([...strengths].sort((a, b) => b - a));
  expect(game.ball.position.y).toBeCloseTo(fair.radius(), 2);
});

it('rolls to a stop, turning as it goes', () => {
  const game = practice();
  launch(game, { x: -4, y: fair.radius(), z: -3 }, { x: 4, y: 0, z: 0 });
  game.play(0.5);
  expect(game.ball.spin.z).toBeCloseTo(-game.ball.velocity.x / fair.radius(), 0);
  game.play(4);
  expect(game.ball.velocity.x).toBeCloseTo(0);
  expect(game.ball.position.x).toBeGreaterThan(-1);
});

describe('the arena changes how it plays', () => {
  const afterHalfASecond = (arena: Parameters<typeof plainArena>[0], velocity: { x: number; y: number; z: number }) => {
    const game = practice({ arena: plainArena(arena) });
    launch(game, { x: 0, y: fair.radius(), z: -3 }, velocity);
    game.play(0.5);
    return game.ball;
  };

  it('a grippy floor slows it sooner', () => {
    const [ice, grass] = [0.1, 2].map((grip) => afterHalfASecond({ floor: { ...usual.floor, grip } }, { x: 6, y: 0, z: 0 }));
    expect(ice!.velocity.x).toBeGreaterThan(grass!.velocity.x + 1);
  });

  it('a bouncy wall sends it back faster', () => {
    const [soft, bouncy] = [0.2, 1].map((bounce) => afterHalfASecond({ walls: { height: 4, bounce } }, { x: 0, y: 0, z: -10 }));
    expect(soft!.velocity.z).toBeGreaterThan(0);
    expect(bouncy!.velocity.z).toBeGreaterThan(soft!.velocity.z * 2);
  });

  it('a bouncy floor throws it higher', () => {
    const heights = [0.5, 1.3].map((bounce) => {
      const game = practice({ arena: plainArena({ floor: { ...usual.floor, bounce } }) });
      launch(game, { x: 3, y: 2, z: -2 }, { x: 0, y: 0, z: 0 });
      game.play(0.7);
      return game.ball.position.y;
    });
    expect(heights[1]).toBeGreaterThan(heights[0]! + 0.3);
  });
});

it('at top speed, never gets through anything, from anywhere, in any direction', () => {
  const arena = plainArena({ pitch: { ...usual.pitch, corner: 0 } });
  const { walls } = arenaShape(arena);
  const speed = cfg('game.ball.topSpeed');
  for (let i = 0; i < 80; i++) {
    const [round, up] = [(i / 80) * Math.PI * 2, (i % 5) * 0.3];
    const game = practice({ arena });
    launch(game, { x: (i % 7) * 1.4 - 4.2, y: 0.5, z: (i % 3) * 2 - 2 }, {
      x: Math.cos(round) * Math.cos(up) * speed, y: Math.sin(up) * speed, z: Math.sin(round) * Math.cos(up) * speed,
    });
    for (let part = 0; part < 60; part++) {
      const events = game.play(1 / 60);
      expect(types(events)).not.toContain('ball-in');
      expect(insideWalls(walls, game.ball.position)).toBe(true);
      expect(game.ball.position.y).toBeGreaterThan(0);
    }
  }
}, 30_000);

it('says what it hit', () => {
  const { goal, hoop, pitch } = usual;
  const line = pitch.length / 2;
  const hits = (position: { x: number; y: number; z: number }, velocity: { x: number; y: number; z: number }) => {
    const game = practice();
    launch(game, position, velocity);
    return types(game.play(0.4));
  };
  const across = { x: 15, y: 0, z: 0 };
  expect(hits({ x: 6, y: 1, z: -3.5 }, across)).toContain('wall');
  expect(hits({ x: 6, y: 0.8, z: goal.width / 2 + 0.085 }, across)).toContain('post');
  expect(hits({ x: 6, y: goal.height + 0.3, z: 1 }, { ...across, y: 1 })).toContain('post');
  expect(hits({ x: 7, y: 0.5, z: 0 }, across)).toContain('net');
  expect(hits({ x: line - hoop.reach - hoop.radius, y: hoop.height + 0.6, z: 0 }, { x: 0, y: -3, z: 0 })).toContain('rim');
  expect(hits({ x: 6, y: hoop.height + 0.5, z: 0 }, across)).toContain('board');
});

describe('a ball that stops', () => {
  const tower = { piece: 'barrier', settings: {}, places: [{ x: 4, y: 0, z: -2, turn: 0, size: 3 }] };

  it('where she cannot reach is put back in play', () => {
    const game = practice({ arena: plainArena({ elements: [tower] }) });
    launch(game, { x: 4, y: 2.5, z: -2 }, { x: 0, y: 0, z: 0 });
    const events = game.play(cfg('game.ball.stuckSeconds') + 2);
    expect(types(events)).toContain('ball-in');
    expect(Math.hypot(game.ball.position.x, game.ball.position.z)).toBeLessThan(1);
  });

  it('in the open is left alone', () => {
    const game = practice();
    launch(game, { x: 4, y: 0.18, z: -2 }, { x: 0, y: 0, z: 0 });
    expect(types(game.play(10))).not.toContain('ball-in');
  });
});

describe('several balls', () => {
  it('knock each other away instead of overlapping', () => {
    const game = practice({ balls: 2 });
    const [one, two] = game.match.state.balls;
    launch(game, { x: -3, y: 0.18, z: 0 }, { x: 8, y: 0, z: 0 });
    two!.position = { x: 0, y: 0.18, z: 0 };
    game.play(1);
    expect(two!.velocity.x).toBeGreaterThan(2);
    expect(two!.position.x - one!.position.x).toBeGreaterThanOrEqual(2 * fair.radius() - 0.01);
  });

  it('are each scored and put back on their own', () => {
    const game = practice({ balls: 3 });
    const [one, two, three] = game.match.state.balls;
    launch(game, { x: 6, y: 0.18, z: 0.5 }, { x: 15, y: 0, z: 0 });
    two!.position = { x: 6, y: 0.18, z: -0.5 };
    two!.velocity = { x: 15, y: 0, z: 0 };
    three!.position = { x: 3, y: 0.18, z: -3 };
    expect(only(game.play(1), 'goal').map(({ ball }) => ball).sort()).toEqual([one!.id, two!.id]);
    expect(three!.live).toBe(true);
    expect(only(game.play(3), 'ball-in')).toHaveLength(2);
    expect(game.match.state.score).toEqual({ blue: 2 });
    expect(Math.hypot(one!.position.x - two!.position.x, one!.position.y - two!.position.y, one!.position.z - two!.position.z))
      .toBeGreaterThan(fair.radius() * 1.9);
  });

  it('are carried one at a time', () => {
    const game = practice({ balls: 2 });
    const [one, two] = game.match.state.balls;
    withBall(game, -3, 0, 'right');
    two!.position = { x: -2, y: 0.18, z: 0 };
    game.play(0.5, { move: { x: 1, z: 0 } });
    expect([one!.holder, two!.holder]).toEqual(['ann', null]);
  });
});

it('is not dragged along by her through a barrier', () => {
  const wall = { piece: 'barrier', settings: {}, places: [{ x: 0, y: 0, z: 0, turn: 90, size: 1 }] };
  const game = practice({ arena: plainArena({ elements: [wall] }) });
  withBall(game, -1.5, 0, 'right');
  game.play(1, { move: { x: 1, z: 0 } });
  expect(game.ball.position.x).toBeLessThan(0);
  put(game, 2, 0, 'right');
  game.play(1);
  expect(game.ball).toMatchObject({ held: 'free' });
  expect(game.ball.position.x).toBeLessThan(0);
});

it('comes to her a little slower when dribbling is set looser', () => {
  const lag = [20, 5].map((follow) => {
    setCfg('game.ball.dribble.follow', follow);
    const game = practice();
    withBall(game, 0, 0, 'right');
    game.play(0.15, { move: { x: 0, z: 1 } });
    return game.ball.position.z - game.ann.position.z;
  });
  expect(lag[0]).toBeGreaterThan(lag[1]!);
});
