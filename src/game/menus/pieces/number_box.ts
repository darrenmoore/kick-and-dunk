import { el } from '../../../../tools/shared/dom.ts';
import { icon } from './icons.ts';
import './pieces.css';

/** A number with an arrow on each side, that goes round from the last to the first. Left and right change it, which its page does with `change`. */
export function createNumberBox(first: number, { min, max }: { min: number; max: number }, onChange: (now: number) => void) {
  let now = first;
  const element = el('button', { type: 'button', className: 'number' });
  function show() {
    element.replaceChildren(el('i', { ariaHidden: 'true', innerHTML: icon('left') }), el('b', {}, String(now)), el('i', { ariaHidden: 'true', innerHTML: icon('right') }));
    element.ariaLabel = `Number ${now}`;
  }
  function change(by: number) {
    const many = max - min + 1;
    now = min + ((now - min + by + many) % many);
    show();
    onChange(now);
  }
  // The arrows on it can be clicked on.
  element.addEventListener('click', ({ clientX, detail }) => {
    const { x, width } = element.getBoundingClientRect();
    change(detail > 0 && clientX < x + width / 2 ? -1 : 1);
  });
  show();
  return { element, change };
}
