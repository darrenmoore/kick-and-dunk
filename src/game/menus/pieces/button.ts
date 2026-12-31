import { el } from '../../../../tools/shared/dom.ts';
import { type Icon, icon } from './icons.ts';
import './pieces.css';

/** A button with a picture and a word. `yellow` in its class is the one that takes her on, and `purple` everything else to press: see pieces.css. */
export function pictureButton(name: string, picture: Icon | undefined, className: string, onPress: () => void): HTMLButtonElement {
  const button = el('button', { type: 'button', className, innerHTML: picture ? icon(picture) : '' });
  button.append(name);
  button.addEventListener('click', onPress);
  return button;
}

/** The same with the badge of a team, in its colour. `badge` is an SVG, as HTML. */
export function badgeButton(name: string, { badge, color }: { badge: string; color: string }, className: string, onPress: () => void): HTMLButtonElement {
  const button = pictureButton(name, undefined, className, onPress);
  button.style.setProperty('--team', color);
  button.prepend(el('span', { className: 'badge-round', innerHTML: badge }));
  return button;
}

/**
 * Shows that left or right leads somewhere, and is for the mouse. It is no button, or the ring would go to it: with a controller or the keys she
 * simply goes that way. `show` it only while there is something there.
 */
export function wayOn(to: 'left' | 'right', onPress: () => void) {
  const element = el('i', { className: 'way-on', ariaHidden: 'true', innerHTML: icon(to) });
  element.addEventListener('click', onPress);
  return { element, show: (isThere: boolean) => element.classList.toggle('nothing', !isThere) };
}

/** On a button that has something behind it that she has not seen. */
export const newMark = (): HTMLElement => el('i', { className: 'new-mark' }, 'New!');

/** Shows it anew, however often it is asked, with an animation from CSS that is over by itself. */
export function replay(element: Element, className: string): void {
  element.classList.remove(className);
  // Reading a size makes the browser notice that it was gone.
  element.getBoundingClientRect();
  element.classList.add(className);
}
