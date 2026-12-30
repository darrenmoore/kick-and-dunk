import { cfg } from '../../content/config.ts';
import type { Hype } from '../types.ts';

export const newHype = (): Hype => ({ full: 0, count: 0, last: null, left: 0 });

/**
 * Counts a move that came off. This is the only place where Hype goes up. A different move makes the combo longer and is worth more
 * each time. The same one again leaves it as long as it is, and is worth little. For a team without a super (`fills`) the bar stays empty, or it would
 * promise one.
 */
export function countMove(hype: Hype, id: string, points: number, fills = true): { points: number; isNowFull: boolean } {
  const { seconds, mostTimes, sameAgain, fullAt } = cfg('tricks.combo');
  const isSame = hype.last === id;
  if (!isSame) hype.count++;
  hype.last = id;
  hype.left = seconds;
  const worth = Math.round(points * (isSame ? sameAgain : Math.min(hype.count, mostTimes)));
  const was = hype.full;
  if (fills) hype.full = Math.min(1, was + worth / fullAt);
  return { points: worth, isNowFull: was < 1 && hype.full === 1 };
}

/** The bar stays. Only the combo is forgotten after a while. */
export function forgetCombo(hype: Hype, dt: number): void {
  if (hype.left <= 0 || (hype.left -= dt) > 0) return;
  hype.left = 0;
  hype.count = 0;
  hype.last = null;
}
