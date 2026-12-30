import { el } from '../../../tools/shared/dom.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from './navigate.ts';
import './learn_first.css';

/** Before her very first match: does she want to learn the tricks? Both answers go on, and neither is wrong. */
export function askToLearn(root: HTMLElement, { input, onLearn, onPlay }: { input: Input; onLearn(): void; onPlay(): void }) {
  let isChosen = false;
  const button = (name: string, className: string, then: () => void) => {
    const made = el('button', { type: 'button', className }, name);
    made.addEventListener('click', () => choose(then));
    return made;
  };
  const card = el('section', { className: 'learn-card', ariaLabel: 'Learn the tricks first?' },
    el('h1', { className: 'dialog-title' }, 'Learn the tricks first?'),
    el('p', {}, 'The coach can show you how!'),
    button('Yes, show me!', 'yellow', onLearn),
    button('No, just play!', '', onPlay));
  root.replaceChildren(card);
  const closeMenu = openMenu(root, { input, back: () => choose(onPlay) });
  function choose(then: () => void) {
    if (isChosen) return;
    isChosen = true;
    closeMenu();
    then();
  }
}
