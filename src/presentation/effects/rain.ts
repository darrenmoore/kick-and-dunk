import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { createStreaks } from './shared/streaks.ts';

/** Seconds it takes to begin and to stop. */
const BEGINS = 0.4, STOPS = 1.2;

/** A shower over the whole stage, which stops by itself. */
const rain: Effect = {
  label: 'Rain',
  seconds: () => cfg('effects.rain.seconds'),
  shownAt: 'ball',
  closeUp: 3,
  build({ random, quality }) {
    const { drops, dropsOnLow, across, deep, high } = cfg('effects.rain');
    const streaks = createStreaks(quality === 'low' ? dropsOnLow : drops, { across, deep, high }, random);
    return {
      object: streaks.object,
      // Rain has no colour or strength of its own.
      start() {},
      draw(age) {
        const { seconds, speed, length, width, cover } = cfg('effects.rain');
        streaks.draw({ age, speed, length, width, cover: cover * Math.max(0, Math.min(1, age / BEGINS, (seconds - age) / STOPS)) });
      },
    };
  },
};
export default rain;
