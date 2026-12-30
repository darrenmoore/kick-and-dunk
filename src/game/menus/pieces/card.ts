import { el } from '../../../../tools/shared/dom.ts';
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

const TICK = '<svg class="tick" viewBox="0 0 48 48" aria-hidden="true"><path fill="#a02fe0" stroke="#fff" stroke-width="2" stroke-linejoin="round" d="m24 2 5 6 7-3 2 8 8 2-3 7 5 5-6 5 2 8-8 1-3 7-7-4-7 4-3-7-8-1 2-8-6-5 5-5-3-7 8-2 2-8 7 3Z" /><path fill="none" stroke="#2a1259" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" d="m15 25 6 7 12-15" /><path fill="none" stroke="#ffd21f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="m15 25 6 7 12-15" /></svg>';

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

/** One of the things that can be picked. The picked one has a yellow edge and a tick. Where she is has a white ring, which is something else. */
export function choiceCard(look: Look, isPicked: boolean, onPress: () => void): HTMLButtonElement {
  const card = el('button', { type: 'button', className: 'piece choice', ariaLabel: look.name }, ...inside(look));
  if (isPicked) {
    card.setAttribute('aria-current', 'true');
    card.insertAdjacentHTML('beforeend', TICK);
  }
  card.addEventListener('click', onPress);
  return card;
}
