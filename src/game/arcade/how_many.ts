import { el } from '../../../tools/shared/dom.ts';
import { icon } from '../campaign/icons.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import { choiceCard } from '../menus/pieces/card.ts';
import { answerOnce, questionPage } from '../menus/pieces/page.ts';

/** The first question of Arcade: two big cards, with the ring on what it was last time. */
export function openHowMany(menu: HTMLElement, { input, last, onPick, onBack }: { input: Input; last: 1 | 2; onPick(people: 1 | 2): void; onBack(): void }): void {
  const answer = answerOnce(() => closeMenu());
  const card = (people: 1 | 2, name: string, words: string) => {
    const made = choiceCard({ name, words, picture: icon(people === 1 ? 'one' : 'two') }, false, () => {
      answer(() => onPick(people));
    });
    made.classList.add('big-card');
    return made;
  };
  const cards = [card(1, '1 player', 'You against the computer'), card(2, '2 players', 'Each with your own controls')];
  const { element } = questionPage(menu, input, 'How many players?', el('div', { className: 'middle' }, ...cards));
  const closeMenu = openMenu(element, { input, back: () => answer(onBack) });
  cards[last - 1]?.focus();
}
