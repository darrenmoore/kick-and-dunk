import { el } from '../../../../tools/shared/dom.ts';
import { TICK } from './card.ts';
import { type Icon, icon } from './icons.ts';
import './rows.css';

const textOf = (name: string, words?: string) => el('span', { className: 'text' }, el('b', {}, name), ...(words ? [el('small', {}, words)] : []));

/** `share` is from 0 to 1. She sees ten steps. */
export function sliderRow(name: string, picture: Icon, share: number, onMove: (share: number) => void): HTMLElement {
  const input = el('input', { type: 'range', min: '0', max: '10', step: '1', value: String(Math.round(share * 10)), ariaLabel: name });
  const fill = () => input.style.setProperty('--full', `${Number(input.value) * 10}%`);
  fill();
  input.addEventListener('input', () => {
    fill();
    onMove(Number(input.value) / 10);
  });
  const row = el('label', { className: 'slider-row', innerHTML: icon(picture) });
  row.append(textOf(name), input);
  return row;
}

/** Something that is on or off, with a tick while it is on. `refresh` looks again, for when something else has changed it. */
export function switchRow({ name, icon: picture, words }: { name: string; icon: Icon; words?: string }, isOn: () => boolean, onPress: () => void) {
  const element = el('button', { type: 'button', className: 'piece row', ariaLabel: name, innerHTML: icon(picture) });
  element.append(textOf(name, words), el('i', { className: 'switch', innerHTML: TICK }));
  const refresh = () => element.setAttribute('aria-pressed', String(isOn()));
  refresh();
  element.addEventListener('click', onPress);
  return { element, refresh };
}

/** Something with a few choices behind it. At the right it says what is chosen now. */
export function choiceRow({ name, icon: picture, words }: { name: string; icon: Icon; words?: string }, onPress: () => void) {
  const now = el('span', { className: 'now' });
  const element = el('button', { type: 'button', className: 'piece row', innerHTML: icon(picture) });
  const more = el('i', { className: 'more-behind', innerHTML: icon('right') });
  element.append(textOf(name, words), now, more);
  element.addEventListener('click', onPress);
  return {
    element,
    show(chosen: string): void {
      now.textContent = chosen;
      element.ariaLabel = `${name}: ${chosen}`;
    },
  };
}

/** Under each other, so that up and down always lead to the next one, and left and right are free for the sliders. */
export const rows = (...all: readonly HTMLElement[]): HTMLElement => el('div', { className: 'rows' }, ...all);
