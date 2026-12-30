import { el } from '../../../tools/shared/dom.ts';
import { cfg } from '../../content/config.ts';
import type { Player } from '../../content/character.ts';
import { createPortraits } from '../../presentation/characters/portrait.ts';
import { dressUp } from '../../presentation/characters/surprise.ts';
import { createLettering, isCalm, takeLettersOut } from '../../presentation/library/lettering.ts';
import { createPlayerStand } from '../../presentation/player_stand.ts';
import { herTeam, whoSheIs } from '../arcade/choice.ts';
import { colorOf } from '../arcade/pictures.ts';
import { pictureButton } from '../campaign/buttons.ts';
import { icon } from '../campaign/icons.ts';
import { dances } from '../ending/dances.ts';
import type { Input } from '../input/input.ts';
import { padCap } from '../input/key_caps.ts';
import { openMenu, type Way } from '../menus/navigate.ts';
import { backButton } from '../menus/pieces/back.ts';
import { choiceCard } from '../menus/pieces/card.ts';
import { createNameBox } from '../menus/pieces/name_box.ts';
import '../menus/title.css';
import { gameAudio } from '../sound.ts';
import { tabs, type Thing } from './closet.ts';
import { lookFrom, myPlayer } from './kept.ts';
import './my_player.css';

const PIXELS = 224;
/** In radians: a little to one side, and with her back to us. */
const FACING = { front: 0.4, back: 2.75 };
const TURN = 0.8;
const DANCE_MS = 1900;
/** So that they are all there at once, as big as they can be. */
const columnsFor = (many: number): number => (many <= 6 ? 3 : many <= 8 ? 4 : many <= 10 ? 5 : 6);

/** Her own player, big on the turntable, and everything there is to wear. The ring only tries on, and a press keeps. Nothing has to be saved. */
export function createMyPlayerScreen({ stage, menu, input, mute, onHome, onTeam, onTakeAway }: {
  stage: HTMLElement; menu: HTMLElement; input: Input; mute: boolean; onHome(): void;
  /** To the colours, badge and name of their team. Left out before there is a profile. */
  onTeam?(): void;
  /** Left out when they are the only one. */
  onTakeAway?(): void;
}) {
  const start = myPlayer.inTeam(herTeam()) ?? whoSheIs();
  if (!start) throw new Error('There is nobody on her team to begin with');
  /** What she has kept. What the stand shows may have one thing more. */
  let now: Player = start;
  let beforeSurprise: Player | undefined;
  const sound = (id: string, options?: { strength?: number; step?: number }) => mute || gameAudio().play(id, options);

  const room = el('div', { className: 'on-stand' });
  const scene = el('div', { className: 'scene shown my-player-scene' }, room);
  stage.append(scene);
  const stand = createPlayerStand(room);
  let facing = FACING.front;
  let isBack = false;
  stand.show(now);
  stand.setFace('happy');

  function face(toBack: boolean) {
    if (toBack === isBack) return;
    isBack = toBack;
    stand.turnTo(facing = toBack ? FACING.back : FACING.front);
  }
  const turn = (by: number) => () => stand.turnTo(facing += by);

  let resting: ReturnType<typeof setTimeout> | undefined;
  function dance() {
    const all = Object.values(dances);
    const { clip, face: mood } = all[Math.floor(Math.random() * all.length)] ?? dances.disco;
    stand.play(clip);
    stand.setFace(mood);
    clearTimeout(resting);
    resting = setTimeout(() => {
      stand.play('idle');
      stand.setFace('happy');
    }, DANCE_MS);
  }

  function keep(next: Player) {
    now = { ...next, id: myPlayer.id };
    myPlayer.keep(lookFrom(now));
    stand.show(now);
    undo.hidden = undo.disabled = !beforeSurprise;
  }

  // Pictures of her with each thing on, one at a time while the page goes on moving. They share one canvas, because a browser allows only a few.
  const portraits = createPortraits(PIXELS);
  const drawn = new Map<string, string>();
  let toDraw: { key: string; look: Player; thing: Thing; place: Element }[] = [];
  function drawNext() {
    const next = toDraw.shift();
    if (!next) return;
    let picture = drawn.get(next.key);
    if (!picture) drawn.set(next.key, picture = portraits.draw(next.look, next.thing.view));
    next.place.replaceChildren(el('img', { src: picture, alt: '' }));
  }

  let tab = 0;
  const tabButtons = tabs.map(({ label }, i) => {
    const button = el('button', { type: 'button', className: 'tab' }, label);
    button.addEventListener('focus', () => showTab(i));
    button.addEventListener('click', () => {
      showTab(i);
      focusPicked();
    });
    return button;
  });
  const caps = [el('span', { className: 'cap' }), el('span', { className: 'cap' })] as const;
  const grid = el('div', { className: 'grid' });
  let things: readonly Thing[] = [];
  let cards: HTMLButtonElement[] = [];
  let columns = 1;

  function showCards() {
    things = tabs[tab]?.things() ?? [];
    columns = columnsFor(things.length);
    toDraw = [];
    cards = things.map((thing, i) => {
      const card = choiceCard({ name: thing.name, picture: '' }, thing.isOn(now), () => pick(i));
      const place = card.querySelector('.picture');
      const look = { ...now, ...thing.with(now), role: now.role };
      if (place) toDraw.push({ key: `${thing.view} ${JSON.stringify(look)}`, look, thing, place });
      return card;
    });
    // Whatever is known already is there at once.
    toDraw = toDraw.filter(({ key, place }) => {
      const picture = drawn.get(key);
      if (picture) place.replaceChildren(el('img', { src: picture, alt: '' }));
      return !picture;
    });
    grid.style.setProperty('--columns', String(columns));
    grid.style.setProperty('--rows', String(Math.max(2, Math.ceil(things.length / columns))));
    grid.replaceChildren(...cards);
  }
  function showTab(to: number) {
    if (to === tab && cards.length) return;
    tab = to;
    tabButtons.forEach((button, i) => button.setAttribute('aria-current', String(i === tab)));
    showCards();
  }
  const focusPicked = () => (cards[things.findIndex((thing) => thing.isOn(now))] ?? cards[0])?.focus();

  function pick(i: number) {
    const thing = things[i];
    if (!thing) return;
    beforeSurprise = undefined;
    keep({ ...now, ...thing.with(now), role: now.role });
    showCards();
    cards[i]?.focus();
    sound('dodge');
    dance();
  }
  grid.addEventListener('focusin', ({ target }) => {
    const thing = things[cards.findIndex((card) => card === target)];
    if (!thing) return;
    stand.show({ ...now, ...thing.with(now), role: now.role });
    face(thing.view === 'back');
  });
  grid.addEventListener('focusout', () => stand.show(now));

  const nameBox = createNameBox(now.name, (typed) => keep({ ...now, name: typed }));
  const { element: name, endTyping } = nameBox;

  const number = el('button', { type: 'button', className: 'number' });
  const { min, max } = cfg('characters.limits.number');
  function showNumber() {
    number.replaceChildren(el('i', { ariaHidden: 'true', innerHTML: icon('left') }), el('b', {}, String(now.number)), el('i', { ariaHidden: 'true', innerHTML: icon('right') }));
    number.ariaLabel = `Number ${now.number}`;
  }
  function changeNumber(by: number) {
    const many = max - min + 1;
    keep({ ...now, number: min + ((now.number - min + by + many) % many) });
    showNumber();
    sound('menu-move');
    // The number is on her shirt in some of the pictures.
    drawn.clear();
    showCards();
  }
  // The arrows on it can be clicked on.
  number.addEventListener('click', ({ clientX, detail }) => {
    const { x, width } = number.getBoundingClientRect();
    changeNumber(detail > 0 && clientX < x + width / 2 ? -1 : 1);
  });
  showNumber();

  const luck = pictureButton('Surprise me!', 'dice', 'luck', () => {
    beforeSurprise = now;
    keep({ ...now, ...dressUp(now), role: now.role });
    showCards();
    face(false);
    sound('crowd-wow');
    dance();
  });
  const undo = pictureButton('Put back', 'again', 'undo', () => {
    if (!beforeSurprise) return;
    const back = beforeSurprise;
    beforeSurprise = undefined;
    luck.focus();
    keep(back);
    showCards();
  });
  undo.hidden = undo.disabled = true;
  const turnButton = (to: 'left' | 'right', by: number) => {
    const button = pictureButton('', to, 'turn', turn(by));
    button.ariaLabel = `Turn ${to}`;
    return button;
  };

  const title = createLettering([{ text: 'Dress up', tone: 'gold' }], { edge: '#8a2be2', pixelsPerEm: 100 });
  const screen = el('section', { className: 'title my-player', ariaLabel: 'Dress up' },
    el('h1', { ariaLabel: 'Dress up' }, title.element),
    el('nav', { className: 'tabs' }, caps[0], ...tabButtons, caps[1]),
    grid,
    el('div', { className: 'about-her' }, turnButton('left', -TURN), name, number, turnButton('right', TURN)),
    el('div', { className: 'lucky' }, luck, undo),
    ...(onTeam ? [pictureButton('Our team', 'shirt', 'to-team', () => leave(onTeam))] : []),
    ...(onTakeAway ? [pictureButton('Take away', 'minus', 'take-away', () => leave(onTakeAway))] : []),
    backButton(input));
  screen.style.setProperty('--team', colorOf(now.team));
  menu.replaceChildren(screen);
  showTab(0);
  showCards();
  tabButtons[0]?.setAttribute('aria-current', 'true');

  function steer(way: Way): boolean {
    const at = document.activeElement;
    if (at === number && (way === 'left' || way === 'right')) {
      changeNumber(way === 'left' ? -1 : 1);
      return true;
    }
    const card = cards.findIndex((each) => each === at);
    if (way === 'up' && card >= 0 && card < columns) tabButtons[tab]?.focus();
    else if (way === 'down' && tabButtons.some((each) => each === at)) focusPicked();
    else return false;
    sound('menu-move');
    return true;
  }

  let closeMenu: (() => void) | undefined;
  function leave(then: () => void = onHome) {
    if (!closeMenu) return;
    endTyping();
    closeMenu();
    closeMenu = undefined;
    stand.show(now);
    then();
  }

  let holding = '';
  let frame = 0;
  (function look() {
    frame = requestAnimationFrame(look);
    drawNext();
    const using = `${input.lastUsed()} ${input.padMake()}`;
    if (using === holding) return;
    holding = using;
    const onPad = input.lastUsed() === 'gamepad';
    const buttons = [cfg('controls.menuButtons.before')[0], cfg('controls.menuButtons.after')[0]];
    caps.forEach((cap, i) => {
      const button = buttons[i];
      cap.replaceChildren(...(onPad && button !== undefined ? [padCap(input, button)] : []));
    });
  })();

  return {
    /** Her player is there, and the pictures of the first tab, so that nothing fills in while the page is swept back. */
    ready: Promise.resolve().then(() => { while (toDraw.length) drawNext(); }),
    begin() {
      closeMenu = openMenu(screen, {
        input, steer,
        back: () => (nameBox.isTyping() ? endTyping() : leave()),
        turnPage(by) {
          showTab((tab + by + tabs.length) % tabs.length);
          focusPicked();
          sound('menu-move');
        },
      });
      if (!isCalm()) title.land(22);
      focusPicked();
      stand.play('waveHello');
    },
    dispose() {
      cancelAnimationFrame(frame);
      clearTimeout(resting);
      closeMenu?.();
      closeMenu = undefined;
      toDraw = [];
      portraits.dispose();
      stand.dispose();
      scene.remove();
      takeLettersOut(screen);
      screen.remove();
    },
  };
}
