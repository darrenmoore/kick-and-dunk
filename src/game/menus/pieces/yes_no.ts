import { el } from '../../../../tools/shared/dom.ts';
import { pictureButton } from '../../campaign/buttons.ts';
import type { Input } from '../../input/input.ts';
import { openMenu } from '../navigate.ts';
import { answerOnce, questionPage } from './page.ts';

/** Before something that somebody would miss. Leaving it as it is is the big button, and Back does the same. */
export function openYesNo(menu: HTMLElement, { input, question, words, keep, other, onKeep, onOther }: {
  input: Input; question: string; words: string; keep: string; other: string; onKeep(): void; onOther(): void;
}): void {
  const answer = answerOnce(() => closeMenu());
  const go = (then: () => void) => () => answer(then);
  const { element } = questionPage(menu, input, question, el('p', { className: 'words' }, words),
    el('div', { className: 'answers' }, pictureButton(keep, 'left', 'start', go(onKeep)), pictureButton(other, 'minus', 'quiet', go(onOther))));
  const closeMenu = openMenu(element, { input, back: go(onKeep) });
}
