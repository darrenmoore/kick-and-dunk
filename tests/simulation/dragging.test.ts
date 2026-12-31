import { afterEach, expect, it } from 'vitest';
import { cfg, resetCfg } from '../../src/content/config.ts';
import { createDragging } from '../../src/simulation/dragging.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { Clock, MatchEvent } from '../../src/simulation/types.ts';
import { setUp } from './bots.ts';
import { plainArena } from './practice.ts';

const arena = plainArena();
const setup = setUp(arena, 1);
const { players } = createMatch(setup).state;
const edge = arena.pitch.length / 2;
afterEach(resetCfg);

const during = (phase: Clock['phase'], half = 1) => ({ players, clock: { phase, half, golden: false, phaseTime: 5, seconds: 50, winner: null } });

/** A match in which nobody has tried anything for as long as it takes. */
function dull() {
  const drags = createDragging(setup);
  drags(during('play'), [], cfg('game.dragging.seconds'));
  return drags;
}
const kick = (player: string, x: number): MatchEvent => ({ type: 'kick', player, ball: 0, strength: 1, at: { x, y: 0, z: 0 } });

it('climbs only while the ball is in play, up to 1', () => {
  const drags = createDragging(setup);
  const half = cfg('game.dragging.seconds') / 2;
  expect(drags(during('play'), [], half)).toBeCloseTo(0.5);
  expect(drags(during('scored'), [], half)).toBeCloseTo(0.5);
  expect(drags(during('kick-off'), [], half)).toBeCloseTo(0.5);
  expect(drags(during('play'), [], half * 3)).toBe(1);
});

it('starts again after a score and in a new half', () => {
  expect(dull()(during('play'), [{ type: 'goal', side: 'right', team: 'blue', player: null, points: 1, long: false, ball: 0, at: { x: edge, y: 0, z: 0 } }], 0)).toBe(0);
  expect(dull()(during('kick-off', 2), [], 0)).toBe(0);
});

it('falls the same for both teams, and only for a shot near where they score', () => {
  const after = (event: MatchEvent) => dull()(during('play'), [event], 0);
  // Blue scores on the right.
  expect(after(kick('blue-1', edge - 3))).toBeLessThan(1);
  expect(after(kick('red-1', 3 - edge))).toBe(after(kick('blue-1', edge - 3)));
  expect(after(kick('blue-1', 3 - edge)), 'by their own goal').toBe(1);
  expect(after(kick('blue-0', edge - 3)), 'a keeper').toBe(1);
  expect(after({ type: 'tackle', player: 'red-1', from: null, at: { x: 0, y: 0, z: 0 } }), 'a tackle that missed').toBe(1);
  expect(after({ type: 'tackle', player: 'red-1', from: 'blue-1', at: { x: 0, y: 0, z: 0 } })).toBeLessThan(1);
});

it('is nothing in practice, which has no clock', () => {
  expect(createDragging(setup)({ players, clock: null }, [], 100)).toBe(0);
});
