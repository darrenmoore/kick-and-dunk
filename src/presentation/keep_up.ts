import { cfg } from '../content/config.ts';

/**
 * Decides when to draw fewer dots because the pictures come too slowly. It only ever goes down, one step after a few
 * slow seconds in a row, because going up and down again would be seen. A step that did not help is taken back, and it
 * stops trying: then something else is slow, and she may as well have the sharp picture.
 */
export function createKeepUp() {
  let share = 1;
  let seconds = 0;
  let pictures = 0;
  let settling = false;
  let before: { share: number; each: number } | undefined;
  let done = false;

  function judge(each: number): void {
    const { slowerThanMs, step, least, mustHelp } = cfg('effects.keepUp');
    if (before && each > before.each * mustHelp) {
      share = before.share;
      done = true;
    } else if (each * 1000 > slowerThanMs && share > least) {
      before = { share, each };
      share = Math.max(least, share * step);
      settling = true;
    } else before = undefined;
  }

  return {
    /** The share of the usual number of dots to draw each way, from `least` to 1. */
    get share() { return share; },
    /** Once for every picture, with the seconds since the last one. */
    saw(since: number): void {
      seconds += since;
      pictures++;
      if (done || seconds < cfg('effects.keepUp.watchSeconds')) return;
      const each = seconds / pictures;
      seconds = pictures = 0;
      // The first moments after a change say nothing about it.
      if (settling) settling = false;
      else judge(each);
    },
  };
}
