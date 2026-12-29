import { afterEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { launch, only, plainArena, practice, put, sureShots, types, withBall } from './practice.ts';

const { pitch, goal, hoop } = plainArena();
const line = pitch.length / 2;
const rim = { x: line - hoop.reach, y: hoop.height, z: 0 };

afterEach(resetCfg);

describe('a goal', () => {
  it('counts when the fastest ball crosses the line within one step', () => {
    const game = practice();
    launch(game, { x: line - 0.01, y: 0.5, z: 0 }, { x: cfg('game.ball.topSpeed'), y: 0, z: 0 });
    expect(only(game.play(1 / 60), 'goal')).toMatchObject([{ side: 'right', team: 'blue', points: 1 }]);
    expect(game.match.state.score).toEqual({ blue: 1 });
  });

  it('counts at the left end too', () => {
    const game = practice();
    launch(game, { x: -5, y: 0.5, z: 0.5 }, { x: -15, y: 1, z: 0 });
    expect(only(game.play(1), 'goal')).toMatchObject([{ side: 'left' }]);
  });

  it('counts once, however the ball rolls about in the net', () => {
    const game = practice();
    launch(game, { x: 6, y: 0.18, z: 0 }, { x: 20, y: 2, z: 3 });
    expect(only(game.play(cfg('game.ball.backSeconds') - 0.1), 'goal')).toHaveLength(1);
  });

  it('does not count over the bar or past the post, and the ball stays in play', () => {
    for (const [y, z] of [[goal.height + 0.5, 0.5], [0.5, goal.width / 2 + 0.5]] as const) {
      const game = practice();
      launch(game, { x: 7, y, z }, { x: 20, y: 0, z: 0 });
      expect(types(game.play(1))).not.toContain('goal');
      expect(game.ball.live).toBe(true);
      expect(game.ball.position.x).toBeLessThan(line);
    }
  });

  it('is left lying in the net, however hard the shot', () => {
    for (const x of [0, 3, 6]) {
      for (const held of [0.05, 0.4, 1]) {
        const game = practice();
        withBall(game, x, 0, 'right');
        game.play(held, { shoot: true });
        const events = game.play(1.2);
        expect(types(events)).toContain('goal');
        expect(game.ball.live).toBe(false);
        expect(line - game.ball.position.x, `shot from ${x} held ${held}`).toBeLessThan(0.3);
      }
    }
  });

  it('keeps the ball under the roof of the net', () => {
    for (const up of [8, 14, 25]) {
      const game = practice();
      launch(game, { x: line - 0.2, y: 0.5, z: 0 }, { x: 5, y: up, z: 0 });
      let highest = 0;
      for (let i = 0; i < 60; i++) {
        game.play(1 / 60);
        highest = Math.max(highest, game.ball.position.y);
      }
      expect(game.ball.live).toBe(false);
      expect(highest).toBeLessThan(goal.height + 0.1);
    }
  });

  it('counts when she dribbles it in', () => {
    const game = practice();
    withBall(game, 7, 0, 'right');
    expect(only(game.play(1, { move: { x: 1, z: 0 } }), 'goal')).toHaveLength(1);
    expect(game.ann.ball).toBeNull();
  });

  it('goes to the team that scores in that end, whoever touched the ball', () => {
    const game = practice({
      players: [{ id: 'ann', team: 'blue', role: 'player' }, { id: 'bo', team: 'red', role: 'player' }],
      attacks: { blue: ['right'], red: ['left'] },
    });
    withBall(game, -6, 0, 'left');
    game.play(0.4, { shoot: true });
    expect(only(game.play(1), 'goal')).toMatchObject([{ side: 'left', team: 'red', player: 'ann' }]);
    expect(game.match.state.score).toEqual({ blue: 0, red: 1 });
  });

  it('puts the ball back at the middle soon after, while she can still run about', () => {
    const game = practice();
    withBall(game, 5, 0, 'right');
    game.tap('shoot');
    expect(types(game.play(0.6))).toContain('goal');
    expect(game.ann.action).toBe('celebrate');
    const before = game.ann.position.x;
    const events = game.play(cfg('game.ball.backSeconds'), { move: { x: -1, z: 0.4 } });
    expect(game.ann.position.x).toBeLessThan(before - 3);
    expect(only(events, 'ball-in')).toMatchObject([{ at: { x: 0, z: 0 } }]);
    expect(game.ball.live).toBe(true);
  });
});

describe('a hoop', () => {
  it('counts once when the ball drops through from above', () => {
    const game = practice();
    launch(game, { ...rim, x: rim.x - 0.1, y: rim.y + 1 }, { x: 0, y: 0, z: 0 });
    expect(only(game.play(1.5), 'hoop')).toMatchObject([{ side: 'right', team: 'blue' }]);
  });

  it('lets the ball fall down through the net, however far it was thrown from', () => {
    setCfg('game.aim.wobble', 0);
    for (const x of [6, 3, 0, -3]) {
      const game = practice();
      withBall(game, x, 0, 'right', 'hands');
      game.tap('shoot');
      while (game.ball.live) game.play(1 / 60);
      while (game.ball.position.y > hoop.height - 0.6) game.play(1 / 60);
      expect(Math.hypot(game.ball.position.x - rim.x, game.ball.position.z), `thrown from ${x}`).toBeLessThan(hoop.radius);
    }
  });

  it('counts when the fastest ball comes down through it', () => {
    const game = practice();
    launch(game, { ...rim, y: rim.y + 0.1 }, { x: 0, y: -cfg('game.ball.topSpeed'), z: 0 });
    expect(only(game.play(1 / 60), 'hoop')).toHaveLength(1);
  });

  it.each([5, 8, 12, 20, 32])('does not count from below, at %i metres a second', (speed) => {
    const game = practice();
    launch(game, { ...rim, y: 1 }, { x: 0, y: speed, z: 0 });
    expect(types(game.play(3))).not.toContain('hoop');
  });

  it('does not count when the ball falls past the outside of the rim', () => {
    const game = practice();
    launch(game, { ...rim, x: rim.x - hoop.radius - 0.25, y: rim.y + 1 }, { x: 0, y: 0, z: 0 });
    expect(types(game.play(1.5))).not.toContain('hoop');
  });

  it('is worth more from far away', () => {
    setCfg('game.aim.wobble', 0);
    const points = [3, -1].map((x) => {
      const game = practice();
      withBall(game, x, 0, 'right', 'hands');
      game.tap('shoot');
      return only(game.play(2.5), 'hoop')[0]?.points;
    });
    expect(points).toEqual([2, 3]);
  });
});

describe('aim help', () => {
  const inFront = [3, 4, 5, 6, 7, 8].flatMap((x) => [-1.5, -0.7, 0, 0.7, 1.5].map((z) => [x, z] as const));

  it('makes every tap of X towards an empty goal go in, and most of them facing across it', () => {
    const share = (facing: 'right' | 'camera' | 'back') => inFront.filter(([x, z], i) => {
      const game = practice({ seed: i * 17 + 1 });
      withBall(game, x, z, facing);
      game.tap('shoot');
      return only(game.play(1.2), 'goal').length > 0;
    }).length / inFront.length;
    expect(share('right')).toBe(1);
    expect((share('camera') + share('back')) / 2).toBeGreaterThan(0.6);
  });

  it('drops throws in from everywhere near the hoop, even from right under it or behind the board', () => {
    const missed = [4, 6, 7, 8].flatMap((x) => [-4, -2, 0, 2, 4].map((z) => {
      const game = practice();
      withBall(game, x, z, 'right', 'hands');
      game.tap('shoot');
      return { x, z, hoops: only(game.play(2.5), 'hoop').length };
    })).filter(({ hoops }) => hoops === 0);
    expect(missed).toEqual([]);
  });

  it('is less sure of a throw from far away', () => {
    const rate = (x: number) => Array.from({ length: 30 }, (_, seed) => {
      const game = practice({ seed });
      withBall(game, x, 1, 'right', 'hands');
      game.tap('shoot');
      return only(game.play(2.5), 'hoop').length;
    }).filter(Boolean).length / 30;
    expect(rate(3)).toBeGreaterThan(0.95);
    expect(rate(-4)).toBeLessThan(0.7);
    expect(rate(-4)).toBeGreaterThan(0.05);
  });

  it('only leans towards the ends her team scores in', () => {
    const game = practice({ attacks: { blue: ['right'] } });
    withBall(game, -5, 3, 'left');
    game.play(0.3, { shoot: true });
    game.play(1 / 60);
    expect(game.ball.velocity.z).toBeCloseTo(0);
    expect(game.ball.velocity.x).toBeLessThan(0);
  });
});

it('keeps the ball at her feet when she only taps X far from the goal, however often, so that mashing gives nothing away', () => {
  const game = practice({ attacks: { blue: ['right'] } });
  withBall(game, -6, 1, 'right');
  const events = Array.from({ length: 12 }, () => game.tap('shoot')).flat();
  expect(types(events)).toContain('touch');
  expect(types(events)).not.toContain('kick');
  expect(game.ann.ball).not.toBeNull();
  // Held longer it is a shot from anywhere.
  game.play(0.4, { shoot: true });
  expect(types(game.play(0.1))).toContain('kick');
});

describe('a near miss', () => {
  it('is called when a shot comes back off the post, but not when it goes in off it', () => {
    setCfg('game.aim.goalHelp', 0);
    sureShots();
    const shotFrom = (z: number) => {
      const game = practice();
      withBall(game, 6, z, 'right');
      game.tap('shoot');
      return types(game.play(1.5));
    };
    expect(shotFrom(goal.width / 2 + 0.1)).toEqual(expect.arrayContaining(['post', 'near-miss']));
    const inOffThePost = shotFrom(goal.width / 2 - 0.135);
    expect(inOffThePost).toEqual(expect.arrayContaining(['post', 'goal']));
    expect(inOffThePost).not.toContain('near-miss');
  });

  it('is not called for a ball that only rolls against the post', () => {
    const game = practice();
    launch(game, { x: 7, y: 0.18, z: goal.width / 2 + 0.1 }, { x: 5, y: 0, z: 0 });
    put(game, -6, 3, 'left');
    expect(types(game.play(1.5))).not.toContain('near-miss');
  });
});
