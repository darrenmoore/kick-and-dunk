import { el } from '../../../../tools/shared/dom.ts';
import './tabs.css';

/** One of a few pages beside each other, in a `nav`. With a `person` it is in the colour of their ring, and has their picture and what they play on. */
export function tabButton({ name, person }: { name: string; person?: { color: string; picture: string; words: string } }, onShow: () => void): HTMLButtonElement {
  const button = el('button', { type: 'button', className: person ? 'tab person' : 'tab', innerHTML: person?.picture ?? '' });
  if (person) button.style.setProperty('--person', person.color);
  button.append(...(person ? [el('b', {}, name), el('small', {}, person.words)] : [name]));
  button.addEventListener('click', onShow);
  return button;
}

export function markOpen(tabs: readonly HTMLElement[], open: number): void {
  tabs.forEach((tab, i) => (i === open ? tab.setAttribute('aria-current', 'true') : tab.removeAttribute('aria-current')));
}
