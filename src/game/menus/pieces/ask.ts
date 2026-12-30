import { el } from '../../../../tools/shared/dom.ts';
import type { Input } from '../../input/input.ts';
import { openMenu } from '../navigate.ts';
import { pictureButton } from './button.ts';
import type { Icon } from './icons.ts';
import { answerOnce, questionPage } from './page.ts';

interface Answer { name: string; icon: Icon; onPress(): void }

/** One question with two answers on a page of its own: `yes` is the big one, and each says what it does. Back is neither of them. */
export function openAsk(menu: HTMLElement, { input, question, words, yes, other, onBack }: {
  input: Input; question: string; words: string; yes: Answer; other: Answer; onBack(): void;
}): void {
  const answer = answerOnce(() => closeMenu());
  const button = ({ name, icon, onPress }: Answer, className: string) => pictureButton(name, icon, className, () => answer(onPress));
  const { element } = questionPage(menu, input, question, el('p', { className: 'words' }, words), el('div', { className: 'answers' }, button(yes, 'yellow'), button(other, 'purple')));
  const closeMenu = openMenu(element, { input, back: () => answer(onBack) });
}
