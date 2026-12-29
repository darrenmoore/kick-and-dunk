import { el } from '../../../tools/shared/dom.ts';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import type { Country } from '../../content/country.ts';
import { team, teamIds } from '../../content/lookup.ts';
import { createRandom } from '../../core/random.ts';
import { createPortraits } from '../../presentation/characters/portrait.ts';
import { badge } from '../../presentation/library/badge.ts';
import { isCalm } from '../../presentation/library/lettering.ts';
import { whoSheIs } from '../arcade/choice.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import { pictureButton, replay } from './buttons.ts';
import { moveCalled } from './later.ts';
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
    if (has) slot.append(sticker(country));
    if (gold.includes(country.id)) slot.classList.add('gold');
    slot.ariaLabel = has ? `${country.name}: stamped` : 'Empty';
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

  function sticker(country: Country) {
    const made = el('b', { className: 'stamp' });
    made.innerHTML = stampPicture(country);
    return made;
  }
  return {
    element,
    /** The stamp comes down on the page, and the page feels it. */
    land(country: Country) {
      const slot = slots.get(country.id);
      if (!slot || slot.querySelector('.stamp')) return;
      const made = sticker(country);
      made.classList.add('lands');
      slot.append(made);
      slot.ariaLabel = `${country.name}: stamped`;
      replay(element, 'thumped');
    },
    /** The medal comes down after the last stamp: large in the middle first, and then in its place. */
    crown: () => crown()?.classList.add('lands'),
  };
}

let faces: Record<string, string> = {};
/** Head and shoulders of somebody. Drawn once, because it takes a moment. */
function faceOf(who: Character): string | undefined {
  try {
    if (!faces[who.id]) {
      const portraits = createPortraits(320);
      faces = { ...faces, [who.id]: portraits.draw(who) };
      portraits.dispose();
    }
    return faces[who.id];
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
 * The whole passport, open on top of the map until it is put away. With `last`, the last stamp of the tour and the medal land in it first.
 */
export function openPassport(root: HTMLElement, { input, countries, progress, last, sound, onClose }: {
  input: Input; countries: readonly Country[]; progress: Progress; last?: Country; sound(id: string): void; onClose(): void;
}) {
  const [mine = ''] = teamIds();
  const { label, badge: animal, player } = team(mine);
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
  const moves = progress.moves.flatMap((id) => moveCalled(id)?.name ?? []);
  const done = pictureButton('Map', 'plane', 'start', () => close());
  done.dataset.back = '';
  const page = createStampPage(countries, progress, { without: last?.id });
  const card = el('section', { className: 'title passport-screen', ariaLabel: 'Passport' },
    el('div', { className: 'passport' },
      el('div', { className: 'page who' },
        el('h1', {}, 'Passport'), crest,
        el('dl', {}, el('dt', {}, 'Team'), el('dd', {}, label), el('dt', {}, 'Star'), el('dd', {}, her ? `${her.name} ${her.number}` : label), el('dt', {}, 'Stamps'), el('dd', {}, `${count} of ${countries.length}`)),
        ...(moves.length ? [el('p', { className: 'moves' }, ...moves.map((name) => el('span', {}, name)))] : [])),
      page.element),
    done);
  root.append(card);
  let isOpen = true;
  let closeMenu = () => {};
  const listen = () => {
    done.disabled = false;
    closeMenu = openMenu(card, { input, back: () => close() });
  };
  const waiting: ReturnType<typeof setTimeout>[] = [];
  if (last) {
    const { stampAfterSeconds, medalAfterSeconds, listenAfterSeconds } = cfg('tour.crowned');
    const later = (seconds: number, run: () => void) => void waiting.push(setTimeout(run, seconds * 1000));
    // She has pressed Next only just now, and must not press this away before she has seen it.
    done.disabled = true;
    card.classList.add('crowning');
    later(stampAfterSeconds, () => {
      page.land(last);
      sound('dunk');
    });
    later(medalAfterSeconds, () => {
      page.crown();
      if (!isCalm()) card.prepend(el('div', { className: 'rays', ariaHidden: 'true' }), goldRain());
      sound('win');
      sound('crowd-wow');
    });
    later(listenAfterSeconds, listen);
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
    closeMenu();
    card.remove();
  }
  return gone;
}
