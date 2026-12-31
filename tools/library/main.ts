import { savedCharacters } from '../../src/content/character_files.ts';
import type { Character } from '../../src/content/character.ts';
import { loadPlayers } from '../character/players.ts';
import { chip, createControls, group } from '../shared/controls.ts';
import { byId, el } from '../shared/dom.ts';
import { createStand } from '../../src/presentation/stand.ts';
import { animationShelf, effectShelf, type Exhibit, graphicShelf, menuShelf, type Shelf } from './shelves.ts';

const SLOW = 0.2;
/** A breath between one playing and the next. */
const LOOP_GAP_SECONDS = 0.5;

/** Whoever is on disk now, or the ones built into the page if the server is off. */
async function findPlayers(): Promise<Character[]> {
  try {
    const all = (await loadPlayers()).entries.map(({ draft }) => draft);
    // Keepers last: their gloves and kit are the odd ones out.
    return [...all.filter(({ role }) => role !== 'keeper'), ...all.filter(({ role }) => role === 'keeper')];
  } catch (error) {
    console.warn('The server is off, so these are the players the page came with:', error);
    return savedCharacters();
  }
}

let exhibit: Exhibit | undefined;
let waited = 0;
/** Stopped at one moment, for a picture. */
let frozen = false;

const loop = byId('loop', HTMLButtonElement);
const slow = byId('slow', HTMLButtonElement);
const gameView = byId('game-view', HTMLButtonElement);
const isOn = (button: HTMLButtonElement) => button.ariaPressed === 'true';

const stand = createStand(byId('stage', HTMLElement), {
  label: 'What you picked',
  onFrame(seconds) {
    if (!exhibit) return 0;
    const speed = isOn(slow) ? SLOW : 1;
    if (!frozen) exhibit.update(seconds * speed, speed);
    waited = isOn(loop) && exhibit.done ? waited + seconds : 0;
    if (waited > LOOP_GAP_SECONDS) play();
    return exhibit.lift ?? 0;
  },
});

const players = await findPlayers();
const shelves: Readonly<Record<string, Shelf>> = {
  animations: animationShelf(stand, players),
  effects: effectShelf(stand),
  graphics: graphicShelf(byId('layer', HTMLElement)),
  menus: menuShelf(byId('layer', HTMLElement)),
};

function play() {
  waited = 0;
  frozen = false;
  exhibit?.play();
}

// The address says what is on show, so that a link or a screenshot can go straight to one thing:
// #graphics/hype-bar?pick=Full&view=game&at=0.2 is a full bar in Game view, stopped after 0.2 seconds.
const chosen = new Map<string, string>();

async function openFromAddress() {
  const [path = '', query] = decodeURIComponent(location.hash.slice(1)).split('?');
  const [wantedShelf = '', wantedItem = ''] = path.split('/');
  const shelfId = Object.hasOwn(shelves, wantedShelf) ? wantedShelf : 'animations';
  const shelf = shelves[shelfId];
  if (!shelf) return;
  const item = Object.hasOwn(shelf.items, wantedItem) ? wantedItem : Object.keys(shelf.items)[0];
  if (item === undefined) return;

  showLinks('tabs', Object.entries(shelves).map(([id, { label }]) => [`#${id}`, label, id === shelfId]));
  showLinks('items', Object.entries(shelf.items).map(([id, label]) => [`#${shelfId}/${id}`, label, id === item]));
  document.body.classList.toggle('flat', !!shelf.flat);

  const { title, options } = shelf.choices(item);
  const extra = new URLSearchParams(query);
  const pick = extra.get('pick');
  if (pick !== null && Object.hasOwn(options, pick)) chosen.set(shelfId, pick);
  const last = chosen.get(shelfId);
  const choice = last !== undefined && Object.hasOwn(options, last) ? last : Object.keys(options)[0];
  const controls = createControls();
  byId('controls', HTMLElement).replaceChildren(group(title, '', ...Object.entries(options).map(([id, label]) =>
    controls.toggle('radio', 'choice', chip(label), () => id === (chosen.get(shelfId) ?? choice), () => {
      chosen.set(shelfId, id);
      show(shelf, item, id);
    }))));
  controls.refresh();
  if (choice === undefined) return;

  show(shelf, item, choice);
  if (extra.get('view') === 'game' && !isOn(gameView)) await setGameView(true);
  const at = Number(extra.get('at') ?? NaN);
  if (at >= 0) {
    exhibit?.stopAt(at);
    frozen = true;
  }
}

function show(shelf: Shelf, item: string, choice: string) {
  exhibit?.close();
  exhibit = undefined;
  exhibit = shelf.open(item, choice);
  play();
}

function showLinks(id: string, links: readonly (readonly [href: string, label: string, current: boolean])[]) {
  byId(id, HTMLElement).replaceChildren(...links.map(([href, label, current]) => {
    const link = el('a', { href }, label);
    if (current) link.ariaCurrent = 'true';
    // The address does not change when the one on show is pressed again, so nothing else would happen.
    link.addEventListener('click', () => current && play());
    return link;
  }));
}

byId('again', HTMLButtonElement).addEventListener('click', play);
for (const button of [loop, slow]) button.addEventListener('click', () => (button.ariaPressed = String(!isOn(button))));
async function setGameView(on: boolean) {
  gameView.ariaPressed = String(on);
  document.body.classList.toggle('game', on);
  await stand.setView(on ? 'game' : 'close');
  play();
}
gameView.addEventListener('click', () => setGameView(!isOn(gameView)));
window.addEventListener('hashchange', openFromAddress);
await openFromAddress();
