import { cfg } from '../../content/config.ts';
import type { Hype } from '../types.ts';

export const newHype = (): Hype => ({ full: 0, count: 0, last: null, left: 0, worn: 0 });

/**
 * Counts a move that came off. Only this and a surprise make Hype go up. A different move makes the combo longer and is worth more
 * each time. The same one again leaves it as long as it is, and is worth less every time until it is worth nothing: somebody who does one move over
 * and over in a safe corner must not get a super for it. For a team without a super (`fills`) the bar stays empty, or it would
 * promise one.
 */
export function countMove(hype: Hype, id: string, points: number, fills = true): { points: number; isNowFull: boolean } {
  const { seconds, mostTimes, sameAgain, sameMost, fullAt } = cfg('tricks.combo');
  const isSame = hype.last === id;
  if (!isSame) {
    hype.count++;
    hype.worn = 0;
  }
  const again = hype.worn > sameMost ? 0 : hype.worn > 0 ? sameAgain / 2 ** (hype.worn - 1) : 1;
  hype.worn++;
  hype.last = id;
  hype.left = seconds;
  const worth = Math.round(points * (isSame ? again : Math.min(hype.count, mostTimes)));
  const was = hype.full;
  if (fills) hype.full = Math.min(1, was + worth / fullAt);
  return { points: worth, isNowFull: was < 1 && hype.full === 1 };
}

/** She has done something with the ball, so the same move is worth all of its points again. */
export function afterShot(hype: Hype): void {
  hype.worn = 0;
}

/** The bar stays. Only the combo is forgotten after a while. Which move was the last is not, or waiting would make it worth everything again. */
export function forgetCombo(hype: Hype, dt: number): void {
  if (hype.left <= 0 || (hype.left -= dt) > 0) return;
  hype.left = 0;
  hype.count = 0;
}
