import { cfg } from '../../content/config.ts';
import { isCalm } from '../../presentation/library/lettering.ts';

/** How much bigger or smaller a page is when it is one step nearer or further away. */
const NEARER = 2.6;
const FURTHER = 0.3;
const HOW = {
  /** From far away to its place, and from its place past whoever is looking. The other two are the same backwards. */
  comes: [{ scale: FURTHER, opacity: 0 }, { opacity: 1, offset: 0.45 }, { scale: 1, opacity: 1 }],
  passes: [{ scale: 1, opacity: 1 }, { opacity: 0, offset: 0.7 }, { scale: NEARER, opacity: 0 }],
  shrinks: [{ scale: 1, opacity: 1 }, { opacity: 0, offset: 0.7 }, { scale: FURTHER, opacity: 0 }],
  returns: [{ scale: NEARER, opacity: 0 }, { opacity: 1, offset: 0.6 }, { scale: 1, opacity: 1 }],
  /** Only a bit nearer, because the wipe comes over it. */
  gone: [{ scale: 1 }, { scale: 1.6 }],
} satisfies Record<string, Keyframe[]>;

/** Grows or shrinks a page round one spot of it, which stays where it is. Nothing at all in a calm picture. */
function zoomAt(page: HTMLElement, x: number, y: number, how: keyof typeof HOW): Animation | undefined {
  if (isCalm()) return undefined;
  for (const animation of page.getAnimations()) animation.cancel();
  const { left, top } = page.getBoundingClientRect();
  page.style.transformOrigin = `${x - left}px ${y - top}px`;
  return page.animate(HOW[how], { duration: cfg('training.screen.enterMs'), easing: 'cubic-bezier(.25, .7, .3, 1)', fill: how === 'gone' ? 'forwards' : 'none' });
}

function middleOf(card: HTMLElement) {
  const { left, top, width, height } = card.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

export function zoom(page: HTMLElement, card: HTMLElement, how: keyof typeof HOW): void {
  const { x, y } = middleOf(card);
  zoomAt(page, x, y, how);
}

/**
 * Goes `in` through a card of a page, or `out` to where it is after `change`. What is new is there at once and can be pressed: only a picture of
 * what was there goes away over it.
 */
export function travel(page: HTMLElement, card: HTMLElement, way: 'in' | 'out', change: () => void): void {
  const screen = page.parentElement;
  if (isCalm() || !screen?.parentElement) return change();
  // Somebody who is quick comes here before the last one is over.
  for (const animation of page.getAnimations()) animation.cancel();
  screen.parentElement.querySelectorAll('.was-here').forEach((each) => each.remove());
  const old = screen.cloneNode();
  if (!(old instanceof HTMLElement)) return change();
  // The picture has nothing that is chosen, so this shows which card it was.
  card.classList.add('pressed');
  const picture = page.cloneNode(true);
  card.classList.remove('pressed');
  if (!(picture instanceof HTMLElement)) return change();
  // Beside the screen and not in it, or the menu would count its buttons.
  old.classList.add('was-here');
  old.inert = true;
  old.ariaHidden = 'true';
  old.append(picture);

  const before = way === 'in' ? middleOf(card) : undefined;
  change();
  const { x, y } = before ?? middleOf(card);
  screen.after(old);
  zoomAt(page, x, y, way === 'in' ? 'comes' : 'returns');
  const goes = zoomAt(picture, x, y, way === 'in' ? 'passes' : 'shrinks');
  if (goes) goes.onfinish = goes.oncancel = () => old.remove();
}
