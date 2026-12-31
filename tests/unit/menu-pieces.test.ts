import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const GAME = 'src/game/';
const filesOf = (kind: string) => readdirSync(GAME, { recursive: true, encoding: 'utf8' }).map((each) => each.replaceAll('\\', '/'))
  .filter((each) => each.endsWith(kind) && !each.startsWith('menus/pieces/'));

/** Not menus: they lie over a match, and are graphics or for a grown-up. */
const NO_MENU: Readonly<Record<string, string>> = {
  'hud/': 'over a match: the two small buttons in the corner and the hints',
  'tuning/': 'for a grown-up',
  'ending/': 'a party, with the big words',
  'replay/': 'over a match',
  'camera_crew.css': 'over a match',
  'saved/': 'the small number of a game, over a match',
  'input/key_caps.css': 'the signs of a gamepad have the colours that are on it',
  'menus/wipe.css': 'a drawing that goes over the whole picture',
};
/** Drawings in the CSS of a menu, by how their rule begins. */
const DRAWN: Readonly<Record<string, string>> = {
  '.how-to .': 'the pictures in How to play', '.how-to circle': 'the same', '.how-to :is(.full': 'the same',
  '.scene': 'what is behind the title', '#game:empty': 'what is behind the title', '.my-player-scene': 'what is behind the wardrobe',
  '.space': 'the sky round the world', '.tour .route': 'the way across the world, and its stops', '.crowning .rays': 'the light behind the cup',
  '.passport': 'a book of paper', '.arcade-setup .machine': 'a fruit machine', '.big-stars': 'three stars of gold',
};
const isMenu = (file: string) => !Object.keys(NO_MENU).some((each) => file.startsWith(each));

/** Each rule with the colour numbers in it. White and see-through have a name of their own in CSS. */
function numbersIn(css: string): string[] {
  const rules = css.replaceAll(/\/\*[^]*?\*\/|url\("[^"]*"\)/g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g);
  return [...rules].flatMap(([, selector = '', inside = '']) => {
    const rule = selector.trim().replace(/^#menu /, '');
    if (Object.keys(DRAWN).some((each) => rule.startsWith(each))) return [];
    return [...inside.matchAll(/#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\([^)]*\)/gi)].map(([number]) => `${rule}: ${number}`);
  });
}

it('finds a colour that a page has made up itself, and not one with a name', () => {
  expect(numbersIn('/* #123456 */ #menu .title .mine { color: #ffd21f; background: rgb(1 2 3 / 40%); }')).toHaveLength(2);
  expect(numbersIn('.mine { color: var(--yellow); border-color: white; } .passport .page { color: #4a2a8a; }')).toEqual([]);
});

it('every menu takes its colours by name from pieces/colors.css', () => {
  const files = filesOf('.css').filter(isMenu);
  expect(files.length).toBeGreaterThan(5);
  expect(files.flatMap((file) => numbersIn(readFileSync(GAME + file, 'utf8')).map((each) => `${file}: ${each}`))).toEqual([]);
});

it('every button of a menu is made in pieces/', () => {
  const made = filesOf('.ts').filter(isMenu).filter((file) => /el\(\s*['"]button|createElement\(\s*['"]button|<button/.test(readFileSync(GAME + file, 'utf8')));
  expect(made).toEqual([]);
});

it('every name of a colour that is used is there', () => {
  const colors = readFileSync(`${GAME}menus/pieces/colors.css`, 'utf8');
  const used = [...filesOf('.css').filter(isMenu), ...readdirSync(`${GAME}menus/pieces`).filter((each) => each.endsWith('.css')).map((each) => `menus/pieces/${each}`)];
  const all = used.map((file) => readFileSync(GAME + file, 'utf8')).join('\n');
  // Some are given by a page: how many columns, or the colour of a person.
  const code = [...filesOf('.ts').map((each) => GAME + each), ...readdirSync(`${GAME}menus/pieces`).filter((each) => each.endsWith('.ts')).map((each) => `${GAME}menus/pieces/${each}`)].map((file) => readFileSync(file, 'utf8')).join('\n');
  const missing = [...new Set([...all.matchAll(/var\((--[\w-]+)\)/g)].map(([, name = '']) => name))]
    .filter((name) => !`${colors}\n${all}`.includes(`${name}:`) && !code.includes(name));
  expect(missing).toEqual([]);
});
