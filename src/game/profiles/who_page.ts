import { el } from '../../../tools/shared/dom.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import { answerOnce, questionPage } from '../menus/pieces/page.ts';
import { faceCard, newCard, profileFaces } from './faces.ts';
import { profiles } from './profiles.ts';

/** Everybody who plays on this computer, with the ring on whoever played last, so that it is one press. */
export function openWho(menu: HTMLElement, { input, question, onPick, onNew, onBack }: {
  input: Input; question: string; onPick(id: string): void; onNew(): void; onBack(): void;
}): void {
  const all = profiles.all();
  const now = profiles.now();
  const faces = profileFaces(all);
  const answer = answerOnce(() => closeMenu());
  const go = (then: () => void) => () => answer(then);
  const cards = all.map((one) => faceCard(one, faces.get(one.id), one.id === now?.id, go(() => onPick(one.id))));
  const { element } = questionPage(menu, input, question, el('div', { className: 'middle' }, ...cards, ...(profiles.mayAdd() ? [newCard(go(onNew))] : [])));
  const closeMenu = openMenu(element, { input, back: go(onBack) });
  cards[all.findIndex(({ id }) => id === now?.id)]?.focus();
}
