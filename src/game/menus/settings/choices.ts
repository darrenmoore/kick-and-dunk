import type { Input } from '../../input/input.ts';
import { openMenu } from '../navigate.ts';
import { openChoices, type Option } from '../pieces/choices.ts';
import { questionPage } from '../pieces/page.ts';

/** A page where some rows have choices behind them. Those open over it, and afterwards the ring is on the same row. */
export function pageWithChoices(menu: HTMLElement, input: Input, question: string, onBack: () => void, ...body: readonly HTMLElement[]) {
  const { element } = questionPage(menu, input, question, ...body);
  const open = () => openMenu(element, {
    input,
    back() {
      closeMenu();
      onBack();
    },
  });
  let closeMenu = open();
  return {
    choose(row: HTMLElement, { onPick, ...asked }: { question: string; options: readonly Option[]; picked: string; onPick(id: string): void }): void {
      const comeBack = () => {
        element.classList.remove('asking');
        closeMenu = open();
        row.focus();
      };
      closeMenu();
      element.classList.add('asking');
      openChoices(element, {
        ...asked, input, onLook() {}, onBack: comeBack,
        onPick(id) {
          onPick(id);
          comeBack();
        },
      });
    },
  };
}
