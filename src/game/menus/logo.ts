// The letters are Exo 2 (assets/fonts/) turned into shapes, so that the logo is there before the font has loaded, and so
// that nothing shows where the pieces of a letter overlap. They already lean and climb. The balls are 100 in radius about 0,0.
const KICK = 'M171 119l-29 211 65-9 10-71 0-17 9-1 32 82 70-9-38-81-7-9-7-5 13-10 7-8 60-97-72 9-51 85-10 2 4-18 9-63zM346 303l65-8 29-211-65 8zM529 69l-17 5-15 6-12 7-11 10-12 19-7 15-5 19-7 34-2 31 0 13 3 21 8 16 5 6 6 5 16 7 21 2 34-3 30-6 33-12-3-47-49 9-21 2-7 0-6-4-2-5 0-24 7-44 4-12 4-8 5-5 10-4 70-8 7-48-19-3-17 0-26 2zM629 59l-29 211 65-8 10-72 0-16 9-1 32 82 70-9-38-81-7-9-7-5 13-11 7-8 59-97-72 10-50 85-10 1 4-18 9-62z';
const DUNK = 'M347 548l74-7 39-7 16-5 14-7 11-8 10-11 8-13 9-25 7-31 4-29 1-15-2-25-6-18-5-7-6-6-7-4-8-4-9-2-20-2-44 4-66 12-29 211zM428 374l31-3 6 2 4 4 2 8 1 12-5 43-7 27-5 11-6 7-13 6-26 4 16-121zM883 359l-1 17 0 18-2 0-6-18-7-16-36-66-7-10-4-3-10-1-26 4-7 2-6 4-3 6-4 11-26 190 60-8 13-93 2-35 2 0 9 30 38 73 7 10 5 3 10 1 26-4 7-2 5-4 4-6 3-12 26-189-59 8zM977 259l-29 210 65-8 10-71 0-17 9-1 32 82 70-9-38-81-7-9-7-5 13-11 7-7 60-97-72 9-51 85-10 1 4-17 9-63zM666 419l-6 27-3 7-4 5-8 5-12 3-11 0-7-3-3-7 0-16 19-136-65 8-18 123-1 24 3 20 6 15 10 11 7 4 7 3 18 4 21 0 13-1 35-8 18-8 7-4 13-12 10-15 8-19 5-23 20-138-65 9z';
const AND = 'M887 112l20-2 14 2-7 29-23 0-9 2-5 2-4 4-2 8 0 7 2 4 6 1 35-4 1-17 35-4-1 16 15-2-3 27-15 2-7 21-8 15-11 12-14 10-18 8-23 5-20 1-15-3-7-4-5-6-2-7-1-9 3-16 5-13 10-9 14-6 0-1-7-1-4-3-6-8-1-16 3-14 8-13 11-9 14-5zM910 192l-34 4-8 3-4 4-2 5-1 8 2 5 4 3 7 0 9-2 10-4 9-9z';
/** Round everything, with no holes left in it. */
const BACK = 'M258 91l-12-8-14-2-68 10-10 4-8 9-4 11-29 211 0 11 7 12 9 7 11 2 76-10 10-5 8-12 5 5 7 5 13 2 80-11-11 80-23-16-24-10-23-5-20 0-12 2-22 7-23 12-16 13-8 8-15 22-4 11-6 19-3 24 2 23 7 22 10 21 17 20 18 15 21 10 11 4 20 4 14 1 21-2 22-7 13-6 17-11 16-15 86-8 44-8 20-7 18-9 16-12 15-17 12 11 10 7 10 4 16 4 24 2 40-4 26-6 22-10 18-11 8 7 13 5 69-9 10-5 9-11 3-8 4-27 11 21 10 11 12 6 8 2 10 1 33-4 10-3 9-5 6 2 9 1 71-9 12-7 8-11 9 8 13 4 79-10 12-6 8-12 2-8-1-12-40-83 66-105 2-11-2-13-5-8-6-5-8-3-8-1-78 10-11 5-8 10-12-8-11-2-68 9-10 3-4 0 1-2 22-9 13-8 17-13 10-11 12-18 6-14 6-20 3-15 0-22-5-24-5-14-10-19-9-12-17-17-18-12-14-6-20-6-12-2-28 0-21 4-14 5-19 10-18 14-4-6-6-5-8-4-9-1-77 10-11 5-8 10-12-7-11-2-68 8-13 6-28-2-33 2-28 5-21 6-19 7-19 13-5-5-6-4-8-3-9 0-65 8-9 3-10 0-75 10-11 5z';
const CYAN = 'M-120 354l-4 4 1 4 11 10 8 3 12 0 12-5 4-1 78 9 6 3 1 4-3 4-49 24-5 0-15-1-7 1-7 3-5 4-3 4-2 6 0 6 5 7 6 5 10 3 9 0 7-1 7-3 5-5 4-6 4-2 59-13 4 1 4 1 5 5-1 5-18 29-3 2-10 3-4 2-4 5-1 7 3 6 6 5 9 2 8-1 7-2 4-4 3-4 1-6 3-3 21-12 6-1 4 3 1 5-13 48-2 3-12 7-4 4-2 6 1 6 4 6 5 5 9 4 10 0 8-1 8-4 5-5 3-5 0-4-1-6-3-5 0-4 32-50 4-3 7-1 5 4 12 35 0 4-4 5-3 6 0 4 2 6 5 6 11 7 0 3-2 7 2 4 5 3 6 1 7-1 4-4 1-5-4-7 0-3 10-9 3-7 0-5-2-5-9-8-1-3 4-42 3-5 25-8 22-10 16 1 14-4 6 1 8 10 11 5 12 1 9-3 6 0 3-2 0 4 2 3 3 3 4 1 6-2 4-4-1-4-4-4-7 0-5 2 1-3-2-5 0-8-2-5-3-3-10-5-16-3-12-10-2-4 10-24 3-21 4-5 5-3 1-3-2-4-6-4-6-4-2-8-8-13 0-4 9-9 17-2 10-6 4-5 2-5 0-5-2-5-6-7-11-6-4-8-6-3-4 1-6 2-8 0-6 2-6 3-3 6-3 2-20 7-5-1-32-12-2-4-2-26 2-2 6-5 3-4 2-5 0-6-2-6-9-8-3-7-6-3-4 0-4 1-6 6-10 5-6 6-2 5-1 5 2 6 4 6 0 3-6 11-4 3-5 1-4-2-8-11-1-4 3-5 0-5-2-4-4-4-6-3-7 0-7 1-5 3-4 4-1 5 1 6 6 5 1 3-4 26-4 4-15 5-6-1-39-26-2-3 0-7-1-5-5-6-4-3-12-4-15 0-7-1-2-6-3-4-7-1-5 1-4 4 0 4 4 5 8 2 0 6-2 6-1 5 1 4 2 5 4 4 6 4 7 2 8 2 4 1 15 20 0 3-1 3-7 2-23-5-8-7-6-2-5 0-5 2-4 2-2 4 1 5 3 4 5 2 11 3 30 26 1 4-7 17-2 2-4 1-81 9-4-1-11-5-11-1-9 4zM39 579l1 4 3 4 4 2 5 1 5-1 5-2 3-3 1-4-1-4-3-3-4-2-5-1-5 1-4 2-3 3zM-27 513l1 3 2 3 8 3 8-2 2-3 1-3 0-4-3-2-8-3-8 2-2 3zM-134 451l1 4 3 4 5 2 6 1 5 0 5-3 4-3 1-4-1-5-3-3-5-3-6-1-5 1-5 2-4 4zM-143 359l2 5 6 2 7-2 2-5-2-4-6-2-7 2z';
const PINK = 'M1380 453l1 4 3 3 5 3 5 0 5 0 5-2 3-4 1-3-1-4-3-4-4-2-5-1-6 1-4 2-4 4zM850 454l2 5 6 4 6 0 11-2 13 4 8 1 8-1 6-1 15-10 10-1 6 2 2 4-1 7-2 3-8 5-1 4 1 3 4 3 5 0 5-1 7-4 14 0 31 18 2 3 0 6-2 3-8 5-3 5-1 6 2 7 5 6 9 4 9 1 13-1 6 2 2 3 0 7-8 9-1 4 0 5 3 5 4 3 7 3 6 0 10-2 5-3 3-3 2-8-4-8 0-3 19-41 6-3 24-3 5 1 22 18 1 3-1 6 1 4 3 4 4 4 7 3 9 1 7-2 7-3 5-7 1-7-5-8-8-5-3-3-4-22 3-5 13-6 7 0 59 24 3 2 3 7 3 4 5 4 5 2 8 2 8-1 8-2 6-4 4-5 2-7-1-5-4-6-5-4-6-2-7-2-9 0-5-2-44-35-1-5 2-3 2-1 6-1 82 6 4 2 6 5 5 3 8 3 7 1 9-1 10-4 7-6 3-7 0-7-3-6-5-5-7-4-8-2-8 0-20 4-25-6-4-4-1-3 2-3 6-3 23-3 14 4 6 0 5-2 5-5 2-4-2-6-4-4-5-2-6-1-16 5-86-11-5-3-4-10 0-4 3-3 80-48 5-2 8 0 6-3 4-3 1-4-1-4-3-4-7-3-8 1-6 2-7 7-89 25-7 0-4-5 0-2 1-3 52-63 4-3 9-1 8-2 5-4 5-4 2-5 1-6 0-5-3-6-8-7-12-4-12 0-12 3-6 5-5 6-2 6 1 9-2 3-41 34-8 2-6-3-1-3 0-3 11-40 1-3 8-5 2-5-1-4-4-4-4-2-6-1-7 2-5 3-2 5 1 6-1 3-52 69-4 3-5 0-12-1-6-2-11-19 5-12-1-6-2-4-4-4-4-3-16-4-4 1-10 5-4 5-3 4 0 6 1 4 2 4 5 5 2 3-4 19-4 4-30 10-4 0-13-4-10 0-8 3-7 7-5 1-12-2-7-8-7-3-16 0-5 2-3 4 4 12 5 4 11 3 3 1 18 20 1 5-6 8-6 15-3 3-4 1-9 1-8 2-7 4-8 6-11 2-5 3-1 4 2 4 4 2 8 1 4 1 9 9 1 5-4 4-12 2-7 3-6 5-5 8-13 5-3 3zM1277 181l1 5 4 5 6 2 6 2 7-1 6-3 4-4 1-5-1-5-4-4-5-3-7-2-7 1-5 3-4 4z';
const PATCHES = 'M-15-1L-28 1L-41 4L-52 6L-54 20L-54 33L-53 45L-41 51L-29 56L-16 60L-9 52L-1 42L7 32L0 21L-8 10zM43-71L32-78L19-83L7-87L-2-81L-11-74L-19-66L-13-58L-6-48L1-38L14-39L28-41L40-41L42-52L43-62zM88-4L81-5L72-6L62-7L58 5L52 17L46 29L52 38L57 47L61 54L72 49L80 42L88 34L89 22L90 9zM-41-91L-29-96L-17-98L-4-99L5-100L13-99L22-98L16-99L9-100L1-100L-14-99L-29-96L-42-91L-42-91L-41-91zM-95 26L-95 30L-95 32L-94 35L-88 48L-80 59L-72 70L-67 74L-63 78L-58 80L-65 73L-70 64L-74 55L-82 46L-89 36zM38 83L26 86L13 87L-1 86L-8 91L-15 94L-22 96L-13 99L-5 100L4 100L17 99L29 96L41 91L41 90L40 87zM-56-58L-61-63L-65-68L-67-71L-76-62L-84-53L-91-42L-93-33L-95-22L-94-12L-89-16L-81-19L-73-22L-69-35L-63-47zM80-59L74-68L66-75L59-81L63-78L67-73L69-68L78-58L86-46L92-34L94-32L96-30L96-27L93-38L87-49z';
const SEAMS = 'M-94-12L-96-2L-96 7L-96 17L-95 26M-22 96L-31 93L-41 90L-50 85L-58 80M-53 45L-59 48L-65 51L-70 53L-74 55M-48-87L-55-83L-62-77L-67-71M-52 6L-58-1L-64-8L-69-15L-73-22M-16 60L-12 68L-9 75L-5 81L-1 86M-19-66L-29-65L-39-63L-48-61L-56-58M7-87L4-91L1-95L-1-97L-4-99M1-38L-3-29L-7-20L-11-11L-15-1M61 54L57 63L51 70L45 77L38 83M46 29L37 30L27 31L17 32L7 32M88 34L90 37L91 39L91 41M69-68L64-70L58-71L51-71L43-71M62-7L58-16L52-25L46-33L40-41M88-4L90-12L92-20L92-27L92-34';

const FOOTBALL = `<defs><radialGradient id="ball-light" cx=".36" cy=".3" r=".75"><stop offset=".5" stop-color="#fff" /><stop offset="1" stop-color="#a9a6de" /></radialGradient></defs>
  <g><circle r="100" fill="url(#ball-light)" /><path d="${PATCHES}" fill="#231a45" /><path d="${SEAMS}" fill="none" stroke="#6f68a8" stroke-width="4" />
  <path d="M-78-38Q-60-74-22-86" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" /></g>`;
const BASKETBALL = `<defs><radialGradient id="basket-light" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#ffc24a" /><stop offset=".55" stop-color="#ff8a1f" /><stop offset="1" stop-color="#d4431a" /></radialGradient></defs>
  <g><circle r="100" fill="url(#basket-light)" /><g fill="none" stroke="#33123f" stroke-width="8"><path d="M-97-24Q4 24 88 47M-26-97Q30 4 26 97M-86 50Q-34 2-70-71M50 87Q-6 10 71-70" /></g>
  <path d="M-76-42Q-58-76-20-88" fill="none" stroke="#fff0c0" stroke-width="9" stroke-linecap="round" /></g>`;
const CROWN = 'M-72 34-84-34-38-4 0-56 38-4 84-34 72 34Z';
const BOLT = 'M1118 128 1196 24 1172 88 1212 82 1128 182 1150 122Z';

const box = (name: string, inside: string) => `<svg class="${name}" viewBox="0 -60 1260 760" aria-hidden="true">${inside}</svg>`;
const fade = (id: string, across: string, ...stops: readonly (readonly [at: number, ink: string])[]) =>
  `<linearGradient id="${id}" ${across}>${stops.map(([at, ink]) => `<stop offset="${at}" stop-color="${ink}" />`).join('')}</linearGradient>`;
// Along the climb of the letters, so that the change of colour runs level with them.
const DOWN = 'gradientUnits="userSpaceOnUse" x1="0" y1="0"';

/** A word: a side to its letters, a pale lip along their tops, and the face, with a harder colour low down. */
const letters = (shape: string, { side, lip, face }: { side: string; lip: string; face: string }) => `
  <path d="${shape}" transform="translate(7 13)" fill="${side}" stroke="${side}" stroke-width="16" stroke-linejoin="round" />
  <path d="${shape}" fill="${side}" stroke="${side}" stroke-width="16" stroke-linejoin="round" />
  <path d="${shape}" fill="${lip}" stroke="${lip}" stroke-width="3" />
  <path d="${shape}" fill="${face}" transform="translate(1 5)" />`;

/** Drawn once each and only ever moved, which costs next to nothing: redrawing any of them for every picture would not. */
const LAYERS = [
  box('splash cyan', `<path d="${CYAN}" fill="#19d3f5" /><path d="${CYAN}" transform="translate(30 52) scale(.8)" fill="#7ff0ff" opacity=".55" />`),
  box('splash pink', `<path d="${PINK}" fill="#ff2fb4" /><path d="${PINK}" transform="translate(236 96) scale(.78)" fill="#ff8fe0" opacity=".5" />`),
  box('backing', `<defs>${fade('neon', 'x1="0" x2="1" y1="0" y2=".25"', [0.05, '#3fe0ff'], [0.4, '#7a4dff'], [0.7, '#ff3fd6'])}</defs>
    <path d="${BACK}" fill="#190a3f" stroke="url(#neon)" stroke-width="16" stroke-linejoin="round" />`),
  box('football', `<g transform="translate(925 112) scale(.95)">${FOOTBALL}</g>`),
  box('basketball', `<g transform="translate(248 500) scale(.9)">${BASKETBALL}</g>`),
  box('kick', `<defs>${fade('ice', `${DOWN} x2="47" y2="360"`, [0.4, '#ffffff'], [0.72, '#e8f4ff'], [0.725, '#a9cdfb'], [0.95, '#7fa8f5'])}</defs>
    ${letters(KICK, { side: '#3b2ba8', lip: '#ffffff', face: 'url(#ice)' })}`),
  box('dunk', `<defs>${fade('fire', `${DOWN} x2="78" y2="600"`, [0.64, '#ffd83a'], [0.79, '#ff9a24'], [0.795, '#ff6d56'], [0.95, '#ff2fa4'])}</defs>
    ${letters(DUNK, { side: '#8a1a86', lip: '#fff3b8', face: 'url(#fire)' })}`),
  box('and', `<path d="${AND}" fill="#190a3f" stroke="#190a3f" stroke-width="34" stroke-linejoin="round" />${letters(AND, { side: '#0b6fb8', lip: '#d6fbff', face: '#2fdcff' })}`),
  box('crown', `<g transform="translate(392 36) rotate(-9)" stroke-linejoin="round"><path d="${CROWN}" fill="none" stroke="#190a3f" stroke-width="34" /><path d="${CROWN}" fill="none" stroke="#ffd42e" stroke-width="13" /></g>`),
  box('bolt', `<path d="${BOLT}" fill="#ffd42e" stroke="#190a3f" stroke-width="16" stroke-linejoin="round" paint-order="stroke" />`),
  box('glint', `<defs><clipPath id="faces"><path d="${KICK}${DUNK}" /></clipPath></defs><g clip-path="url(#faces)"><path class="light" d="M-260 760 60-60H150L-170 760ZM-130 760 190-60H216L-104 760Z" fill="#fff" opacity=".85" /></g>`),
];

/** The name of the game. It lands by itself when it is added to the page: see title.css. */
export function createLogo(): HTMLElement {
  const logo = document.createElement('h1');
  logo.className = 'logo';
  logo.ariaLabel = 'Kick & Dunk';
  logo.innerHTML = LAYERS.join('');
  return logo;
}

/** The two balls out of it, for a moment's wait. */
export function createLogoBalls(): HTMLElement[] {
  return [FOOTBALL, BASKETBALL].map((inside) => {
    const ball = document.createElement('b');
    ball.innerHTML = `<svg viewBox="-102 -102 204 204" aria-hidden="true">${inside}</svg>`;
    return ball;
  });
}
