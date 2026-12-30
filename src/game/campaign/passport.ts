import { el } from '../../../tools/shared/dom.ts';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import type { Country } from '../../content/country.ts';
import { team } from '../../content/lookup.ts';
import { createRandom } from '../../core/random.ts';
import { createPortraits } from '../../presentation/characters/portrait.ts';
import { badge } from '../../presentation/library/badge.ts';
import { isCalm } from '../../presentation/library/lettering.ts';
import { herTeam, whoSheIs } from '../arcade/choice.ts';
import { facesOf } from '../arcade/faces.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import { backButton } from '../menus/pieces/back.ts';
import { newMark, pictureButton, replay } from '../menus/pieces/button.ts';
import { openChoices } from '../menus/pieces/choices.ts';
import { homeSide } from './match_plan.ts';
import type { Earned } from './moves.ts';
import { isChampion, type Progress } from './progress.ts';
import { medalPicture, placePicture, stampPicture } from './stamp.ts';
import './campaign.css';

/** How many stamps a page can hold, in two sizes. It always has room for more. */
const SIZES = [6, 12] as const;
/** Nobody stamps quite straight. */
const LEANS = [-9, 6, -4, 10, -7, 5];

/** The page of the passport with the stamps. `without` leaves one out for now, and the medal with it, because it is about to land. */
export function createStampPage(countries: readonly Country[], { stamps, gold }: Pick<Progress, 'stamps' | 'gold'>, { without }: { without?: string } = {}) {
  const slots = new Map(countries.map((country, i) => {
    const slot = el('li', { className: 'slot' });
    slot.style.setProperty('--lean', `${LEANS[i % LEANS.length]}deg`);
    slot.innerHTML = `<i>${placePicture(country)}</i>`;
    const has = stamps.includes(country.id) && country.id !== without;
    if (has) {
      slot.append(sticker(country, gold.includes(country.id)));
      name(slot, country, gold.includes(country.id));
    } else slot.ariaLabel = 'Empty';
    return [country.id, slot] as const;
  }));
  const room = SIZES.find((size) => size > countries.length) ?? SIZES[1];
  const spare = Array.from({ length: Math.max(0, room - countries.length) }, () => el('li', { className: 'slot spare', ariaLabel: 'Empty' }));
  if (without === undefined && isChampion(countries, { stamps })) crown();

  /** The medal goes in the first place that no country needs. */
  function crown(): HTMLElement | undefined {
    const [slot] = spare;
    if (!slot) return undefined;
    const medal = el('b', { className: 'stamp medal', innerHTML: medalPicture() });
    slot.append(medal);
    slot.ariaLabel = 'World Champion';
    return medal;
  }
  const element = el('div', { className: 'page stamps' }, el('ol', { className: room > SIZES[0] ? 'many' : '' }, ...slots.values(), ...spare));

  function name(slot: HTMLElement, country: Country, isGold: boolean) {
    slot.ariaLabel = `${country.name}: ${isGold ? 'gold stamp' : 'stamped'}`;
  }
  function sticker(country: Country, isGold: boolean) {
    const made = el('b', { className: `stamp${isGold ? ' gold' : ''}` });
    made.innerHTML = stampPicture(country, { gold: isGold });
    return made;
  }
  return {
    element,
    /** The stamp comes down on the page, and the page feels it. */
    land(country: Country) {
      const slot = slots.get(country.id);
      if (!slot || slot.querySelector('.stamp')) return;
      const isGold = gold.includes(country.id);
      const made = sticker(country, isGold);
      made.classList.add('lands');
      slot.append(made);
      name(slot, country, isGold);
      replay(element, 'thumped');
    },
    /** The stamp that is there turns to gold. */
    gild(country: Country) {
      const slot = slots.get(country.id);
      if (!slot) return;
      const made = sticker(country, true);
      made.classList.add('gilds');
      slot.querySelector('.stamp')?.remove();
      slot.append(made);
      name(slot, country, true);
    },
    /** The medal comes down after the last stamp: large in the middle first, and then in its place. */
    crown: () => crown()?.classList.add('lands'),
  };
}

let drawn: { of: string; face: string } | undefined;
/** Head and shoulders of somebody. Drawn once for as long as they look like this, because it takes a moment. */
function faceOf(who: Character): string | undefined {
  try {
    const of = JSON.stringify(who);
    if (drawn?.of !== of) {
      const portraits = createPortraits(320);
      drawn = { of, face: portraits.draw(who) };
      portraits.dispose();
    }
    return drawn.face;
  } catch (error) {
    // Her team's badge does as well.
    console.warn('The picture for the passport would not come:', error);
    return undefined;
  }
}

/** Gold and paper that falls behind the passport, for the one time that the medal lands in it. */
function goldRain(): HTMLElement {
  const colors = cfg('effects.partyColors');
  const luck = createRandom(3);
  return el('div', { className: 'gold-rain', ariaHidden: 'true' }, ...Array.from({ length: 70 }, (_, i) => {
    const piece = el('i', {});
    piece.style.cssText = `left:${(luck() * 100).toFixed(1)}%;background:${i % 2 ? '#ffd23f' : colors[i % colors.length] ?? '#fff'};animation-delay:${(luck() * 1.6).toFixed(2)}s;animation-duration:${(2.6 + luck() * 2.4).toFixed(2)}s;scale:${(0.7 + luck() * 0.8).toFixed(2)}`;
    return piece;
  }));
}

/**
 * The whole passport, open on top of the map until it is put away. With `last`, the last stamp of the tour and the medal land in it first, and with
 * `gilded` that stamp turns to gold. `earned` is what the captains teach her, new or once more.
 */
export function openPassport(root: HTMLElement, { input, countries, progress, last, gilded, earned, sound, onLearn, onClose }: {
  input: Input; countries: readonly Country[]; progress: Progress; last?: Country; gilded?: Country; earned: readonly Earned[]; sound(id: string): void;
  onLearn(earned: Earned): void; onClose(): void;
}) {
  const { label, badge: animal, player } = team(herTeam());
  const her = whoSheIs();
  const crest = el('div', { className: 'crest' });
  crest.style.setProperty('--team', player.shirt);
  crest.innerHTML = `<svg viewBox="-56 -60 112 120" aria-hidden="true"><g class="badge">${badge(animal)}</g></svg>`;
  const face = her && faceOf(her);
  if (face) {
    crest.classList.add('with-face');
    crest.prepend(el('img', { src: face, alt: her.name }));
  }
  const count = countries.filter(({ id }) => progress.stamps.includes(id)).length;
  const back = backButton(input);
  const page = createStampPage(countries, gilded ? { ...progress, gold: progress.gold.filter((id) => id !== gilded.id) } : progress, { without: last?.id });
  const isWaiting = earned.some(({ isNew }) => isNew);
  const moves = earned.length ? [pictureButton('My moves', 'star', 'purple my-moves', () => chooseMove())] : [];
  if (isWaiting) moves[0]?.append(newMark());
  const card = el('section', { className: 'title passport-screen', ariaLabel: 'Passport' },
    el('div', { className: 'passport' },
      el('div', { className: 'page who' },
        el('h1', {}, 'Passport'), crest,
        el('dl', {}, el('dt', {}, 'Team'), el('dd', {}, label), el('dt', {}, 'Star'), el('dd', {}, her ? `${her.name} ${her.number}` : label), el('dt', {}, 'Stamps'), el('dd', {}, `${count} of ${countries.length}`))),
      page.element),
    ...moves, back);
  root.append(card);
  let isOpen = true;
  let closeMenu = () => {};
  const listen = () => {
    [back, ...moves].forEach((each) => { each.disabled = false; });
    closeMenu = openMenu(card, { input, back: () => close() });
    // There is nothing here that has to be done, and a press after the cup must not begin a lesson.
    back.focus();
  };
  const waiting: ReturnType<typeof setTimeout>[] = [];
  let closeMoves: (() => void) | undefined;
  /** Everything the captains have taught her, or want to. */
  function chooseMove() {
    closeMenu();
    card.classList.add('asking');
    const teachers = earned.map(({ country }) => homeSide(country).captain);
    const faces = facesOf(teachers);
    closeMoves = openChoices(card, {
      input, question: 'Learn a move', picked: '', onLook() {},
      options: earned.map(({ lesson, isNew }, i) => ({ id: lesson.id, name: lesson.name, picture: `<img src="${faces.get(teachers[i]?.id ?? '') ?? ''}" alt="">`, words: isNew ? 'New!' : 'Once more' })),
      onPick(id) {
        closeMoves = undefined;
        const chosen = earned.find(({ lesson }) => lesson.id === id);
        gone();
        if (chosen) onLearn(chosen);
      },
      onBack() {
        closeMoves = undefined;
        card.classList.remove('asking');
        listen();
        moves[0]?.focus();
      },
    });
    // The one she does not know yet first.
    card.querySelectorAll<HTMLElement>('.pick-one .choice')[Math.max(0, earned.findIndex(({ isNew }) => isNew))]?.focus();
  }
  if (last ?? gilded) {
    const { stampAfterSeconds, medalAfterSeconds, goldAfterSeconds, listenAfterSeconds } = cfg('tour.crowned');
    const later = (seconds: number, run: () => void) => void waiting.push(setTimeout(run, seconds * 1000));
    // She has pressed Next only just now, and must not press this away before she has seen it.
    [back, ...moves].forEach((each) => { each.disabled = true; });
    if (gilded) later(last ? goldAfterSeconds : stampAfterSeconds, () => {
      page.gild(gilded);
      sound('perfect');
      sound('crowd-wow');
    });
    if (last) card.classList.add('crowning');
    if (last) later(stampAfterSeconds, () => {
      page.land(last);
      sound('dunk');
    });
    if (last) later(medalAfterSeconds, () => {
      page.crown();
      if (!isCalm()) card.prepend(el('div', { className: 'rays', ariaHidden: 'true' }), goldRain());
      sound('win');
      sound('crowd-wow');
    });
    later(last && gilded ? goldAfterSeconds + 0.6 : listenAfterSeconds, listen);
  } else listen();
  function close() {
    if (!isOpen) return;
    isOpen = false;
    gone();
    onClose();
  }
  /** Takes it away without going back to the map. */
  function gone() {
    waiting.forEach(clearTimeout);
    closeMoves?.();
    closeMenu();
    card.remove();
  }
  return gone;
}
