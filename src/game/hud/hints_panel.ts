import { el } from '../../../tools/shared/dom.ts';
import { isCalm } from '../../presentation/library/lettering.ts';
import type { Hands } from '../input/input.ts';
import { capFor, runCaps } from '../input/key_caps.ts';
import type { Hint, Hints } from './hints.ts';

/** From the left. Each has a place of its own, also when it has nothing to say, so that the eye finds the same button in the same place. */
const PLACES = ['run', 'shoot', 'special', 'pass', 'switch'] as const;

/** The buttons of one person, with what each of them does now. `whose` says whose they are, when there are two, and `changes` is for somebody who may change player: that takes a row of its own. */
export function createHintsPanel(input: Hands, whose?: { name: string; color: string }, { changes = false } = {}) {
  const stick = el('div', { className: 'hint for-stick' });
  const slots = PLACES.filter((button) => button !== 'switch' || changes).map((button) => ({ button, element: el('div', { className: `hint for-${button}` }), shown: undefined as Hint | undefined }));
  const element = el('div', { className: 'hints' }, stick, ...slots.map((slot) => slot.element));
  if (whose) {
    element.append(el('b', { className: 'whose' }, whose.name));
    element.style.setProperty('--person', whose.color);
  }
  let keys: readonly unknown[] = [];

  return {
    element,
    show(hints: Hints): void {
      const now = [input.lastUsed(), input.padMake(), input.keyboard.bindings(), input.gamepad.bindings()];
      const otherKeys = now.some((each, i) => each !== keys[i]);
      keys = now;
      if (otherKeys) stick.replaceChildren(...runCaps(input), el('span', {}, 'Run'));
      for (const slot of slots) {
        const hint = hints[slot.button];
        const isNew = hint?.does !== slot.shown?.does || hint?.tone !== slot.shown?.tone;
        if (!isNew && !otherKeys) continue;
        slot.shown = hint;
        slot.element.dataset.tone = hint?.tone ?? '';
        slot.element.replaceChildren(...(hint ? [capFor(input, slot.button), el('span', {}, hint.does)] : []));
        if (isNew && hint?.tone && !isCalm()) {
          slot.element.animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
        }
      }
    },
  };
}
