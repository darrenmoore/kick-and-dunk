import { expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';

const sliders = (['game', 'difficulty', 'camera', 'excitement'] as const).flatMap((file) =>
  cfg(`${file}.tuning`).flatMap((group) => group.sliders.map((slider) => ({ ...slider, file }))));

it.each(sliders.map((slider) => [`${slider.file}.${slider.setting}`, slider] as const))('the slider for %s can show what is in the file', (_name, { file, setting, min, max }) => {
  const value = setting.replace('{level}', 'levels.easy').replace('{style}', 'styles.japan').split('.').reduce<unknown>((at, key) => (at && typeof at === 'object' ? Object.entries(at).find(([name]) => name === key)?.[1] : undefined), cfg(file));

  expect(value).toBeGreaterThanOrEqual(min);
  expect(value).toBeLessThanOrEqual(max);
});
