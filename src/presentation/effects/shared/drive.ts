import { cfg } from '../../../content/config.ts';
import { isCalm } from '../../library/lettering.ts';

/** Where the open-top bus is after `age` seconds. Whoever is on it uses it too. The street goes by behind it, so it hardly moves. */
export function busAt(age: number, calm = isCalm()): { x: number; y: number; tilt: number } {
  const { from, arriveSeconds, sway } = cfg('ending.effects.bus');
  const left = 1 - Math.min(1, age / arriveSeconds);
  const still = calm ? 0.25 : 1;
  return {
    x: calm ? 0 : from * left ** 3 + Math.sin(age * 0.8) * sway * (1 - left),
    y: (Math.sin(age * 7.3) * 0.012 + Math.max(0, Math.sin(age * 2.1)) ** 12 * 0.06) * still,
    tilt: Math.sin(age * 3.1) * 0.006 * still,
  };
}
