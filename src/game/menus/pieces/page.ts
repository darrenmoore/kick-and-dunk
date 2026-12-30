import { el } from '../../../../tools/shared/dom.ts';
import type { Input } from '../../input/input.ts';
import '../title.css';
import { backButton } from './back.ts';
import './page.css';

/** A page with one question at the top, Back in the corner, and whatever is behind it a little darker. The caller opens its menu. */
export function questionPage(menu: HTMLElement, input: Input, question: string, ...body: readonly HTMLElement[]): { element: HTMLElement; heading: HTMLElement } {
  const heading = el('h1', { className: 'dialog-title' }, question);
  // Back is last, so that the menu does not choose it first.
  const element = el('section', { className: 'title question', ariaLabel: question }, heading, ...body, backButton(input));
  menu.replaceChildren(element);
  return { element, heading };
}

/** A card over a page that stays there, with Back in the corner of the page and not of the card. It is the root for its menu, and goes away as one. */
export function overPage(input: Input, name: string, card: HTMLElement): HTMLElement {
  return el('section', { className: 'over', ariaLabel: name }, card, backButton(input));
}

/** Only the first answer counts: the page stays for a moment after it, and she presses twice. `close` takes the menu away first. */
export function answerOnce(close: () => void): (then: () => void) => void {
  let isAnswered = false;
  return (then) => {
    if (isAnswered) return;
    isAnswered = true;
    close();
    then();
  };
}
