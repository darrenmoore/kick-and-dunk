import { el } from '../../../../tools/shared/dom.ts';
import { type Icon, icon } from './icons.ts';
import './pieces.css';

/** What is on a card: always a picture and a name, never a picture alone. */
export interface Look {
  name: string;
  /** An SVG or an image, as HTML. */
  picture: string;
  /** About five words more. */
  words?: string;
  /** For a picture drawn in the colour of a team. */
  color?: string;
  /** The picture is a view, and fills the card from side to side. */
  wide?: boolean;
}

/** For a card that has no drawing of its own. */
export const iconPicture = (name: Icon): string => icon(name).replace('<svg', '<svg class="sign"');

export const TICK = '<svg class="tick" viewBox="0 0 48 48" aria-hidden="true"><path fill="#a02fe0" stroke="#fff" stroke-width="2" stroke-linejoin="round" d="m24 2 5 6 7-3 2 8 8 2-3 7 5 5-6 5 2 8-8 1-3 7-7-4-7 4-3-7-8-1 2-8-6-5 5-5-3-7 8-2 2-8 7 3Z" /><path fill="none" stroke="#2a1259" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" d="m15 25 6 7 12-15" /><path fill="none" stroke="#ffd21f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="m15 25 6 7 12-15" /></svg>';

function inside({ name, picture, words, color, wide }: Look, label?: string): HTMLElement[] {
  const seen = el('span', { className: `picture${wide ? ' wide' : ''}`, innerHTML: picture });
  if (color) seen.style.setProperty('--team', color);
  const text = el('span', { className: 'text' }, ...(label ? [el('small', { className: 'label' }, label)] : []), el('b', {}, name), ...(words ? [el('small', {}, words)] : []));
  return [seen, text];
}

/** Something that can be changed: what it is, and what is chosen now. Pressing it opens the choices. */
export function settingCard(label: string, onPress: () => void) {
  const element = el('button', { type: 'button', className: 'piece setting' });
  element.addEventListener('click', onPress);
  return {
    element,
    show(look: Look): void {
      element.replaceChildren(...inside(look, label));
      element.ariaLabel = `${label}: ${look.name}`;
    },
  };
}

/** The picked one has a yellow edge and a tick. Where she is has a white ring, which is something else. */
export function markPicked(card: HTMLElement, isPicked: boolean): void {
  card.querySelector('.tick')?.remove();
  card.removeAttribute('aria-current');
  if (!isPicked) return;
  card.setAttribute('aria-current', 'true');
  card.insertAdjacentHTML('beforeend', TICK);
}

/** One of the things that can be picked. */
export function choiceCard(look: Look, isPicked: boolean, onPress: () => void): HTMLButtonElement {
  const card = el('button', { type: 'button', className: 'piece choice', ariaLabel: look.name }, ...inside(look));
  markPicked(card, isPicked);
  card.addEventListener('click', onPress);
  return card;
}

/** A wide card that opens a page of its own: a big picture, and beside it the name and a few words. */
export function doorCard({ name, words, icon: picture }: { name: string; words: string; icon: Icon }, onPress: () => void): HTMLButtonElement {
  const card = el('button', { type: 'button', className: 'piece door', ariaLabel: name, innerHTML: icon(picture) });
  card.append(el('span', { className: 'text' }, el('b', {}, name), el('small', {}, words)));
  card.addEventListener('click', onPress);
  return card;
}
