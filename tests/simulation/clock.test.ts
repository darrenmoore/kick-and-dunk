import { expect, it } from 'vitest';
import { createStepper } from '../../src/core/clock.ts';
import { createRandom } from '../../src/core/random.ts';

it('takes sixty steps in a second, whatever the frame rate', () => {
  for (const frames of [24, 60, 144]) {
    const clock = createStepper(60);
    const steps = Array.from({ length: frames }, () => clock.advance(1 / frames).steps).reduce((sum, count) => sum + count, 0);
    expect(steps).toBeGreaterThanOrEqual(59);
    expect(steps).toBeLessThanOrEqual(60);
  }
});

it('says how far it is between two steps', () => {
  const clock = createStepper(60);
  expect(clock.advance(0.5 / 60)).toEqual({ steps: 0, between: expect.closeTo(0.5) });
  expect(clock.advance(0.75 / 60)).toEqual({ steps: 1, between: expect.closeTo(0.25) });
});

it('forgets a long stall instead of racing to catch up', () => {
  const clock = createStepper(60);
  expect(clock.advance(30).steps).toBeLessThan(10);
  expect(clock.advance(1 / 60).steps).toBeLessThanOrEqual(2);
});

it('gives the same chances for the same seed, spread evenly', () => {
  const [one, same, other] = [createRandom(7), createRandom(7), createRandom(8)].map((random) => Array.from({ length: 1000 }, random));
  expect(one).toEqual(same);
  expect(one).not.toEqual(other);
  expect(Math.min(...one!)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...one!)).toBeLessThan(1);
  expect(one!.reduce((sum, value) => sum + value, 0) / 1000).toBeCloseTo(0.5, 1);
});
