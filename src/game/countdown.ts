import type { Clock } from '../simulation/types.ts';

/** 3, 2, 1 before each half. The quick kick-off after a score has no count. */
const COUNT_FROM = 3;

/** The number to show and to beep for just now, or none. */
export function countOf({ phaseTime, startsIn }: Pick<Clock, 'phaseTime' | 'startsIn'>): number | undefined {
  if (startsIn === undefined || phaseTime + startsIn < COUNT_FROM) return undefined;
  const left = Math.ceil(startsIn);
  return left >= 1 && left <= COUNT_FROM ? left : undefined;
}
