import { el } from '../../../../tools/shared/dom.ts';
import './key_card.css';

/** What something does, and the keys for it. While it waits for a new one, `isAsking`, there is a question mark. */
export function keyCard({ id, name, caps, isAsking }: { id: string; name: string; caps: readonly HTMLElement[]; isAsking: boolean }, onPress: () => void): HTMLButtonElement {
  const button = el('button', { type: 'button', id, className: 'action' }, el('span', {}, name), el('span', {}, ...(isAsking ? [el('kbd', {}, '?')] : caps)));
  button.classList.toggle('changing', isAsking);
  button.addEventListener('click', onPress);
  return button;
}
