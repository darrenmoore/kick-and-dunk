import { cfg } from '../../content/config.ts';
import type { HalfAction, Input, MenuAction } from '../input/input.ts';
import { gameAudio } from '../sound.ts';
import './pieces/pieces.css';

export type Way = Exclude<MenuAction, 'pick' | 'back' | 'before' | 'after'>;
const ARROWS: Readonly<Record<string, Way>> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
};

interface MenuOptions {
  input: Input;
  /** For Escape, the gamepad's back button and anything marked `data-back`. Left out, they do nothing. */
  back?: () => void;
  /** Called every frame. While it answers true the menu ignores the gamepad, because something else wants it. */
  isBusy?: () => boolean;
  /** Asked first about left and right. Answers whether it did something with it, such as going to another place on the map. */
  sideways?: (way: 'left' | 'right') => boolean;
  /** Asked first about every way, by a page that knows better than "the nearest one" where each leads. Answers whether it did something with it. */
  steer?: (way: Way) => boolean;
  /** Whether the ring may go from one thing to another. Left out, it may go to whatever is nearest. */
  mayGo?: (from: HTMLElement, to: HTMLElement) => boolean;
  /** Keys are tried out on this page, so of two people at one keyboard their own keys move the ring here, but press nothing. */
  triesKeys?: boolean;
  /** It came up in the middle of play. Whoever did not stop it may still be tapping to shoot, and that is not a choice. */
  midPlay?: boolean;
  /** For L1 and R1, on a page with tabs. */
  turnPage?: (by: -1 | 1) => void;
}

/**
 * On whatever is chosen, for the CSS. `:focus` says the same, but only while the browser window itself has the focus. A gamepad works without
 * that, for instance when the game has only just been opened or is streamed to the TV, and then she would see no ring at all.
 */
const CHOSEN = 'data-chosen';

const buttonUnder = ({ target }: Event) => (target instanceof Element ? target.closest('button, a') : null);
/** Shared by all menus, because the first click may have opened another one. */
let clicked: Element | null = null;
/**
 * The second half of a double click, on something that has only just come under the mouse. She did not mean to press that. Back is in the same
 * place on every page, and may even be the same button, so there a second one never counts.
 */
function isLeftOver(event: MouseEvent): boolean {
  const button = buttonUnder(event);
  return event.detail > 1 && (button !== clicked || button?.matches('[data-back]') === true);
}

/** The nearest thing to choose that way, liking what is straight ahead better than what is off to one side. */
function nextTo(from: Element, choices: readonly HTMLElement[], way: Way): HTMLElement | undefined {
  const here = from.getBoundingClientRect();
  const middle = { x: here.x + here.width / 2, y: here.y + here.height / 2 };
  let best: { choice: HTMLElement; distance: number } | undefined;
  for (const choice of choices) {
    const box = choice.getBoundingClientRect();
    const across = box.x + box.width / 2 - middle.x;
    const down = box.y + box.height / 2 - middle.y;
    const ahead = { up: -down, down, left: -across, right: across }[way];
    const aside = Math.abs(way === 'up' || way === 'down' ? across : down);
    const distance = ahead + aside * 2;
    // A pixel less does not count: from Arcade, Practice and Profiles are equally far, and it has to be the same one every time.
    if (choice !== from && ahead > 1 && aside < ahead * 4 && (!best || distance < best.distance - 1)) best = { choice, distance };
  }
  return best?.choice;
}

/**
 * Makes the buttons, links and sliders in `root` work by mouse, keyboard and gamepad, with sounds. Only one menu can be
 * open at a time: close this one before opening another. Returns the function that closes it.
 */
export function openMenu(root: HTMLElement, { input, back, isBusy, sideways, steer, mayGo, triesKeys, midPlay = false, turnPage }: MenuOptions): () => void {
  const choices = () => [...root.querySelectorAll<HTMLElement>('button:enabled, a, input')];
  let isClosed = false;
  const openedAt = performance.now();
  let tappedAt = openedAt;
  let mayBeTapping = midPlay;

  /** Asked at each press that would pick: whether it only goes on from the play before. */
  function isTapping(): boolean {
    if (!mayBeTapping) return false;
    const now = performance.now();
    const { quietSeconds, mostSeconds } = cfg('controls.stillTapping');
    if (now - tappedAt > quietSeconds * 1000 || now - openedAt > mostSeconds * 1000) mayBeTapping = false;
    tappedAt = now;
    return mayBeTapping;
  }
  const focused = () => choices().find((choice) => choice === document.activeElement);

  function move(way: Way) {
    if (steer?.(way)) return;
    if ((way === 'left' || way === 'right') && sideways?.(way)) return;
    const from = focused();
    if (from instanceof HTMLInputElement && from.type !== 'text' && (way === 'left' || way === 'right')) {
      if (way === 'left') from.stepDown();
      else from.stepUp();
      // Only a change made by the browser itself says so.
      from.dispatchEvent(new Event('input'));
      return;
    }
    const to = from ? nextTo(from, choices().filter((choice) => mayGo?.(from, choice) ?? true), way) : choices()[0];
    if (!to) return;
    to.focus();
    gameAudio().play('menu-move');
  }

  function goBack() {
    if (!back) return;
    gameAudio().play('menu-back');
    back();
  }

  function onClick(event: MouseEvent) {
    if (isLeftOver(event)) return event.stopImmediatePropagation();
    const choice = clicked = buttonUnder(event);
    if (choice?.matches('[data-back]')) goBack();
    else if (choice) gameAudio().play('menu-pick');
  }

  /** A click beside a name she is typing does end the typing. */
  const isTyping = () => document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'text';

  /** A click beside the buttons would take the focus from the one she had, and then nothing is chosen. */
  function onMouseDown(event: MouseEvent) {
    const isOnSomething = event.target instanceof Element && event.target.closest('button, a, input, select, textarea, label, summary');
    if ((!isOnSomething && !isTyping()) || isLeftOver(event)) event.preventDefault();
  }

  /** The same for a greyed-out button. The browser sends no mousedown for that, so it can only be put right afterwards. */
  function onPointerDown(event: PointerEvent) {
    const had = focused();
    if (!had || isTyping() || !(event.target instanceof Element) || !event.target.closest('button:disabled')) return;
    setTimeout(() => {
      if (!isClosed) had.focus();
    });
  }

  let marked: HTMLElement | undefined;
  function mark(choice: HTMLElement | undefined) {
    if (choice === marked) return;
    marked?.removeAttribute(CHOSEN);
    choice?.setAttribute(CHOSEN, '');
    marked = choice;
  }

  /** The last key that went down in this menu, and the one that pressed something. */
  let begun: string | undefined;
  let pickedWith: string | undefined;

  /** Before anything else hears it: a letter that chose a name to type, and is still held, would go on to write in it. */
  function onAnyKey(event: KeyboardEvent) {
    if (!event.repeat) {
      begun = event.code;
      pickedWith = undefined;
    } else if (event.code === pickedWith) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  /** The own keys of two people at one keyboard. */
  function onHalfKey(event: KeyboardEvent, what: HalfAction) {
    if (event.ctrlKey || event.altKey || event.metaKey || (event.target instanceof Element && event.target.matches(':read-write, select'))) return;
    if ((what === 'pick' && triesKeys) || isBusy?.()) return;
    event.preventDefault();
    // Otherwise the press that carries on or starts a match is also a shot in it.
    event.stopPropagation();
    if (what !== 'pick') return move(what);
    if (event.repeat || isTapping()) return;
    pickedWith = event.code;
    focused()?.click();
  }

  function onKey(event: KeyboardEvent) {
    // Space is also Run: still held from the match when this opens, it would press the first button as she lets go. And Enter held down
    // would press whatever comes after what she chose.
    if (event.repeat && (event.key === ' ' || event.key === 'Enter')) event.preventDefault();
    const way = ARROWS[event.key];
    const isFixed = way || event.key === 'Escape' || event.key === 'Enter' || event.key === ' ';
    const what = input.halfKey(event.code);
    // Still held from the match, or from the menu before this one.
    if (what && event.repeat && event.code !== begun) return event.preventDefault();
    // The usual keys do the same for everybody, whatever somebody has made of them, so that nobody can be locked out.
    if (what && !isFixed) return onHalfKey(event, what);
    if (!way && event.key !== 'Escape') return;
    event.preventDefault();
    // Otherwise the Escape that closes this menu goes on to pause the game.
    event.stopPropagation();
    if (way) move(way);
    else if (!event.repeat) goBack();
  }

  let frame = requestAnimationFrame(function look() {
    frame = requestAnimationFrame(look);
    // Looked at every frame, because no event tells about it while the window does not have the focus.
    mark(focused());
    const presses = input.menuPresses();
    if (isBusy?.()) return;
    for (const press of presses) {
      // Two buttons at once: the first may have closed this menu, and the second would close it again.
      if (isClosed) return;
      if (press === 'pick') {
        if (!isTapping()) focused()?.click();
      } else if (press === 'back') goBack();
      else if (press === 'before' || press === 'after') turnPage?.(press === 'before' ? -1 : 1);
      else move(press);
    }
  });

  // Before the button's own listener, which may close this menu.
  root.addEventListener('click', onClick, { capture: true });
  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('pointerdown', onPointerDown);
  document.addEventListener('keydown', onAnyKey, { capture: true });
  document.addEventListener('keydown', onKey);
  input.setInMenu(true);
  choices()[0]?.focus();
  mark(focused());

  return () => {
    isClosed = true;
    cancelAnimationFrame(frame);
    mark(undefined);
    root.removeEventListener('click', onClick, { capture: true });
    document.removeEventListener('mousedown', onMouseDown);
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('keydown', onAnyKey, { capture: true });
    document.removeEventListener('keydown', onKey);
    input.setInMenu(false);
  };
}
