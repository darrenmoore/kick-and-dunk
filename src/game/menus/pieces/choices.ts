import { el } from '../../../../tools/shared/dom.ts';
import type { Input } from '../../input/input.ts';
import { openMenu } from '../navigate.ts';
import { choiceCard, type Look } from './card.ts';
import { overPage } from './page.ts';

export interface Option extends Look { id: string }

/** So that they are as big as they can be, and still all there at once. */
const columnsFor = (many: number): number => (many <= 3 ? many : many === 4 ? 2 : many <= 6 ? 3 : many <= 12 ? 4 : 6);

/**
 * All there is to pick from, over the middle of the page. `onLook` hears where the ring is, so that the page behind can show it already, and what
 * was picked when the ring is on none of them. Close the page's own menu before, and open it again in `onPick` and `onBack`.
 */
export function openChoices(parent: HTMLElement, { question, options, picked, input, onLook, onPick, onBack }: {
  question: string;
  options: readonly Option[];
  picked: string;
  input: Input;
  onLook(id: string): void;
  onPick(id: string): void;
  onBack(): void;
}): () => void {
  const columns = columnsFor(options.length);
  const cards = options.map((option) => choiceCard(option, option.id === picked, () => {
    close();
    onPick(option.id);
  }));
  const grid = el('div', { className: 'grid' }, ...cards);
  grid.style.setProperty('--columns', String(columns));
  grid.style.setProperty('--rows', String(Math.ceil(options.length / columns)));
  const panel = el('div', { className: 'pick-one' }, el('h2', { className: 'dialog-title' }, question), grid);
  panel.classList.toggle('four', columns === 4);
  const over = overPage(input, question, panel);
  over.addEventListener('focusin', ({ target }) => onLook(options[cards.findIndex((card) => card === target)]?.id ?? picked));
  parent.append(over);
  const closeMenu = openMenu(over, {
    input,
    back() {
      close();
      onBack();
    },
  });
  (cards.find((_, i) => options[i]?.id === picked) ?? cards[0])?.focus();

  function close() {
    closeMenu();
    over.remove();
  }
  return close;
}
