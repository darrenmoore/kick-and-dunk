import { afterEach, describe, expect, it, vi } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { createRandom } from '../../src/core/random.ts';
import type { Level, Numbers } from '../../src/simulation/ai/numbers.ts';
import { playMatch, setUp, withoutMoves } from './bots.ts';
import { only, plainArena, practice, types, versus, withBall } from './practice.ts';
import { duel, rest } from './shooting.ts';
import { type TrickName, tryTrick } from './tricks.ts';

/** Nothing wins every time, and what a child does by herself has a chance. Each of these was once a sure goal, or never one. */
const arena = plainArena();
const line = arena.pitch.length / 2;
const full = cfg('game.ball.shotChargeSeconds');
const seeds = (count: number, from = 1) => Array.from({ length: count }, (_, i) => i * 17 + from);
const mean = (list: readonly number[]) => list.reduce((sum, each) => sum + each, 0) / Math.max(1, list.length);

afterEach(resetCfg);
// Hundreds of tries, and the computer may have more to do than this.
vi.setConfig({ testTimeout: 60_000 });

const points = (level: Level, name: TrickName, tries: number) => seeds(tries).map((seed) => tryTrick(duel(arena, level, seed), name, createRandom(seed)).points);
const often = (level: Level, name: TrickName, tries = 60) => mean(points(level, name, tries).map((each) => Number(each > 0)));

describe('a keeper by their own goal', () => {
  it('takes the ball out of somebody\'s hands too', () => {
    for (const level of ['easy', 'medium', 'hard'] as const) expect(often(level, 'carry it in', 40), level).toBeLessThan(0.35);
  });

  it('is not beaten every time by somebody who cuts in along the goal line', () => {
    expect(often('easy', 'cut in, tap')).toBeLessThan(0.9);
    expect(often('medium', 'cut in, tap')).toBeLessThan(0.75);
    expect(often('hard', 'cut in, tap')).toBeLessThan(0.6);
    // But it is a good trick.
    expect(often('easy', 'cut in, tap')).toBeGreaterThan(0.3);
  });

  it('is sometimes beaten by somebody who runs straight in and taps, as a child does', () => {
    const runs = (level: Level) => mean([often(level, 'run in, tap at 3 m', 100), often(level, 'run in, tap at 4.5 m', 100)]);
    expect(runs('easy')).toBeGreaterThan(0.17);
    expect(runs('hard')).toBeGreaterThan(0.05);
    expect(runs('easy')).toBeGreaterThan(runs('hard'));
    expect(often('easy', 'run in, tap at 2 m', 100)).toBeGreaterThan(0.04);
  });

  it('remembers hoops as well', () => {
    const [early, late]: [number[], number[]] = [[], []];
    for (const seed of seeds(80)) {
      const [match, random] = [duel(arena, 'hard', seed), createRandom(seed)];
      for (let i = 0; i < 9; i++) {
        const { points: got } = tryTrick(match, 'throw from 4 m', random);
        (i < 2 ? early : i > 4 ? late : []).push(Number(got > 0));
        rest(match);
      }
    }
    expect(mean(late)).toBeLessThan(mean(early) * 0.8);
  });
});

describe('a throw at the hoop', () => {
  it('is less sure from further away', () => {
    const goesIn = (out: number) => mean(seeds(60).map((seed) => {
      const game = practice({ seed, attacks: { blue: ['right'] } });
      withBall(game, line - out, 0, 'right', 'hands');
      return Number(types([...game.tap('shoot'), ...game.play(2.5)]).includes('hoop'));
    }));
    const [near, far] = [goesIn(3.5), goesIn(8)];
    expect(near).toBeGreaterThan(0.95);
    expect(far).toBeLessThan(0.7);
    expect(far).toBeGreaterThan(0.25);
  });

  it('goes astray more often with an opponent close by', () => {
    const goesIn = (beside: number) => mean(seeds(60).map((seed) => {
      const game = versus(null, { seed });
      for (const [player, z] of [[game.kim, 4], [game.lee, 4], [game.bo, beside]] as const) Object.assign(player.position, { x: line - 5.5, z });
      Object.assign(game.lee.position, { x: -6, z: 4 });
      withBall(game, line - 5, 0, 'right', 'hands');
      return Number(types([...game.tap('shoot'), ...game.all(2)]).includes('hoop'));
    }));
    expect(goesIn(1)).toBeLessThan(goesIn(-4.5) - 0.12);
  });
});

describe('winding up a shot', () => {
  it('slows her down, but a quick tap does not', () => {
    const speed = (held: number) => {
      const game = practice();
      withBall(game, -6, 0, 'right');
      game.play(0.6, { move: { x: 1, z: 0 } });
      game.play(held, { move: { x: 1, z: 0 }, shoot: true });
      return game.ann.velocity.x;
    };
    expect(speed(0.05)).toBeCloseTo(cfg('game.player.runSpeed'), 1);
    expect(speed(full * 0.7)).toBeLessThan(cfg('game.player.runSpeed') * 0.6);
    expect(speed(full * 0.7)).toBeGreaterThan(1);
  });

  /** How far apart 60 shots from the same place cross the goal line, with nobody there. */
  const spread = (z: number, way: { x: number; z: number }, before = way) => {
    setCfg('game.shot.wildHigher', 0);
    const ends = seeds(60).map((seed) => {
      const game = practice({ seed, attacks: { blue: ['right'] } });
      withBall(game, line - 3, z, 'right');
      game.play(full * 0.55, { move: { x: before.x * 0.02, z: before.z * 0.02 }, shoot: true });
      game.play(full * 0.2, { move: { x: way.x * 0.02, z: way.z * 0.02 }, shoot: true });
      game.play(1 / 60, { move: way });
      const { position, velocity } = game.ball;
      return position.z + (velocity.z / velocity.x) * (line - position.x);
    });
    const middle = mean(ends);
    return Math.sqrt(mean(ends.map((end) => (end - middle) ** 2)));
  };

  it('is less exact far away from where the stick points', () => {
    expect(spread(1.6, { x: 0, z: -1 })).toBeGreaterThan(spread(1.6, { x: 1, z: -1 }) * 1.8);
  });

  it('is less exact when the stick moves at the last moment', () => {
    expect(spread(0, { x: 1, z: 1 }, { x: 1, z: -1 })).toBeGreaterThan(spread(0, { x: 1, z: 1 }) * 1.8);
  });
});

describe('a hard shot with an opponent in the way', () => {
  /** Ann shoots at the goal on the right, with Bo two metres in front of her and nobody else near. */
  function shotAt(held: number, seed = 3) {
    const game = versus(null, { seed });
    Object.assign(game.kim.position, { x: -6, z: 4 });
    Object.assign(game.lee.position, { x: -6, z: -4 });
    Object.assign(game.bo.position, { x: line - 4, z: 0 });
    withBall(game, line - 6, 0, 'right');
    const still = { move: { x: 0.02, z: 0 }, shoot: true };
    game.play(held, still);
    return { ...game, events: [...game.play(1 / 60), ...game.all(1)] };
  }

  it('bowls them over at the best moment, and goes on', () => {
    const { events } = shotAt(full * cfg('game.shot.best.at'));
    expect(only(events, 'stumble')).toMatchObject([{ player: 'bo' }]);
    expect(only(events, 'control')).toEqual([]);
    expect(types(events)).toContain('goal');
  });

  it('is simply taken when it was an ordinary one', () => {
    const { events, bo } = shotAt(0.05);
    expect(types(events)).not.toContain('stumble');
    expect(bo.ball).not.toBeNull();
  });

  it('cannot be stopped by pressing a button at the right time either', () => {
    const game = versus(null, { seed: 3 });
    Object.assign(game.lee.position, { x: -6, z: -4 });
    Object.assign(game.bo.position, { x: line - 4, z: 0 });
    withBall(game, line - 6, 0, 'right');
    game.play(full * cfg('game.shot.best.at'), { move: { x: 0.02, z: 0 }, shoot: true });
    const events = Array.from({ length: 30 }, (_, i) => game.all(1 / 60, { bo: { pass: i % 2 === 0 } })).flat();
    expect(only(events, 'control')).toEqual([]);
  });

  it('comes off them high in the air when it was held too long', () => {
    const highest = Math.max(...seeds(6).map((seed) => {
      const game = versus(null, { seed });
      Object.assign(game.lee.position, { x: -6, z: -4 });
      Object.assign(game.bo.position, { x: line - 4.6, z: 0 });
      withBall(game, line - 6, 0, 'right');
      game.play(full * 1.4, { move: { x: 0.02, z: 0 }, shoot: true });
      let top = 0;
      for (let i = 0; i < 50; i++) {
        game.all(1 / 60);
        if (game.bo.action === 'stumble') top = Math.max(top, game.ball.position.y);
      }
      return top;
    }));
    expect(highest).toBeGreaterThan(1.5);
  });
});

describe('a low number for aim', () => {
  /** What the other team does with its shots, against the same keeper. */
  const shots = (aim: Numbers['aim']) => {
    for (const [name, value] of Object.entries({ aim, hoops: 0 })) setCfg(`difficulty.levels.medium.${name as 'aim'}`, value);
    const all = { kick: 0, goal: 0 };
    for (const seed of seeds(10)) {
      playMatch(withoutMoves(setUp(arena, seed, 2, { secondsPerHalf: 60 })), 'medium', 'clumsy', (_, events) => {
        all.kick += only(events, 'kick').filter(({ player }) => player === 'red-1').length;
        all.goal += only(events, 'goal').filter(({ player }) => player === 'red-1').length;
      });
    }
    return all.goal / all.kick;
  };

  it('scores clearly less often', () => {
    expect(shots(0)).toBeLessThan(shots(1) * 0.75);
  });
});
