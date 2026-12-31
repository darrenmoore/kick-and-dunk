import { el } from '../../../../tools/shared/dom.ts';
import './lesson_card.css';

/** How far she is with it. The one that comes next is gold, and that is the yellow button of its page. */
interface HowFar { isNext: boolean; isLearnt: boolean }

function card(kind: string, { isNext, isLearnt }: HowFar, onPress: () => void, inside: readonly Element[]): HTMLButtonElement {
  const button = el('button', { type: 'button', className: kind }, ...inside);
  button.classList.toggle('next', isNext);
  button.classList.toggle('learnt', isLearnt);
  button.addEventListener('click', onPress);
  return button;
}

/** Something to learn: the key it needs, its name and her stars. */
export const lessonCard = ({ cap, name, stars, ...howFar }: HowFar & { cap: HTMLElement; name: string; stars: HTMLElement }, onPress: () => void) =>
  card('lesson-card', howFar, onPress, [cap, el('b', {}, name), stars]);

/** A few of those together: a picture, and three short lines beside it. `picture` and `sign` are SVG, as HTML. */
export function groupCard({ picture, name, words, sign, count, ...howFar }: HowFar & { picture: string; name: string; words: string; sign: string; count: string }, onPress: () => void) {
  const many = el('span', { className: 'count', innerHTML: sign });
  many.append(count);
  const button = card('group-card', howFar, onPress, [el('b', {}, name), el('small', {}, words), many]);
  button.insertAdjacentHTML('afterbegin', picture);
  return button;
}
