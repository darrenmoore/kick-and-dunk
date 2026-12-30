import { el } from '../../../tools/shared/dom.ts';
import { type Icon, icon } from './icons.ts';

/** A button with a picture. The style of one is in title.css and campaign.css. */
export function pictureButton(name: string, picture: Icon, className: string, onPress: () => void): HTMLButtonElement {
  const button = el('button', { type: 'button', className });
  button.innerHTML = icon(picture);
  button.append(name);
  button.addEventListener('click', onPress);
  return button;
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
