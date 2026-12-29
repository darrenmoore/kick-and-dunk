import { el } from '../../../tools/shared/dom.ts';
import { cfg } from '../../content/config.ts';
import { move, moveIds } from '../../content/lookup.ts';
import { momentCalled } from '../../simulation/moves/moments.ts';
import type { Hands, Input } from '../input/input.ts';
import { capFor } from '../input/key_caps.ts';
import { openMenu } from '../menus/navigate.ts';

/** Somebody who is playing, and what they have in their hands. */
export interface Person { name: string; color: string; hands: Hands }

/** What somebody has to know to do each move, in the order of training.json. One that has no words there comes last, without any. */
export function movesToShow(): { group: string; moves: { id: string; when: string }[] }[] {
  const words: Readonly<Record<string, { group: string; when: string }>> = cfg('training.moves');
  const groups = new Map<string, { id: string; when: string }[]>();
  const known = Object.keys(words).filter((id) => moveIds().includes(id));
  for (const id of [...known, ...moveIds().filter((each) => !known.includes(each))]) {
    const { group = 'More', when = '' } = words[id] ?? {};
    groups.set(group, [...(groups.get(group) ?? []), { id, when }]);
  }
  return [...groups].map(([group, moves]) => ({ group, moves }));
}

/** Every move over the stopped game: its name, when it can be done, and the button that each person presses for it. */
export function openMovesCard(parent: HTMLElement, { input, people, onClose }: { input: Input; people: readonly Person[]; onClose(): void }) {
  const isShared = people.length > 1;
  const row = ({ id, when }: { id: string; when: string }) => {
    const button = momentCalled(move(id).moment)?.button;
    const caps = button ? people.map(({ hands, color }) => {
      const cap = el('span', { className: 'cap' }, capFor(hands, button));
      if (isShared) cap.style.setProperty('--person', color);
      return cap;
    }) : [];
    return el('li', {}, el('div', { className: 'caps' }, ...caps), el('div', {}, el('b', {}, move(id).name), el('small', {}, when)));
  };
  const back = el('button', { type: 'button', className: 'yellow' }, 'Back');
  back.dataset.back = '';
  const whose = isShared ? [el('p', { className: 'whose' }, ...people.map(({ name, color }) => {
    const label = el('span', {}, name);
    label.style.setProperty('--person', color);
    return label;
  }))] : [];
  const card = el('section', { className: 'pause-card moves-card', ariaLabel: 'Moves' },
    el('h2', {}, 'Moves'),
    ...whose,
    el('div', { className: 'groups' }, ...movesToShow().map(({ group, moves }) => el('section', {}, el('h3', {}, group), el('ul', {}, ...moves.map(row))))),
    el('p', { className: 'tip' }, 'When the button at the bottom of the screen turns yellow, press it!'),
    back);
  parent.append(card);
  const closeMenu = openMenu(card, {
    input,
    back() {
      closeMenu();
      card.remove();
      onClose();
    },
  });
}
