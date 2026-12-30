import { el } from '../../../tools/shared/dom.ts';
import { cfg } from '../../content/config.ts';
import type { Country } from '../../content/country.ts';
import { isOwnTeam, team, teamIds } from '../../content/lookup.ts';
import type { Quality } from '../../presentation/arena/piece.ts';
import { createLettering, isCalm, takeLettersOut } from '../../presentation/library/lettering.ts';
import type { Input } from '../input/input.ts';
import { colorOf, teamPicture } from '../arcade/pictures.ts';
import { herTeam } from '../arcade/choice.ts';
import { openMenu } from '../menus/navigate.ts';
import { backButton } from '../menus/pieces/back.ts';
import { newMark, pictureButton, replay, wayOn } from '../menus/pieces/button.ts';
import { openChoices } from '../menus/pieces/choices.ts';
import '../menus/title.css';
import { gameAudio } from '../sound.ts';
import './campaign.css';
import { createGlobe } from './globe.ts';
import { goldToTry } from './gold.ts';
import { kindOf } from './match_plan.ts';
import type { Earned, movesOf } from './moves.ts';
import { openPassport } from './passport.ts';
import { placeCalled } from './place.ts';
import { isChampion, nextPlace, openPlaces, type Progress } from './progress.ts';
import { flagPicture, placePicture } from './stamp.ts';

interface MapOptions {
  stage: HTMLElement;
  menu: HTMLElement;
  input: Input;
  quality: Quality;
  mute: boolean;
  countries: readonly Country[];
  progress: Progress;
  /** What she can do, and what the captains teach. */
  moves: ReturnType<typeof movesOf>;
  /** Won just now for the first time: the way on opens while she looks. */
  fresh?: string;
  /** `fresh` was the final: the passport opens first, and the medal lands in it. */
  crowned?: boolean;
  /** The stamp that turns to gold in the passport, which opens first for it. */
  gilded?: string;
  /** Opens with the passport on top, because she comes back from what she chose in there. */
  passport?: boolean;
  /** Where the map opens. Left out, it is the next place, or the last she was at. */
  chosen?: string;
  onPlay(country: Country): void;
  onLearn(earned: Earned): void;
  onHome(): void;
  onFlewTo(id: string): void;
  /** Asks which team is hers before anything else. */
  asksTeam: boolean;
  /** Which one she says, also when it is the same. */
  onTeam(id: string): void;
}

/** Letters this long still fit at the full size. */
const FULL_SIZE_LETTERS = 9;

/** The world with every place of the tour. One button plays, and left and right go somewhere else. */
export function createMap({ stage, menu, input, quality, mute, countries, progress, moves, fresh, crowned = false, gilded, passport: withPassport = false, chosen: wanted, onPlay, onLearn, onHome, onFlewTo, asksTeam, onTeam }: MapOptions) {
  const order = countries.map(({ id }) => id);
  const sound = (id: string, options?: { strength?: number; step?: number }) => mute || gameAudio().play(id, options);
  const next = nextPlace(order, progress);
  const open = openPlaces(order, progress);
  const countryOf = (id: string) => countries.find((each) => each.id === id);
  let chosen = countryOf(wanted ?? '') ?? countryOf(next ?? '') ?? countryOf(progress.at ?? '') ?? countries[0];
  if (!chosen) throw new Error('There is no country in content/tour/ to go to');
  if (!open.includes(chosen.id)) chosen = countryOf(open.at(-1) ?? '') ?? chosen;
  /** The place that has only just opened, which stays dark until the plane gets there. */
  let opening = fresh !== undefined && next !== undefined && next !== fresh ? next : undefined;

  const container = el('div', { className: 'scene shown space' });
  stage.append(container);
  const mine = herTeam();
  const globe = createGlobe(container, {
    countries, quality, color: team(mine).player.shirt, champion: isChampion(countries, progress),
    at: countryOf(progress.at ?? '') ? progress.at ?? '' : cfg('tour.home'),
    state: (id) => (progress.stamps.includes(id) ? 'won' : id === next && id !== opening ? 'open' : 'locked'),
  });

  const name = el('h1', { className: 'where' });
  const words = el('p', { className: 'gold-words' });
  const kind = el('p', { className: 'kind' });
  const stops = new Map(countries.map((country) => {
    const stop = el('li', {});
    stop.innerHTML = placePicture(country);
    stop.style.setProperty('--own', placeCalled(country.flag).color);
    let was: string | undefined;
    // A mouse chooses first and plays with the second click. She never clicks something and is taken by surprise.
    stop.addEventListener('pointerdown', () => { was = chosen?.id; go(country.id); });
    stop.addEventListener('click', () => { if (was === country.id && open.includes(country.id)) start(); });
    return [country.id, stop] as const;
  }));
  const [before, after] = [wayOn('left', () => step('left')), wayOn('right', () => step('right'))];
  const play = pictureButton('Play', 'play', 'yellow', () => start());
  let putPassportAway: (() => void) | undefined;
  function showPassport(focusAfter: HTMLElement, { last, gilded }: { last?: Country; gilded?: Country } = {}) {
    closeMenu?.();
    screen.inert = true;
    putPassportAway = openPassport(menu, { input, countries, progress, last, gilded, earned: moves.earned, sound, onLearn(earned) {
      putPassportAway = undefined;
      leave(() => onLearn(earned));
    }, onClose() {
      putPassportAway = undefined;
      screen.inert = false;
      closeMenu = listen();
      focusAfter.focus();
    } });
  }
  const passport = pictureButton('Passport', 'passport', 'purple to-passport', () => showPassport(passport));
  // A captain still has something to show her.
  if (moves.earned.some(({ isNew }) => isNew)) passport.append(newMark());
  let closeTeams: (() => void) | undefined;
  /** Which team is hers. Back keeps the one it is. */
  function chooseTeam() {
    if (isLeaving) return;
    closeMenu?.();
    screen.classList.add('asking');
    const done = (id: string, to: HTMLElement) => {
      closeTeams = undefined;
      screen.classList.remove('asking');
      closeMenu = listen();
      to.focus();
      onTeam(id);
    };
    closeTeams = openChoices(screen, {
      input, question: 'Which team is yours?', picked: mine, onLook() {},
      options: teamIds().map((id) => ({ id, name: team(id).label, picture: teamPicture(id), color: colorOf(id) })),
      onPick: (id) => done(id, play),
      onBack: () => done(mine, ourTeam),
    });
  }
  const ourTeam = el('button', { type: 'button', className: 'purple our-team', ariaLabel: `Our team: ${team(mine).label}` });
  ourTeam.innerHTML = `<span class="badge-round">${teamPicture(mine)}</span>`;
  ourTeam.style.setProperty('--team', colorOf(mine));
  ourTeam.append('Our team');
  ourTeam.addEventListener('click', chooseTeam);
  const screen = el('section', { className: 'title tour', ariaLabel: 'The map' }, name, el('div', { className: 'about-match' }, kind, words),
    el('div', { className: 'way' }, before.element, el('ol', { className: 'route' }, ...stops.values()), after.element), play, passport, ...(isOwnTeam(mine) ? [] : [ourTeam]), backButton(input));
  menu.replaceChildren(screen);
  // What stands on the world does the same as its stop in the row: the first click goes there, and one on where she is plays.
  screen.addEventListener('click', ({ target, clientX, clientY }) => {
    const id = target === screen ? globe.at(clientX, clientY) : undefined;
    if (id === undefined) return;
    if (id === chosen?.id) start();
    else go(id);
  });
  screen.addEventListener('pointermove', ({ target, clientX, clientY }) => {
    screen.classList.toggle('over-place', target === screen && globe.at(clientX, clientY) !== undefined);
  });

  function showStops() {
    for (const [id, stop] of stops) {
      const state = progress.stamps.includes(id) ? 'won' : id === next && id !== opening ? 'open' : 'locked';
      if (stop.dataset.state === 'locked' && state === 'open') replay(stop, 'opens');
      stop.dataset.state = state;
      stop.classList.toggle('chosen', id === chosen?.id);
      stop.ariaLabel = `${state === 'locked' ? 'Not yet' : countryOf(id)?.name ?? ''}${state === 'won' ? ', won' : ''}`;
      if (id === chosen?.id) stop.setAttribute('aria-current', 'true');
      else stop.removeAttribute('aria-current');
    }
    before.show(chosen?.id !== order[0]);
    after.show(chosen?.id !== order.at(-1));
  }

  function showName(land: boolean) {
    if (!chosen) return;
    takeLettersOut(name);
    const lettering = createLettering([{ text: chosen.name, tone: 'gold' }], { edge: placeCalled(chosen.flag).color });
    lettering.element.style.fontSize = `${Math.min(1, FULL_SIZE_LETTERS / chosen.name.length)}em`;
    name.innerHTML = flagPicture(chosen);
    name.append(lettering.element);
    name.ariaLabel = chosen.name;
    if (land && !isCalm()) lettering.land(26);
    const isCup = chosen.cup === true && progress.stamps.includes(chosen.id);
    kind.textContent = isCup ? 'World Champions!' : kindOf(chosen);
    kind.classList.toggle('won', isCup);
    if (land) replay(kind, 'changes');
    words.textContent = goldToTry(chosen, progress, moves.knows) ?? '';
  }

  function go(id: string) {
    const country = countryOf(id);
    if (!country || isLeaving) return;
    if (!open.includes(id) || id === opening) {
      // Nothing to play there yet, but it is worth a look.
      const stop = stops.get(id);
      if (stop) replay(stop, 'peeked');
      globe.peek(id);
      sound('combo', { step: 1 });
      return;
    }
    if (country === chosen) return;
    chosen = country;
    showStops();
    showName(true);
    sound('menu-move');
    sound('dodge');
    globe.choose(id);
    onFlewTo(id);
  }

  function step(way: 'left' | 'right') {
    const to = chosen && order[order.indexOf(chosen.id) + (way === 'left' ? -1 : 1)];
    if (to !== undefined) go(to);
  }
  function sideways(way: 'left' | 'right'): boolean {
    if (document.activeElement !== play) return false;
    step(way);
    return true;
  }

  let isLeaving = false;
  let closeMenu: (() => void) | undefined;
  const listen = () => openMenu(screen, { input, back: goHome, sideways });
  function leave(then: () => void) {
    if (isLeaving) return;
    isLeaving = true;
    closeMenu?.();
    closeMenu = undefined;
    then();
  }
  function start() {
    const country = chosen;
    if (!country) return;
    leave(() => {
      sound('crowd-cheer');
      play.classList.add('pressed');
      onPlay(country);
    });
  }
  function goHome() { leave(onHome); }

  showStops();
  showName(false);
  // First in the document is what the menu chooses first.
  screen.prepend(play);
  return {
    ready: globe.ready,
    /** Call it as it comes into sight. */
    begin() {
      showName(true);
      const last = crowned ? countryOf(fresh ?? '') : undefined;
      const golden = countryOf(gilded ?? '');
      if (last ?? golden) showPassport(play, { last, gilded: golden });
      else if (withPassport) showPassport(passport);
      else {
        closeMenu = listen();
        if (asksTeam) chooseTeam();
      }
      if (!chosen) return;
      const { id } = chosen;
      const isNew = opening === id;
      if (isNew) sound('dodge');
      globe.choose(id, { onArrive() {
        if (!isNew || isLeaving) return;
        opening = undefined;
        globe.refresh();
        showStops();
        sound('big-shot');
        sound('crowd-wow');
      } });
      onFlewTo(id);
    },
    dispose() {
      putPassportAway?.();
      closeTeams?.();
      closeMenu?.();
      globe.dispose();
      container.remove();
      takeLettersOut(screen);
      screen.remove();
    },
  };
}
export type TourMap = ReturnType<typeof createMap>;
