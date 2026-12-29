import { el } from '../../../tools/shared/dom.ts';
import type { Character } from '../../content/character.ts';
import { colorOfPerson } from '../../presentation/match/player.ts';
import type { Input, Seat } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import type { TwoPeople } from '../setup.ts';
import { facesOf } from './faces.ts';

/** For as long as the page is open, as the gamepads are not known by the same numbers the next day. */
let now: TwoPeople | undefined;
export const twoNow = (): TwoPeople | undefined => now;
export const setTwo = (to: TwoPeople | undefined): void => { now = to; };

const KEYS = '<svg viewBox="0 0 64 40" aria-hidden="true"><rect x="2" y="4" width="60" height="32" rx="6" /><path d="M10 13h4m6 0h4m6 0h4m6 0h4m6 0h4M10 21h4m6 0h4m6 0h4m6 0h4m6 0h4M18 29h28" /></svg>';
const PAD = '<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M18 5h28c9 0 14 11 15 22 0 9-8 11-13 3l-3-4H19l-3 4C11 38 3 36 3 27 4 16 9 5 18 5ZM19 11v9m-4.500-4.500h9M43 12h.1M48 17h.1M43 21h.1M38 17h.1" /></svg>';

const WAYS: readonly { way: TwoPeople; name: string; words: string }[] = [
  { way: 'against', name: 'Against each other', words: 'Who is the best?' },
  { way: 'together', name: 'Together', words: 'You two against the computer' },
];

interface TwoOptions {
  input: Input;
  /** The two who play like that, hers first. */
  whoFor(way: TwoPeople): readonly Character[];
  sound(id: string): void;
  onDone(way: TwoPeople): void;
  onBack(): void;
}

/** Asks how two people want to play, and then each of them to press something on what they want to play on. Returns what takes it away. */
export function openTwo(parent: HTMLElement, { input, whoFor, sound, onDone, onBack }: TwoOptions): () => void {
  const card = el('section', { className: 'two-card', ariaLabel: '2 players' });
  const back = el('button', { type: 'button', className: 'back' }, 'Back');
  parent.append(card);
  let closeMenu: (() => void) | undefined;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function close() {
    closeMenu?.();
    closeMenu = undefined;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    document.removeEventListener('keydown', onEscape);
    input.seats.stopAsking();
    input.setInMenu(false);
    card.remove();
  }
  function goBack() {
    close();
    onBack();
  }
  function onEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.repeat) {
      // Any key is an answer here, and none may press the button that has the focus.
      event.preventDefault();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    sound('menu-back');
    goBack();
  }

  function askHow() {
    const ways = WAYS.map(({ way, name, words }) => {
      const faces = facesOf(whoFor(way));
      const button = el('button', { type: 'button', className: 'way' },
        el('span', { className: 'faces' }, ...whoFor(way).map(({ id, name: who }, i) => {
          const face = faces.get(id);
          const frameOf = el('span', { className: 'face' }, face ? el('img', { src: face, alt: '' }) : who);
          frameOf.style.setProperty('--person', colorOfPerson(i));
          return frameOf;
        })),
        el('b', {}, name), el('small', {}, words));
      button.addEventListener('click', () => {
        closeMenu?.();
        closeMenu = undefined;
        askWhat(way);
      });
      return button;
    });
    back.dataset.back = '';
    card.replaceChildren(el('h2', {}, '2 players'), el('div', { className: 'ways' }, ...ways), back);
    closeMenu = openMenu(card, { input, back: goBack });
  }

  function askWhat(way: TwoPeople) {
    const both = whoFor(way);
    const faces = facesOf(both);
    const slots = both.map(({ id, name }, i) => {
      const face = faces.get(id);
      const says = el('p', {});
      const slot = el('div', { className: 'slot' }, el('span', { className: 'face' }, face ? el('img', { src: face, alt: '' }) : name), el('b', {}, name), says);
      slot.style.setProperty('--person', colorOfPerson(i));
      return { slot, says };
    });
    const line = el('p', { className: 'line', role: 'status' });
    const leave = el('button', { type: 'button', className: 'back' }, 'Back');
    leave.addEventListener('click', goBack);
    card.replaceChildren(el('h2', {}, 'Who plays on what?'), el('div', { className: 'slots' }, ...slots.map(({ slot }) => slot)), line, leave);
    // Out of the menu, so that the keys are heard and none of them moves the ring.
    input.setInMenu(true);
    (document.activeElement as HTMLElement | null)?.blur();
    document.addEventListener('keydown', onEscape);

    let known = -1;
    function show(seats: readonly Seat[]) {
      if (seats.length === known) return;
      if (known >= 0) sound('perfect');
      known = seats.length;
      slots.forEach(({ slot, says }, i) => {
        const seat = seats[i];
        slot.classList.toggle('joined', seat !== undefined);
        slot.classList.toggle('asked', i === seats.length);
        if (seat === undefined) says.textContent = i === seats.length ? 'Press any button!' : 'Then you!';
        else says.innerHTML = `${seat === 'keyboard' ? KEYS : PAD}<span>${seat === 'keyboard' ? 'Keyboard' : 'Controller'}</span>`;
      });
      const next = both[seats.length];
      line.textContent = next ? `${next.name}: press a button on the controller, or a key on the keyboard.` : "Let's go!";
    }
    input.seats.ask();
    show([]);
    frame = requestAnimationFrame(function look() {
      frame = requestAnimationFrame(look);
      const presses = input.menuPresses();
      const joined = input.seats.joined();
      if (joined) {
        // Somebody on her own has only the one controller to go back with.
        if (joined.length && known === joined.length && presses.includes('back')) return goBack();
        return show(joined);
      }
      cancelAnimationFrame(frame);
      show(input.seats.all);
      // Long enough to see that both are there.
      timer = setTimeout(() => {
        close();
        onDone(way);
      }, 800);
    });
  }

  askHow();
  return close;
}
