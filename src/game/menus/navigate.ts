import type { Input, MenuAction } from '../input/input.ts';
import { gameAudio } from '../sound.ts';

export type Way = Exclude<MenuAction, 'pick' | 'back'>;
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
    if (choice !== from && ahead > 1 && aside < ahead * 4 && (!best || distance < best.distance)) best = { choice, distance };
  }
  return best?.choice;
}

/**
 * Makes the buttons, links and sliders in `root` work by mouse, keyboard and gamepad, with sounds. Only one menu can be
 * open at a time: close this one before opening another. Returns the function that closes it.
 */
export function openMenu(root: HTMLElement, { input, back, isBusy, sideways, steer }: MenuOptions): () => void {
  const choices = () => [...root.querySelectorAll<HTMLElement>('button:enabled, a, input')];
  const focused = () => choices().find((choice) => choice === document.activeElement);

  function move(way: Way) {
    if (steer?.(way)) return;
    if ((way === 'left' || way === 'right') && sideways?.(way)) return;
    const from = focused();
    if (from instanceof HTMLInputElement && (way === 'left' || way === 'right')) {
      if (way === 'left') from.stepDown();
      else from.stepUp();
      // Only a change made by the browser itself says so.
      from.dispatchEvent(new Event('input'));
      return;
    }
    const to = from ? nextTo(from, choices(), way) : choices()[0];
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
    const choice = event.target instanceof Element ? event.target.closest('button, a') : null;
    if (choice?.matches('[data-back]')) goBack();
    else if (choice) gameAudio().play('menu-pick');
  }

  function onKey(event: KeyboardEvent) {
    // Space is also Run: still held from the match when this opens, it would press the first button as she lets go.
    if (event.repeat && event.key === ' ') event.preventDefault();
    const way = ARROWS[event.key];
    if (!way && event.key !== 'Escape') return;
    event.preventDefault();
    // Otherwise the Escape that closes this menu goes on to pause the game.
    event.stopPropagation();
    if (way) move(way);
    else if (!event.repeat) goBack();
  }

  let frame = requestAnimationFrame(function look() {
    frame = requestAnimationFrame(look);
    const presses = input.menuPresses();
    if (isBusy?.()) return;
    for (const press of presses) {
      if (press === 'pick') focused()?.click();
      else if (press === 'back') goBack();
      else move(press);
    }
  });

  // Before the button's own listener, which may close this menu.
  root.addEventListener('click', onClick, { capture: true });
  document.addEventListener('keydown', onKey);
  input.setInMenu(true);
  choices()[0]?.focus();

  return () => {
    cancelAnimationFrame(frame);
    root.removeEventListener('click', onClick, { capture: true });
    document.removeEventListener('keydown', onKey);
    input.setInMenu(false);
  };
}
