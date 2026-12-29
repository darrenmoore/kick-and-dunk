import { expect, test } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { createKeepUp } from '../../src/presentation/keep_up.ts';

/** Ten seconds of pictures that each take as long as `each` says for the share of dots being drawn. */
function watch(keepUp: ReturnType<typeof createKeepUp>, each: (share: number) => number) {
  for (let time = 0; time < 10;) {
    const seconds = each(keepUp.share);
    keepUp.saw(seconds);
    time += seconds;
  }
  return keepUp.share;
}

test('the sharp picture stays while pictures come fast enough', () => {
  expect(watch(createKeepUp(), () => 1 / 60)).toBe(1);
});

test('a slow graphics card gets fewer dots until it keeps up, and never fewer than the least', () => {
  const some = watch(createKeepUp(), (share) => 0.026 * share ** 2);
  expect(some).toBeLessThan(1);
  expect(some).toBeGreaterThan(cfg('effects.keepUp.least'));

  const keepUp = createKeepUp();
  for (let i = 0; i < 5; i++) watch(keepUp, (share) => 0.2 * share ** 2);
  expect(keepUp.share).toBeLessThan(0.7);
  expect(keepUp.share).toBeGreaterThanOrEqual(cfg('effects.keepUp.least'));
});

test('if fewer dots do not help, the sharp picture comes back and stays', () => {
  const keepUp = createKeepUp();
  watch(keepUp, () => 0.04);
  expect(watch(keepUp, () => 0.04)).toBe(1);
});
