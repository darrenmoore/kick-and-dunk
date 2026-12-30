import { afterEach, describe, expect, it, vi } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { createRandom } from '../../src/core/random.ts';
import { gives } from '../../src/simulation/assist.ts';
import { shotVelocity } from '../../src/simulation/aim.ts';
import { arenaShape } from '../../src/simulation/arena_shape.ts';
import { against, behind, numbersOf, withFriends } from '../../src/simulation/ai/numbers.ts';
import { newBall } from '../../src/simulation/ball.ts';
import { keeperReaches } from '../../src/simulation/keeper.ts';
import type { Timing } from '../../src/simulation/shot.ts';
import { playMatch, setUp } from './bots.ts';
import { only, plainArena, versus } from './practice.ts';

/** Numbers that nobody would miss if the code stopped reading them, or somebody typed them the wrong way round. */
const arena = plainArena();
const line = arena.pitch.length / 2;
const seeds = (count: number) => Array.from({ length: count }, (_, i) => i * 17 + 1);
const mean = (list: readonly number[]) => list.reduce((sum, each) => sum + each, 0) / list.length;

afterEach(resetCfg);
vi.setConfig({ testTimeout: 60_000 });

describe('help with a shot', () => {
  const ends = arenaShape(arena).ends.filter(({ direction }) => direction === 1);
  /** Where 80 of them cross the line, from five metres out and facing well to one side of the goal. */
  const crossing = (help: number) => seeds(80).map((seed) => {
    const from = { x: line - 5, y: 0.2, z: 0 };
    const { x, z } = shotVelocity(from, Math.PI / 4, ends, 0.5, createRandom(seed), gives(help));
    return from.z + (z / x) * 5;
  });
  const spread = (list: readonly number[]) => Math.max(...list) - Math.min(...list);

  it('is a shot that is less far off, nearer to the post, and still inside', () => {
    const [without, much] = [crossing(0), crossing(1)];
    expect(spread(much)).toBeLessThan(spread(without) * 0.6);
    expect(Math.abs(mean(much))).toBeGreaterThan(Math.abs(mean(without)) + 0.05);
    expect(Math.max(...much.map(Math.abs))).toBeLessThan(arena.goal.width / 2 - cfg('game.ball.radius') * 0.5);
  });
});

it('is a better keeper behind her and a worse one in front of her, just as far as the numbers say', () => {
  const numbers = numbersOf('medium');
  const now = { help: { ann: 1 }, sharper: 0 };
  const { gives: { keeper: hers }, takes: { keeper: theirs } } = cfg('difficulty.assist');
  expect(behind(numbers, now, ['ann']).keeper).toBeCloseTo(numbers.keeper + hers, 5);
  expect(against(numbers, now, ['ann']).keeper).toBeCloseTo(numbers.keeper - theirs, 5);
  expect(Math.min(hers, theirs)).toBeGreaterThan(0.1);
});

it('is easier against somebody with 0 for a number than with 1, whichever it is', () => {
  const { reactions, aim, keeper } = cfg('difficulty.means');
  const { strays, early, panics, wrongWay, legs, dives, guardsHoop, blocksDunk, watches, reads, comesOut } = keeper;
  const { reactionSeconds, hesitateSeconds, kickOffSeconds, keeperSeconds } = reactions;
  const less = { reactionSeconds, hesitateSeconds, kickOffSeconds, keeperSeconds, ...aim, strays, early, panics, wrongWay, legs };
  for (const [name, { none, full }] of Object.entries(less)) expect(full, name).toBeLessThan(none);
  for (const [name, { none, full }] of Object.entries({ dives, guardsHoop, blocksDunk, watches, reads, comesOut })) expect(full, name).toBeGreaterThan(none);
});

describe('a shot at the best moment', () => {
  it('gets past a keeper who would have reached an ordinary one', () => {
    const { reach } = cfg('game.keeper');
    const { lee } = versus();
    const isReached = (timing: Timing | null) => {
      const ball = newBall(0, { x: lee.position.x, y: 0.5, z: lee.position.z + reach * 0.96 });
      ball.timing = timing;
      return keeperReaches(lee, ball);
    };
    expect([isReached(null), isReached('wild'), isReached('perfect')]).toEqual([true, true, false]);
  });
});

it('gives her side less help for every friend from the computer, and none less without friends', () => {
  const plain = numbersOf('medium');
  for (const who of ['friend', 'their keeper', 'the others'] as const) expect(withFriends(plain, { friends: 0, level: 'medium', who })).toEqual(plain);
  const [one, three] = [1, 3].map((friends) => ({
    aim: withFriends(plain, { friends, level: 'medium', who: 'friend' }).aim, keeper: withFriends(plain, { friends, level: 'medium', who: 'their keeper' }).keeper, others: withFriends(plain, { friends, level: 'medium', who: 'the others' }).reactions,
  }));
  expect(one?.aim).toBeLessThan(plain.aim);
  expect(three?.aim).toBeLessThan(one?.aim ?? 0);
  expect(one?.keeper).toBeLessThan(plain.keeper);
  expect(three?.keeper).toBeLessThan(one?.keeper ?? 0);
  expect(one?.others).toBeGreaterThan(plain.reactions);
  expect(three?.others).toBeGreaterThan(one?.others ?? 1);
});

it('fools her own keeper less often than theirs, as far as the number says', () => {
  setCfg('ai.herKeeper', 'easy');
  /** How often her keeper was seen to be fooled in a few matches. */
  const fooled = (silly: number) => {
    setCfg('ai.herKeeperSilly', silly);
    let count = 0;
    for (const seed of seeds(6)) {
      playMatch(setUp(arena, seed, 2, { secondsPerHalf: 60 }), 'hard', 'clumsy', (_, events) => void (count += only(events, 'fooled').filter(({ player }) => player === 'blue-0').length));
    }
    return count;
  };
  expect(cfg('ai.herKeeperSilly')).toBeLessThan(1);
  const [never, often] = [fooled(0), fooled(1.5)];
  expect(often).toBeGreaterThan(3 + never * 1.5);
});
