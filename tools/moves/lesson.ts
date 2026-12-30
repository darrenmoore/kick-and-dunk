import type { Move } from '../../src/content/moves.ts';
import { capFor } from '../../src/game/input/key_caps.ts';
import type { Input } from '../../src/game/input/input.ts';
import type { Attempt } from '../../src/game/training/attempt.ts';
import { createTurns, STARS } from '../../src/game/training/turns.ts';
import { el } from '../shared/dom.ts';

/** She presses the button herself, again and again, as in a lesson of the game but without a coach and without an end. */
export function createLesson(line: HTMLElement, { input, onNext }: { input: Input; onNext(): void }) {
  const turns = createTurns();
  let on = false;
  let shown = '';

  function write(key: string, ...parts: (Node | string)[]) {
    if (key === shown) return;
    shown = key;
    const { stars } = turns;
    line.hidden = !parts.length;
    line.replaceChildren(...parts, ...(on && parts.length ? [el('b', { ariaLabel: `${stars} of ${STARS} stars` }, '★'.repeat(stars) + '☆'.repeat(STARS - stars))] : []));
  }

  return {
    get isOn() { return on; },
    set(next: boolean) {
      on = next;
      turns.forget();
      // Written again whatever is there, because the stars are gone.
      shown = ' ';
      write('');
    },
    begin: turns.begin,
    /** How fast it runs just now. */
    pace: (attempt: Attempt | undefined): number => (on && attempt ? turns.pace(attempt) : 1),
    /** After each step. */
    stepped(attempt: Attempt, move: Move) {
      if (!on || !attempt.isReady) return;
      const isOver = turns.stepped(attempt) !== undefined;
      const { stars, standing } = turns;
      if (standing === 'now') {
        const button = capFor(input, attempt.button);
        write(`press ${button.outerHTML} ${move.hint} ${stars}`, 'Press', button, move.hint);
      } else {
        const text = standing === 'done' ? (stars < STARS ? 'Yes!' : 'Three stars!') : standing === 'missed' ? 'Nearly! Once more…' : 'Get ready…';
        write(`${text} ${stars}`, text);
      }
      if (isOver) onNext();
    },
    /** In place of all that, while it is not her turn. */
    say(text: string) { if (!on) write(text, ...(text ? [text] : [])); },
  };
}
