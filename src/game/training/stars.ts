import { el } from '../../../tools/shared/dom.ts';
import './stars.css';
import { STARS } from './turns.ts';

/** How many she has, of the three that there mostly are. */
export function createStars(many: number, of: number = STARS): HTMLElement {
  const row = el('span', { className: 'stars', role: 'img', ariaLabel: `${many} of ${of} stars` });
  row.innerHTML = Array.from({ length: of }, (_, i) =>
    `<svg viewBox="0 0 24 24" aria-hidden="true"${i < many ? ' class="has"' : ''}><path d="m12 1.500 3.200 6.900 7.500.9-5.500 5.200 1.400 7.400L12 18.300l-6.600 3.600 1.400-7.400L1.300 9.300l7.500-.9Z" /></svg>`).join('');
  return row;
}

/** Cut like a jewel: five points, each with a side in the light and one in the shade. */
function shinyStar(): string {
  const at = (turn: number, far: number) => `${(12 + Math.sin(turn * Math.PI / 5) * far).toFixed(2)} ${(12.6 - Math.cos(turn * Math.PI / 5) * far).toFixed(2)}`;
  const corner = (i: number) => at(i, i % 2 ? 5.9 : 11);
  const edge = Array.from({ length: 10 }, (_, i) => corner(i)).join('L');
  const sides = Array.from({ length: 10 }, (_, i) => `<path class="${i % 2 ? 'light' : 'shade'}" d="M12 12.6L${corner(i)}L${corner(i + 1)}Z" />`).join('');
  return `<svg viewBox="-1 -1 26 26" aria-hidden="true"><path class="edge" d="M${edge}Z" />${sides}</svg>`;
}

/** All of them, for the card at the end: they land one after the other, the one in the middle last and biggest. */
export function createBigStars(many: number = STARS): HTMLElement {
  const row = el('span', { className: 'big-stars', role: 'img', ariaLabel: `${many} of ${many} stars` });
  row.innerHTML = shinyStar().repeat(many);
  return row;
}
