import { perSide, type TwoPeople } from '../setup.ts';
import type { Arena } from '../../content/arena.ts';
import { glowOf, matchType, pitchSize, pitchSizeIds, type Team, team } from '../../content/lookup.ts';
import type { Level } from '../../simulation/ai/numbers.ts';
import { pieces, settingsFor } from '../../presentation/arena/registry.ts';
import { badge } from '../../presentation/library/badge.ts';
import { levels } from './choice.ts';
import { SIGHTS } from './sights.ts';

/**
 * The little pictures on the set-up screen, as whole SVGs. All of them are drawn from what is in the lists, so a new arena, team or match type has
 * one by itself, and it can never say anything else than what is played.
 */

const picture = (viewBox: string, inside: string) => `<svg viewBox="${viewBox}" aria-hidden="true">${inside}</svg>`;

/** The colour a team is known by. */
export const colorOf = (of: string): string => glowOf(of) ?? team(of).player.shirt;

/** Its animal on its own two colours, because two teams may both be more or less red. */
export function teamPicture(of: string | Team): string {
  const { badge: animal, player: { shirt, shorts, trim } } = typeof of === 'string' ? team(of) : of;
  const other = shorts === shirt ? trim : shorts;
  return picture('-68 -68 136 136', `<path d="M-68-68H68V68H-68Z" fill="${shirt}" /><path d="M68-68V68H-68Z" fill="${other}" /><circle r="58" fill="#fff" opacity=".3" />
    <g class="badge" transform="scale(.94)" stroke="#fff" stroke-width="9" stroke-linejoin="round">${badge(animal)}</g><g class="badge" transform="scale(.94)">${badge(animal)}</g>`);
}

/** What a team wears, with its badge on it. */
export function kitPicture({ badge: animal, player: { shirt, shorts, trim } }: Team): string {
  return picture('-52 -52 104 104', `<g stroke="#2a1259" stroke-width="4" stroke-linejoin="round">
    <path d="M-24 14H24L30 46H5L0 28-5 46H-30Z" fill="${shorts}" /><path d="M-15-46Q0-34 15-46L46-32 36-6 25-11V20H-25V-11L-36-6-46-32Z" fill="${shirt}" /></g>
    <path d="M-15-46Q0-34 15-46L10-48Q0-41-10-48ZM43-25 38-11 34-13 39-27ZM-43-25-38-11-34-13-39-27Z" fill="${trim}" />
    <g class="badge" transform="translate(0 -9) scale(.34)" stroke="#fff" stroke-width="12" stroke-linejoin="round">${badge(animal)}</g><g class="badge" transform="translate(0 -9) scale(.34)">${badge(animal)}</g>`);
}

/** What an arena file says about its sky, with the usual for the rest. */
export function skyOf({ scenery }: Arena) {
  const sky = scenery.find(({ piece }) => piece === 'sky');
  return settingsFor(pieces.scenery.sky?.settings ?? {}, sky?.settings ?? {});
}

/** The sky and the floor in its own colours, with whatever it is known for in between. */
export function arenaPicture(arena: Arena): string {
  const { id, scenery, floor, colors } = arena;
  const { top, middle, bottom, sun, sunSize, stars } = skyOf(arena);
  const [light = '#5fa53f', dark = light] = floor.colors;
  const names = [...new Set(scenery.map(({ piece }) => piece))];
  const sights = names.flatMap((name) => (Object.hasOwn(SIGHTS, name) ? SIGHTS[name] ?? '' : '')).join('');
  const goal = (side: -1 | 1, color: string) => `<path d="M${50 + side * 45} 92V70L${50 + side * 34} 66V80" fill="none" stroke="${color}" stroke-width="3.500" stroke-linejoin="round" />`;
  return picture('0 0 100 100', `<defs><linearGradient id="sky-${id}" x2="0" y2="1"><stop stop-color="${top}" /><stop offset=".6" stop-color="${middle}" /><stop offset="1" stop-color="${bottom}" /></linearGradient></defs>
    <rect width="100" height="66" fill="url(#sky-${id})" />
    ${stars === true ? '<g fill="#fff"><circle cx="22" cy="12" r="1.200" /><circle cx="60" cy="8" r="1.500" /><circle cx="44" cy="18" r="1" /><circle cx="90" cy="26" r="1.200" /><circle cx="8" cy="28" r="1" /></g>' : ''}
    ${Number(sunSize) > 0 ? `<circle cx="68" cy="24" r="9" fill="${sun}" />` : ''}${sights}
    <rect y="64" width="100" height="36" fill="${dark}" /><path d="M0 64H20L0 80ZM40 64H60L70 100H30ZM80 64H100V80Z" fill="${light}" />
    <g fill="none" stroke="${colors.lines}" stroke-width="2"><path d="M50 64V100" /><ellipse cx="50" cy="81" rx="14" ry="6.500" /></g>${goal(-1, colors.left)}${goal(1, colors.right)}`);
}

const number = (text: string | number, y: number, size: number, color = '#2a1259') =>
  `<text y="${y}" text-anchor="middle" fill="${color}" style="font: italic 900 ${size}px 'Exo 2', 'Trebuchet MS', sans-serif">${text}</text>`;
const inWords = (minutes: number) => (minutes % 1 ? `${Math.floor(minutes) || ''}½` : String(minutes));

const CLOCK = '<path d="M-6-42H6V-32H-6ZM22-31 29-24 24-19 17-26Z" fill="#2a1259" /><circle cy="-4" r="28" fill="#fff" stroke="#2a1259" stroke-width="5" /><path d="M0-4V-28A24 24 0 0 1 22 6Z" fill="#7ee0ff" />';
const STAR = '<path d="m0-41 11 23 25 3-18 17 5 25L0 15l-23 12 5-25-18-17 25-3Z" fill="#ffd23f" stroke="#2a1259" stroke-width="5" stroke-linejoin="round" />';
const HOOP = '<path d="M-31-42H31V-3H-31Z" fill="#fff" stroke="#2a1259" stroke-width="5" stroke-linejoin="round" /><path d="M-16-4-10 22H10L16-4" fill="none" stroke="#fff" stroke-width="4" /><path d="M-20-5H20" stroke="#ff6a1a" stroke-width="7" stroke-linecap="round" />';
const GOAL = '<path d="M-38 6V-38H38V6" fill="#fff" stroke="#2a1259" stroke-width="12" stroke-linejoin="round" stroke-linecap="round" /><path d="M-38 6V-38H38V6" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" /><path d="M-24-36V6M24-36V6M-36-22H36M-36-6H36" stroke="#b9c4de" stroke-width="2" />';
const KINDS = ['#4aa8ff', '#ff6fb5', '#9a6bff', '#38c98a', '#ff8a3c', '#2fc9d6', '#f05a6a'];

/** What makes a kind of match special: hoops or goals that count for more, the points that win it, or else how long it lasts. Below that, how many play. */
export function kindPicture(id: string, all: readonly string[], two?: TwoPeople): string {
  const { targetScore, points, halves, minutesPerHalf, playersPerSide } = matchType(id);
  const main = targetScore > 0 ? STAR + number(targetScore, 7, targetScore > 9 ? 26 : 32)
    : points.hoop > matchType().points.hoop ? HOOP + number(points.hoop, -13, 27, '#e0402a')
      : points.goal > matchType().points.goal ? GOAL + number(points.goal, 3, 34, '#1f5fe0')
        : CLOCK + number(inWords(halves * minutesPerHalf), 7, 31);
  const heads = Array.from({ length: perSide(playersPerSide, two) }, (_, i) => [-1, 1].map((side) =>
    `<circle cx="${side * (6 + i * 9)}" cy="37" r="4" fill="${side < 0 ? '#1f5fe0' : '#ff2f5f'}" stroke="#fff" stroke-width="1.600" />`).join('')).join('');
  return picture('-52 -52 104 104', `<rect x="-52" y="-52" width="104" height="104" fill="${KINDS[all.indexOf(id) % KINDS.length] ?? '#4aa8ff'}" /><circle cy="-4" r="60" fill="#fff" opacity=".16" />${main}${heads}`);
}

/** A pitch from above, beside the outline of the biggest there is. */
export function sizePicture(id: string): string {
  const most = Math.max(...pitchSizeIds().map((each) => pitchSize(each).times));
  const share = (pitchSize(id).times / most) ** 1.6;
  return picture('-52 -52 104 104', `<rect x="-52" y="-52" width="104" height="104" fill="#2fb6a0" /><rect x="-40" y="-27" width="80" height="54" rx="7" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="6 6" opacity=".7" />
    <g transform="scale(${share.toFixed(2)})"><rect x="-40" y="-27" width="80" height="54" rx="7" fill="#5fb53f" stroke="#fff" stroke-width="5" /><path d="M0-27V27M-40-10h11v20h-11M40-10h-11v20h11" fill="none" stroke="#fff" stroke-width="4" /><circle r="9" fill="none" stroke="#fff" stroke-width="4" /></g>`);
}

const FLAME = '<path d="M0-30C4-16 20-10 20 8A20 20 0 0 1-20 8C-20-2-14-7-11-14-8-8-5-7-4-8-7-16-4-24 0-30Z" fill="#ff5a1f" stroke="#2a1259" stroke-width="4" stroke-linejoin="round" /><path d="M1-7C3 0 11 3 11 12A11 11 0 0 1-11 12C-11 5-6 4-5-1-2 2 0 0 1-7Z" fill="#ffd23f" />';
/** One, two or three flames, and in a circle of three in a row the middle one is the biggest. */
const FLAMES: readonly (readonly (readonly [x: number, y: number, size: number])[])[] = [[[0, 4, 1.15]], [[-16, 6, 0.92], [16, 6, 0.92]], [[-24, 12, 0.74], [24, 12, 0.74], [0, -2, 1.05]]];
const HEAT = ['#5fd08a', '#ffb13c', '#ff5a7d'];

export function levelPicture(level: Level): string {
  const i = Math.max(0, levels().indexOf(level));
  const flames = (FLAMES[i] ?? FLAMES[2] ?? []).map(([x, y, size]) => `<g transform="translate(${x} ${y}) scale(${size})">${FLAME}</g>`).join('');
  return picture('-52 -52 104 104', `<rect x="-52" y="-52" width="104" height="104" fill="${HEAT[Math.min(i, HEAT.length - 1)]}" />${flames}`);
}
/** Easy, Medium, Hard: a level is called what it is in the lists. */
export const levelName = (level: string): string => level.charAt(0).toUpperCase() + level.slice(1);
