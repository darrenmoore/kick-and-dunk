import { afterEach, describe, expect, it, vi } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { bestMoment } from '../../src/simulation/shot.ts';
import { createBots } from '../../src/simulation/ai/bot.ts';
import type { Level } from '../../src/simulation/ai/numbers.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { MatchSetup } from '../../src/simulation/types.ts';
import { only, plainArena, practice, types, versus, withBall } from './practice.ts';
import { duel, rest, type Try, tryShot } from './shooting.ts';

const arena = plainArena();
const { goal } = arena;
const line = arena.pitch.length / 2;
const full = cfg('game.ball.shotChargeSeconds');
const best = cfg('game.shot.best.at') * full;
const seeds = (count: number) => Array.from({ length: count }, (_, i) => i * 17 + 1);

/** One shot with nobody else there. */
function alone(held: number, seed = 1, x = 4, z = 0) {
  const game = practice({ seed, attacks: { blue: ['right'] } });
  withBall(game, x, z, 'right');
  const events = game.play(held, { shoot: true });
  events.push(...game.play(1 / 60));
  const [kick] = only(events, 'kick');
  return { kick, start: { ...game.ball.velocity }, events: [...events, ...game.play(1.5)] };
}

afterEach(resetCfg);
// Hundreds of shots, and the computer may have more to do than this.
vi.setConfig({ testTimeout: 30_000 });

const goals = (level: Level, what: Try, tries = 40) =>
  seeds(tries).filter((seed) => tryShot(duel(arena, level, seed), what).ending === 'goal').length / tries;

describe('the bar', () => {
  it('has a best moment before it is full, and says how a shot was let go', () => {
    const { from, to } = bestMoment();
    expect(to).toBeLessThan(1);
    expect(alone(((from + to) / 2) * full).kick?.timing).toBe('perfect');
    expect(alone((from - 0.1) * full).kick?.timing).toBeUndefined();
    expect(alone(full * 1.5).kick?.timing).toBe('wild');
  });

  it('never sends two shots to the same place, and one held too long much further apart', () => {
    const spread = (held: number) => {
      const ways = seeds(30).map((seed) => { const { x, z } = alone(held, seed).start; return z / x; });
      expect(new Set(ways).size).toBe(30);
      return Math.max(...ways) - Math.min(...ways);
    };
    expect(spread(full * 1.5)).toBeGreaterThan(spread(best) * 2);
  });

  it('puts a shot at the best moment into an empty goal from anywhere in front', () => {
    for (const z of [-2, 0, 2]) {
      expect(seeds(15).map((seed) => types(alone(best, seed, 5, z).events).includes('goal'))).not.toContain(false);
    }
  });

  it('may send one that was held too long over the bar, or against it', () => {
    const wild = seeds(60).map((seed) => types(alone(full * 1.5, seed, 1.5, 2.5).events));
    expect(wild.some((events) => events.includes('goal'))).toBe(true);
    expect(wild.some((events) => !events.includes('goal'))).toBe(true);
  });
});

it('sends a hard shot that hits the bar back up in the air', () => {
  const ups: number[] = [];
  for (const seed of seeds(250)) {
    const game = practice({ seed, attacks: { blue: ['right'] } });
    withBall(game, 4, 0, 'right');
    game.play(full * 1.5, { shoot: true });
    for (let i = 0; i < 40; i++) {
      const [post] = only(game.play(1 / 60), 'post');
      if (post && post.at.y > goal.height && game.ball.velocity.x < 0) ups.push(game.ball.velocity.y);
      if (post) break;
    }
  }
  expect(ups.length).toBeGreaterThan(2);
  expect(Math.min(...ups)).toBeGreaterThan(cfg('game.shot.offTheBar.up') - 2);
});

describe('a keeper', () => {
  /** Bo has just shot at Kim's goal. Ann is out of the way. */
  function shot({ z = 0, y = 0.8, speed = 14 } = {}) {
    const game = versus();
    Object.assign(game.ann.position, { x: 6, z: 4 });
    Object.assign(game.bo.position, { x: 6, z: -4 });
    Object.assign(game.ball, { position: { x: -5, y, z }, velocity: { x: -speed, y: 1, z: 0 }, lastTouch: 'bo' });
    return game;
  }

  it('is beaten by a dive the wrong way, and is seen to be', () => {
    const { all, kim } = shot({ z: 0.3 });
    const events = [...all(0.02, { kim: { shoot: true, move: { x: 0, z: -1 } } }), ...all(0.45)];
    expect(only(events, 'fooled')).toMatchObject([{ player: 'kim', how: 'wrong-way' }]);
    expect(types(events).indexOf('fooled')).toBe(types(events).indexOf('goal') + 1);
    expect(kim.action).toBe('fooled');
  });

  it('may dive while somebody still winds up the shot, but only for a guess', () => {
    const game = versus();
    Object.assign(game.ann.position, { x: 6, z: 4 });
    Object.assign(game.kim.position, { x: -8, z: 0 });
    Object.assign(game.bo.position, { x: -4, z: 0 });
    game.bo.facing = -Math.PI / 2;
    Object.assign(game.ball.position, { x: -4.4, y: 0.18, z: 0 });
    const early = { kim: { shoot: true, move: { x: 0, z: 1 } } };
    game.all(0.3);
    expect(types(game.all(0.1, early))).toContain('jump');
    game.all(1);
    game.all(0.2, { bo: { shoot: true } });
    expect(types(game.all(0.05, { bo: { shoot: true }, ...early }))).toContain('dive');
    expect(only(game.all(0.8), 'fooled')).toMatchObject([{ player: 'kim', how: 'early' }]);
  });

  it('gets further with arms and legs out, but leaves a gap between the legs', () => {
    const big = { kim: { special: true } };
    const beside = { z: cfg('game.keeper.reach') + 0.12, y: 0.6 };
    expect(types(shot(beside).all(0.6))).toContain('goal');
    expect(types([...shot(beside).all(0.6, big)])).not.toContain('goal');
    const through = shot({ y: 0.2, speed: 20 }).all(0.6, big);
    expect(only(through, 'fooled')).toMatchObject([{ how: 'legs' }]);
  });

  it('punches a wild one up high, where everybody wants it', () => {
    const highest = (held: number) => {
      const heights = seeds(12).map((seed) => {
        const { match, step } = duel(arena, 'hard', seed);
        const { ending } = tryShot({ match, step, pitch: arena.pitch, side: 1 }, { out: 5, z: 0, stick: 'right', held });
        let top = 0;
        for (let i = 0; i < 60; i++) {
          step({ move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false });
          top = Math.max(top, match.state.balls[0]?.position.y ?? 0);
        }
        return ending === 'saved' && match.state.balls[0]?.held === 'free' ? top : 0;
      });
      return Math.max(...heights);
    };
    expect(highest(full * 1.4)).toBeGreaterThan(highest(best) + 0.8);
  });
});

describe('a computer keeper', () => {
  it('stops most shots straight from the front, but not all', () => {
    const straight = { out: 5, z: 0, stick: 'right', held: best } as const;
    for (const [level, least, most] of [['easy', 0.25, 0.8], ['medium', 0.15, 0.7], ['hard', 0.1, 0.55]] as const) {
      const share = goals(level, straight, 60);
      expect(share, level).toBeGreaterThan(least);
      expect(share, level).toBeLessThan(most);
    }
  });

  it('is never sure to be beaten, not from the owner\'s own corner and not with full power', () => {
    for (const held of [best, full * 1.02]) {
      expect(goals('easy', { out: 4, z: 3.6, stick: 'up', held })).toBeLessThan(0.93);
      expect(goals('hard', { out: 4, z: 3.6, stick: 'up', held })).toBeLessThan(0.65);
    }
  });

  it('gives a shot at the best moment a better chance than any other', () => {
    const from = (held: number) => (['up-right', 'right', 'down-right'] as const).reduce((sum, stick) => sum + goals('medium', { out: 5.5, z: 1.2, stick, held }, 40), 0);
    expect(from(best)).toBeGreaterThan(from(full * 1.02));
    expect(from(best)).toBeGreaterThan(from(0.05));
  });

  it.each([
    { name: 'the owner\'s corner', trick: { out: 4, z: 3.6, stick: 'up', held: best } },
    { name: 'in front', trick: { out: 5, z: 0, stick: 'up-right', held: best } },
  ] as const)('learns the trick that keeps working: $name', ({ trick }) => {
    const early: boolean[] = [];
    const late: boolean[] = [];
    for (const seed of seeds(20)) {
      const match = duel(arena, 'medium', seed);
      for (let i = 0; i < 8; i++) {
        const { ending } = tryShot(match, trick);
        if (i === 0 || i > 2) (i === 0 ? early : late).push(ending === 'goal');
        rest(match);
      }
    }
    const share = (list: boolean[]) => list.filter(Boolean).length / list.length;
    expect(share(early)).toBeGreaterThan(0.4);
    expect(share(late)).toBeLessThan(share(early) * 0.6);
  });

  it('comes out towards somebody who takes long over a shot', () => {
    const out = (held: number) => {
      const { match, step } = duel(arena, 'hard', 3);
      let nearest = line;
      const watched = { match, pitch: arena.pitch, side: 1, step: (ann: Parameters<typeof step>[0]) => {
        const events = step(ann);
        if (match.state.players[0]?.charge) nearest = Math.min(nearest, match.state.players[1]?.position.x ?? line);
        return events;
      } };
      tryShot(watched, { out: 6, z: 0, stick: 'right', held });
      return line - nearest;
    };
    for (const what of ['early', 'spreads'] as const) setCfg(`difficulty.means.keeper.${what}`, { none: 0, full: 0 });
    expect(out(1.8)).toBeGreaterThan(out(0.3) + 0.4);
  });

  it('sees a shot late when somebody is in the way', () => {
    const stand = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };
    /** Out of 40 shots from the middle of the pitch. Bo stands in the line of sight, or far to the side, and never in the way of the ball. */
    const stopped = (beside: number) => seeds(40).filter((seed) => {
      const { match, step } = duel(arena, 'medium', seed, true);
      const [ann, lee, bo] = match.state.players;
      const [ball] = match.state.balls;
      if (!ann || !lee || !bo || !ball) throw new Error('Nobody there');
      const wait = () => {
        Object.assign(ann.position, { x: 0, z: 5 });
        Object.assign(lee.position, { x: line - 1, z: 0 });
        Object.assign(bo.position, { x: line - 3, z: beside });
        Object.assign(ball, { position: { x: 0, y: 0.5, z: 0.1 }, velocity: { x: 0, y: 0, z: 0 }, lastTouch: 'ann' });
      };
      for (let i = 0; i < 30; i++) {
        wait();
        step(stand);
      }
      wait();
      ball.velocity = { x: 17, y: 2, z: -2.6 };
      return !Array.from({ length: 40 }, () => step(stand)).flat().some(({ type }) => type === 'goal');
    }).length;
    setCfg('ai.play.keeper.hiddenBy', 1.6);
    expect(stopped(1.45)).toBeLessThan(stopped(-4) - 8);
  });

  it('can be fooled in every way there is', () => {
    const seen = new Set<string>();
    for (const seed of seeds(60)) {
      for (const stick of ['right', 'up-right'] as const) {
        for (const held of [full / 4, best]) {
          const { events } = tryShot(duel(arena, 'easy', seed), { out: 5, z: 0, stick, held });
          for (const { how } of only(events, 'fooled')) seen.add(how);
        }
      }
    }
    expect([...seen].sort()).toEqual(['early', 'legs', 'wrong-way']);
  });
});

it('makes the computer let go nearer to the bright stripe the better it is', () => {
  // Lee in blue only stands there, so all shots come from the computer.
  const setup = (seed: number): MatchSetup => ({
    arena, seed, points: { goal: 1, hoop: 2, longHoop: 3 }, attacks: { blue: ['right'], red: ['left'] },
    players: [{ id: 'kim', team: 'blue', role: 'keeper' }, { id: 'bo', team: 'red', role: 'player' }],
  });
  setCfg('ai.play.quickShots', 0);
  for (const level of ['easy', 'hard'] as const) setCfg(`difficulty.levels.${level}.hoops`, 0);
  /** How far from the middle of the stripe they let go, on average. */
  const misses = (level: Level) => {
    const list: number[] = [];
    for (const seed of seeds(14)) {
      const each = setup(seed);
      const match = createMatch(each);
      const bots = createBots(each, { people: [], difficulty: level, seed });
      let charge = 0;
      for (let i = 0; i < 60 * 30; i++) {
        const kicks = only(match.step(bots.commands(match.state)), 'kick').filter(({ player }) => player === 'bo');
        if (kicks.length > 0) list.push(Math.abs(charge - cfg('game.shot.best.at')));
        charge = match.state.players[1]?.charge ?? 0;
      }
    }
    expect(list.length).toBeGreaterThan(20);
    return list.reduce((sum, each) => sum + each, 0) / list.length;
  };
  expect(misses('hard')).toBeLessThan(misses('easy') - 0.02);
}, 20_000);
