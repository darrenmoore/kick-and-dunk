import { cfg } from '../../content/config.ts';
import type { Attempt } from './attempt.ts';

export const STARS = 3;
/** How her go stands: nothing to press yet, now, gone by, or done. */
export type Standing = 'soon' | 'now' | 'missed' | 'done';

/**
 * Counts how often she did it, over as many goes as it takes. The moment she needs the button goes by slowly until she has done it once, then
 * faster, and there is a star for each. Missing one costs nothing.
 */
export function createTurns() {
  let stars = 0;
  let standing: Standing = 'soon';
  let sinceOver = 0;
  let sinceOffered = 0;

  return {
    get stars() { return stars; },
    get standing() { return standing; },
    /** From no stars. */
    forget(): void { stars = 0; },
    /** Another go. */
    begin(): void {
      standing = 'soon';
      sinceOver = sinceOffered = 0;
    },
    /** How fast time goes just now, from 0 to 1. */
    pace({ isBrief, isReady, hasStarted, isOffered }: Attempt): number {
      const slower = cfg('training.pace.whileWaiting');
      return isBrief && isReady && !hasStarted && isOffered ? slower[Math.min(stars, slower.length - 1)] ?? 1 : 1;
    },
    /** After each step. Answers how it went once this go is over. */
    stepped(attempt: Attempt): 'done' | 'missed' | undefined {
      if (!attempt.isReady) return undefined;
      const seconds = 1 / cfg('game.simulation.stepsPerSecond');
      if (attempt.hasStarted) {
        if (standing !== 'done') stars = Math.min(STARS, stars + 1);
        standing = 'done';
        sinceOver = attempt.her.move ? 0 : sinceOver + seconds;
        return sinceOver >= cfg('training.seconds.after') ? 'done' : undefined;
      }
      if (attempt.isOffered) {
        sinceOffered = 0;
        standing = 'now';
        return undefined;
      }
      sinceOffered += seconds;
      if (standing === 'now') standing = 'missed';
      return sinceOffered >= cfg('training.seconds.missed') ? 'missed' : undefined;
    },
  };
}
