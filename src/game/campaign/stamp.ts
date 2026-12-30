import type { Country } from '../../content/country.ts';
import { placeCalled } from './place.ts';

/** Bumps all round, like a sticker. */
const EDGE = (() => {
  const bumps = 22;
  const points = Array.from({ length: bumps }, (_, i) => {
    const at = (turn: number, out: number) => `${(Math.cos(turn) * out).toFixed(1)} ${(Math.sin(turn) * out).toFixed(1)}`;
    const turn = (i / bumps) * Math.PI * 2;
    return `${i ? '' : `M${at(turn, 92)}`}Q${at(turn + Math.PI / bumps, 106)} ${at(turn + (Math.PI * 2) / bumps, 92)}`;
  });
  return `${points.join('')}Z`;
})();
const STAR = 'm0-10 2.900 6.100 6.700.8-5 4.600 1.300 6.600L0 4.900l-5.900 3.200 1.300-6.600-5-4.600 6.700-.8Z';

/** What goes in her passport for a country, as a whole SVG. */
export function stampPicture({ name, flag }: Pick<Country, 'name' | 'flag'>, { size, gold = false }: { size?: number; gold?: boolean } = {}): string {
  const { color, picture } = placeCalled(flag);
  const fit = size ? ` width="${size}" height="${size}"` : '';
  const wide = Math.max(74, name.length * 13.500 + 26);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-110 -110 220 220"${fit}>
    <path d="${EDGE}" fill="${gold ? '#ffc21f' : '#fff'}" stroke="#2a1259" stroke-width="5" stroke-linejoin="round" />
    <circle r="84" fill="${color}" /><circle r="73" fill="#e9f7ff" stroke="${gold ? '#fff2a0' : '#fff'}" stroke-width="5" /><circle r="70" fill="${color}" opacity=".2" />
    <g transform="translate(0 -14) scale(1.12)" stroke-linejoin="round">${picture}</g>
    ${[-1, 1].map((side) => `<path d="${STAR}" transform="translate(${side * 62} 38) scale(1.1)" fill="#ffd23f" stroke="#2a1259" stroke-width="2.500" />`).join('')}
    <g transform="translate(0 62) rotate(-3)"><path d="M${-wide / 2} -17H${wide / 2}L${wide / 2 - 8} 0 ${wide / 2} 17H${-wide / 2}L${-wide / 2 + 8} 0Z" fill="${color}" stroke="#2a1259" stroke-width="4" stroke-linejoin="round" />
    <text y="8.500" text-anchor="middle" fill="#fff" style="font: italic 900 24px 'Exo 2', 'Trebuchet MS', sans-serif; text-transform: uppercase">${name.toUpperCase()}</text></g></svg>`;
}

const CUP = '<path fill="none" stroke="#e8860c" stroke-width="7" d="M-22-30H-38Q-38-6-15-3M22-30H38Q38-6 15-3" /><path fill="#ffc21f" d="M-26-41H26Q27-4 6 6V20H-6V6Q-27-4-26-41Z" /><path fill="#fff2a0" d="M-19-36H-9Q-10-12-3-2-19-8-19-36Z" />'
  + '<path fill="#fff" d="m1-32 4.300 9 9.900 1.200-7.300 6.800 1.900 9.800L1-10l-8.800 4.800 1.900-9.800-7.300-6.800 9.900-1.200Z" /><path fill="#ffc21f" d="M-15 20H15L18 29H-18Z" /><path fill="#7a35f0" d="M-25 29H25V42H-25Z" />';

/** The cup on its own, for the title once it is hers. */
export const cupPicture = (): string => `<svg viewBox="-48 -50 96 100" aria-hidden="true"><g stroke="#2a1259" stroke-width="14" stroke-linejoin="round">${CUP}</g>${CUP}</svg>`;

/** The golden one that comes after the last stamp. */
export function medalPicture(): string {
  const rays = Array.from({ length: 12 }, (_, i) => `<path d="M0 0-13-80H13Z" transform="rotate(${i * 30})" />`).join('');
  const line = (y: number, wide: number, words: string) => `<g transform="translate(0 ${y})"><path d="M${-wide} -15H${wide}L${wide - 9} 0 ${wide} 15H${-wide}L${-wide + 9} 0Z" fill="#ff3fa4" stroke="#2a1259" stroke-width="4" stroke-linejoin="round" />
    <text y="8.500" text-anchor="middle" fill="#fff" style="font: italic 900 24px 'Exo 2', 'Trebuchet MS', sans-serif">${words}</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-110 -110 220 220" aria-hidden="true">
    <path d="${EDGE}" fill="#ffc21f" stroke="#2a1259" stroke-width="5" stroke-linejoin="round" /><circle r="86" fill="#fff2a0" /><circle r="80" fill="#ffd23f" /><g fill="#fff2a0">${rays}</g>
    <g transform="translate(0 -30) scale(1.08)">${CUP}</g><g transform="rotate(-3)">${line(42, 62, 'WORLD')}${line(71, 88, 'CHAMPION')}</g></svg>`;
}

/** The little picture of a place, on its own. */
export const placePicture = ({ flag }: Pick<Country, 'flag'>): string => `<svg viewBox="-52 -52 104 104" aria-hidden="true">${placeCalled(flag).picture}</svg>`;
export const flagPicture = ({ flag }: Pick<Country, 'flag'>): string => `<svg class="flag" viewBox="0 0 60 40" aria-hidden="true">${placeCalled(flag).flag}</svg>`;
