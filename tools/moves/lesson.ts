import { cfg } from '../../src/content/config.ts';
import { capFor } from '../../src/game/input/key_caps.ts';
import type { Input } from '../../src/game/input/input.ts';
import type { Move } from '../../src/content/moves.ts';
import { el } from '../shared/dom.ts';
import type { Attempt } from './attempt.ts';

/** How fast time goes while the button is waiting for her: with no star yet, with one, and with more. */
const PACES = [0.15, 0.4, 1];
const STARS = 3;
/** Seconds of play from the end of a move until the next go, and until a chance that never came counts as missed. */
const AFTER = 1.4;
const MISSED = 1.2;

/**
 * She presses the button herself, again and again. The moment she needs it goes by slowly until she has done it once, then faster, and
 * there is a star for each. Missing one costs nothing.
 */
export function createLesson(line: HTMLElement, { input, onNext }: { input: Input; onNext(): void }) {
  let on = false;
  let stars = 0;
  let sinceOver = 0;
  let sinceOffered = 0;
  let shown = '';
  /** She had the chance, and it has gone by. */
  let wasOffered = false;
  /** This go has given her its star. */
  let hasStar = false;

  function write(key: string, ...parts: (Node | string)[]) {
    if (key === shown) return;
    shown = key;
    line.hidden = !parts.length;
    line.replaceChildren(...parts, ...(on && parts.length ? [el('b', { ariaLabel: `${stars} of ${STARS} stars` }, '★'.repeat(stars) + '☆'.repeat(STARS - stars))] : []));
  }

  return {
    get isOn() { return on; },
    set(next: boolean) {
      on = next;
      stars = 0;
      // Written again whatever is there, because the stars are gone.
      shown = ' ';
      write('');
    },
    begin() {
      sinceOver = sinceOffered = 0;
      wasOffered = hasStar = false;
    },
    /** How fast it runs just now. */
    pace: (attempt: Attempt | undefined): number =>
      (on && attempt?.isReady && !attempt.hasStarted && attempt.isOffered ? PACES[Math.min(stars, PACES.length - 1)] ?? 1 : 1),
    /** After each step. */
    stepped(attempt: Attempt, move: Move) {
      if (!on || !attempt.isReady) return;
      const seconds = 1 / cfg('game.simulation.stepsPerSecond');
      if (attempt.hasStarted) {
        if (!hasStar) stars = Math.min(STARS, stars + 1);
        hasStar = true;
        write(`yes ${stars}`, stars < STARS ? 'Yes!' : 'You can do it!');
        sinceOver = attempt.her.move ? 0 : sinceOver + seconds;
        if (sinceOver >= AFTER) onNext();
        return;
      }
      if (attempt.isOffered) {
        sinceOffered = 0;
        wasOffered = true;
        const button = capFor(input, attempt.button);
        return write(`press ${button.outerHTML} ${move.hint} ${stars}`, 'Press', button, move.hint);
      }
      sinceOffered += seconds;
      const text = wasOffered ? 'Nearly! Once more…' : 'Get ready…';
      write(`${text} ${stars}`, text);
      if (sinceOffered >= MISSED) onNext();
    },
    /** In place of all that, while it is not her turn. */
    say(text: string) { if (!on) write(text, ...(text ? [text] : [])); },
  };
}
