import { el } from '../../../tools/shared/dom.ts';
import { matchType, team } from '../../content/lookup.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import { createLettering, isCalm, takeLettersOut } from '../../presentation/library/lettering.ts';
import { pictureButton, replay } from '../campaign/buttons.ts';
import type { Input } from '../input/input.ts';
import { openMenu, type Way } from '../menus/navigate.ts';
import '../menus/title.css';
import type { Plan, TwoPeople } from '../setup.ts';
import { gameAudio } from '../sound.ts';
import './arcade.css';
import { type Choice, choices, type KeptChoice, type Reel, REELS, surprise } from './choice.ts';
import { facesOf } from './faces.ts';
import { arenaPicture, colorOf, kindPicture, levelName, levelPicture, teamPicture } from './pictures.ts';
import { planArcade } from './plan.ts';
import { spinReels } from './reels.ts';
import { createArcadeScene } from './scene.ts';
import { openTwo, setTwo, twoNow } from './two.ts';

/** One thing to pick. */
interface Option { id: string; name: string; picture: string; words?: string; color?: string }
/** What there is to choose, one round picture each. A new one is an entry here and a field in `Choice`. */
interface Part { id: keyof Choice; label: string; options: readonly Option[]; now(choice: Choice): string; with(choice: Choice, id: string): Choice }

/** Letters this long still fit at the full size. */
const FULL_SIZE_LETTERS = 6;
/** More than this in one row are too small to tell apart. */
const MOST_IN_A_ROW = 9;
/** After the last reel, long enough to see what came out. */
const LOOK_MS = 420;

interface ArcadeScreenOptions {
  stage: HTMLElement;
  menu: HTMLElement;
  input: Input;
  address: URLSearchParams;
  quality: Quality;
  mute: boolean;
  kept: KeptChoice;
  onPlay(plan: Plan): void;
  onHome(): void;
}

/** The whole match on one screen: both teams, where, and what kind. PLAY is chosen already, and everything else is one step up from it. */
export function createArcadeScreen({ stage, menu, input, address, quality, mute, kept, onPlay, onHome }: ArcadeScreenOptions) {
  const all = choices();
  let choice = kept.now(all);
  /** The match as it is chosen now. */
  const planNow = (from: Choice = choice) => planArcade(from, address, twoNow());
  const sound = (id: string, options?: { strength?: number; step?: number }) => mute || gameAudio().play(id, options);

  const faces = facesOf(all.people);
  const plain = (id: Exclude<keyof Choice, 'people'>) => ({ now: (from: Choice) => from[id], with: (from: Choice, to: string): Choice => ({ ...from, [id]: to }) });
  const parts: readonly Part[] = [
    {
      id: 'people', label: 'You',
      options: all.people.map(({ id, name, number }) => ({ id, name, picture: faces.has(id) ? `<img src="${faces.get(id)}" alt="">` : `<b>${number}</b>` })),
      now: ({ people: [mine = ''] }) => mine,
      with: (from, to) => ({ ...from, people: [to, ...from.people.slice(1).filter((each) => each !== to)] }),
    },
    { id: 'against', label: 'Against', options: all.against.map((id) => ({ id, name: team(id).label, picture: teamPicture(id), color: colorOf(id) })), ...plain('against') },
    { id: 'place', label: 'Where', options: all.place.map((arena) => ({ id: arena.id, name: arena.name, picture: arenaPicture(arena) })), ...plain('place') },
    { id: 'kind', label: 'Match', options: all.kind.map((id) => ({ id, name: matchType(id).label, words: matchType(id).blurb, get picture() { return kindPicture(id, all.kind, twoNow()); } })), ...plain('kind') },
    { id: 'level', label: 'How hard', options: all.level.map((id) => ({ id, name: levelName(id), picture: levelPicture(id) })), ...plain('level') },
  ];
  const chosenOf = (part: Part): Option | undefined => part.options.find(({ id }) => id === part.now(choice));

  const versus = el('h1', { className: 'versus' });
  const kind = el('p', { className: 'kind' });
  const tiles = parts.map((part) => {
    const tile = el('button', { type: 'button', className: 'tile' });
    tile.dataset.part = part.id;
    return tile;
  });
  const shelf = el('div', { className: 'shelf', hidden: true });
  const sweep = el('i', { className: 'sweep', ariaHidden: 'true' });
  const play = pictureButton('Play', 'play', 'start', () => start());
  const friend = pictureButton('', 'two', 'surprise friend', () => changePeople());
  const luck = pictureButton('Surprise me!', 'dice', 'surprise', () => void spin());
  const home = pictureButton('Home', 'home', 'corner left', () => leave(onHome));
  home.dataset.back = '';
  // First in the document is what the menu chooses first.
  const screen = el('section', { className: 'title arcade-setup', ariaLabel: 'Arcade' }, sweep, play, luck, friend, versus, kind, el('div', { className: 'tiles' }, ...tiles), shelf, home);
  menu.replaceChildren(screen);

  /** Which of the parts has its pictures out. */
  let open: Part | undefined;
  let cards: HTMLButtonElement[] = [];
  let lastTile = tiles[0];
  let reels: ReturnType<typeof spinReels> | undefined;
  let isLeaving = false;
  let closeMenu: (() => void) | undefined;
  let closeTwo: (() => void) | undefined;

  const scene = createArcadeScene(stage, {
    quality, plan: planNow(), mood: all.level.indexOf(choice.level),
    onLand(isFront) { sound(isFront ? 'dunk' : 'bounce', { strength: isFront ? 0.35 : 0.5 }); },
    onArena() { if (!isCalm()) replay(sweep, 'goes'); },
  });

  function showNames(land: boolean) {
    takeLettersOut(versus);
    const [me, them] = [chosenOf(parts[0]!), chosenOf(parts[1]!)];
    const named = (name: string, color: string, className: string) => {
      const lettering = createLettering([{ text: name, tone: 'own' }], { edge: color, pixelsPerEm: 100 });
      lettering.element.style.fontSize = `${Math.min(1, FULL_SIZE_LETTERS / name.length)}em`;
      if (land && !isCalm()) lettering.land(22);
      return el('span', { className }, lettering.element);
    };
    const vs = createLettering([{ text: 'vs', tone: 'gold' }], { edge: '#8a2be2', pixelsPerEm: 100 });
    const { people: [mine = ''] } = choice;
    // With two people it says who each of them is, instead of only her and a team.
    const second = secondOf(twoNow());
    const both = twoNow() === 'together' && second ? `${me?.name} + ${second.name}` : me?.name ?? '';
    const across = twoNow() === 'against' && second ? second.name : them?.name ?? '';
    const ours = all.people.find(({ id }) => id === mine)?.team ?? '';
    versus.replaceChildren(
      named(both, ours ? colorOf(ours) : '#1f5fe0', 'mine'), el('span', { className: 'vs' }, vs.element), named(across, colorOf(choice.against), 'theirs'));
    versus.ariaLabel = `${both} against ${across}`;
  }

  function dress(button: HTMLElement, { picture, color }: Option) {
    button.innerHTML = picture;
    if (color) button.style.setProperty('--team', color);
  }
  function showTile(i: number) {
    const [part, tile] = [parts[i], tiles[i]];
    const option = part && chosenOf(part);
    if (!part || !tile || !option) return;
    dress(tile, option);
    tile.ariaLabel = `${part.label}: ${option.name}`;
  }
  function showKind(changes: boolean) {
    const option = chosenOf(parts[3]!);
    const two = twoNow();
    kind.textContent = `${option?.name ?? ''}${two ? ` · ${two === 'against' ? 'Against each other' : 'Together'}` : ''}`;
    if (changes) replay(kind, 'changes');
  }

  /** Whoever a second person would be. */
  function secondOf(two: TwoPeople | undefined) {
    const { cast, people: [, id] } = planArcade(choice, address, two);
    return cast.find((each) => each.id === id);
  }
  function showPeople() {
    friend.lastChild?.replaceWith(twoNow() ? '1 player' : '2 players');
    showTile(parts.findIndex(({ id }) => id === 'kind'));
    showKind(false);
    showNames(true);
  }
  /** From one to two, by asking them how and with what, or back to one. */
  function changePeople() {
    if (reels || isLeaving || closeTwo) return;
    if (twoNow()) {
      setTwo(undefined);
      showPeople();
      scene.show(planNow());
      return play.focus();
    }
    closeMenu?.();
    closeMenu = undefined;
    screen.classList.add('asking');
    const goOn = () => {
      closeTwo = undefined;
      screen.classList.remove('asking');
      closeMenu = openMenu(screen, { input, back: goBack, steer });
    };
    closeTwo = openTwo(menu, {
      input, sound,
      whoFor: (way) => [all.people.find(({ id }) => id === choice.people[0]), secondOf(way)].flatMap((each) => each ?? []),
      onBack() {
        goOn();
        friend.focus();
      },
      onDone(way) {
        setTwo(way);
        goOn();
        showPeople();
        scene.show(planNow());
        scene.cheer();
        sound('crowd-cheer');
      },
    });
  }

  function showShelf(part: Part | undefined) {
    if (part === open) return;
    open = part;
    shelf.hidden = !part;
    screen.classList.toggle('choosing', part !== undefined);
    tiles.forEach((tile, i) => tile.classList.toggle('open', parts[i] === part));
    cards = [];
    if (!part) return shelf.replaceChildren();
    const rows = Math.ceil(part.options.length / MOST_IN_A_ROW);
    shelf.style.setProperty('--across', String(Math.ceil(part.options.length / rows)));
    shelf.style.setProperty('--rows', String(rows));
    shelf.style.setProperty('--at', String(parts.indexOf(part) - (parts.length - 1) / 2));
    cards = part.options.map((option) => {
      const card = el('button', { type: 'button', className: 'card', ariaLabel: option.name });
      dress(card, option);
      // With the mouse she may want to look at a few more. Any other press means this one, and Play is next.
      card.addEventListener('click', ({ detail }) => { if (!detail) play.focus(); });
      return card;
    });
    shelf.replaceChildren(el('p', { className: 'name' }), el('div', { className: 'cards' }, ...cards));
    showChosen(false);
    if (!isCalm()) replay(shelf, 'opens');
  }
  function showChosen(land = true) {
    if (!open) return;
    const now = open.now(choice);
    const option = chosenOf(open);
    cards.forEach((card, i) => {
      const isIt = open?.options[i]?.id === now;
      card.classList.toggle('chosen', isIt);
      if (isIt) card.setAttribute('aria-current', 'true');
      else card.removeAttribute('aria-current');
    });
    const name = shelf.querySelector('.name');
    name?.replaceChildren(option?.name ?? '', ...(option?.words ? [el('small', {}, option.words)] : []));
    if (land && name) replay(name, 'changes');
  }

  function pick(part: Part, id: string) {
    if (part.now(choice) === id || isLeaving) return;
    choice = part.with(choice, id);
    kept.set(choice);
    showTile(parts.indexOf(part));
    showChosen();
    sound('dodge');
    if (part.id === 'people' || part.id === 'against') showNames(true);
    if (part.id === 'kind') showKind(true);
    scene.show(planNow());
    if (part.id === 'level') scene.setMood(all.level.indexOf(choice.level));
  }

  /** Three reels: whom, where and what kind of match. What comes out is known, and kept, before they begin to turn. */
  async function spin() {
    if (reels || isLeaving) return;
    const before = choice;
    const to = surprise(before, Math.random, all);
    kept.set(to);
    screen.classList.add('spinning');
    sound('perfect');
    let step = 0;
    const setups = REELS.map((reel) => {
      const part = parts.find(({ id }) => id === reel)!;
      const last = part.options.find(({ id }) => id === to[reel]);
      const color = last?.color;
      return { all: part.options.map(({ picture }) => picture), last: last?.picture ?? '', colors: part.options.map((each) => each.color ?? ''), ...(color ? { lastColor: color } : {}) };
    });
    let arenaMayCome = () => {};
    const whenItStops = new Promise<void>((done) => { arenaMayCome = done; });
    const its = spinReels(screen, setups, {
      onTick: () => sound('menu-move'),
      onStop(i) {
        const reel: Reel | undefined = REELS[i];
        if (!reel || isLeaving) return;
        choice = { ...choice, [reel]: to[reel] };
        showTile(parts.findIndex(({ id }) => id === reel));
        sound('combo', { step: step++ * 2 });
        if (reel === 'against') {
          showNames(true);
          // Its new arena is being made meanwhile, and waits for its own reel.
          scene.show(planNow({ ...choice, place: to.place }), whenItStops);
        }
        if (reel === 'place') arenaMayCome();
        if (reel === 'kind') {
          showKind(true);
          scene.show(planNow());
        }
      },
    });
    reels = its;
    await its.done;
    arenaMayCome();
    if (isLeaving) return;
    scene.cheer();
    sound('crowd-wow');
    await new Promise((done) => setTimeout(done, isCalm() ? LOOK_MS * 2 : LOOK_MS));
    await its.putAway();
    reels = undefined;
    screen.classList.remove('spinning');
    // The same button again plays it.
    if (!isLeaving && document.activeElement === luck) play.focus();
    if (!isLeaving) replay(play, 'offers');
  }

  screen.addEventListener('focusin', ({ target }) => {
    if (isLeaving || !(target instanceof HTMLElement)) return;
    const tile = tiles.findIndex((each) => each === target);
    const card = cards.findIndex((each) => each === target);
    if (tile >= 0) {
      lastTile = tiles[tile];
      showShelf(parts[tile]);
    } else if (card >= 0 && open) {
      const option = open.options[card];
      if (option) pick(open, option.id);
    } else showShelf(undefined);
  });
  tiles.forEach((tile) => tile.addEventListener('click', ({ detail }) => { if (!detail) chosenCard()?.focus(); }));
  // Whoever stands there can be clicked on too.
  screen.addEventListener('click', ({ target, clientX }) => {
    if (target !== screen) return;
    const across = clientX / screen.clientWidth;
    if (across < 0.36) tiles[0]?.focus();
    else if (across > 0.64) tiles[1]?.focus();
    else play.focus();
  });

  const chosenCard = () => cards.find((card) => card.classList.contains('chosen')) ?? cards[0];
  /** Where each way leads. Not simply the nearest, because looking at a card is choosing it. */
  function nextFrom(way: Way): HTMLElement | undefined {
    const from = document.activeElement;
    const side = way === 'left' ? -1 : way === 'right' ? 1 : 0;
    const tile = tiles.findIndex((each) => each === from);
    const card = cards.findIndex((each) => each === from);
    if (card >= 0) {
      // Round again at the ends.
      if (side) return cards[(card + side + cards.length) % cards.length];
      const across = Number(shelf.style.getPropertyValue('--across'));
      return cards[card + (way === 'up' ? -across : across)] ?? (way === 'up' ? home : lastTile);
    }
    if (tile >= 0) return side ? tiles[tile + side] : way === 'up' ? chosenCard() : play;
    if (from === play) return way === 'up' ? lastTile : way === 'right' ? luck : way === 'left' ? friend : undefined;
    if (from === friend) return way === 'up' ? tiles[0] : way === 'right' ? play : undefined;
    if (from === luck) return way === 'up' ? tiles.at(-1) : way === 'left' ? play : undefined;
    return way === 'down' || way === 'right' ? play : from === home ? undefined : play;
  }
  function steer(way: Way): boolean {
    const to = reels ? undefined : nextFrom(way);
    if (!to) return true;
    to.focus();
    sound('menu-move');
    return true;
  }

  function goBack() {
    // One step at a time: first the pictures go away.
    if (open) play.focus();
    else leave(onHome);
  }
  function leave(then: () => void) {
    if (isLeaving) return;
    isLeaving = true;
    closeMenu?.();
    closeMenu = undefined;
    then();
  }
  function start() {
    // In the middle of a spin, she plays what comes out of it.
    choice = kept.now(all);
    leave(() => {
      sound('crowd-cheer');
      scene.cheer();
      play.classList.add('pressed');
      onPlay(planNow());
    });
  }

  friend.lastChild?.replaceWith(twoNow() ? '1 player' : '2 players');
  parts.forEach((_, i) => showTile(i));
  showKind(false);
  showNames(false);

  return {
    ready: scene.ready,
    /** Call it as it comes into sight. */
    begin() {
      showNames(true);
      scene.begin();
      closeMenu = openMenu(screen, { input, back: goBack, steer });
    },
    dispose() {
      isLeaving = true;
      closeMenu?.();
      closeTwo?.();
      void reels?.putAway(true);
      scene.dispose();
      takeLettersOut(screen);
      screen.remove();
    },
  };
}
export type ArcadeScreen = ReturnType<typeof createArcadeScreen>;
