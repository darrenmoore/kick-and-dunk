import { el } from '../../../tools/shared/dom.ts';
import type { ControlAction } from '../../core/input.ts';
import type { PadMake } from './gamepads.ts';
import type { Hands } from './input.ts';
import './key_caps.css';

const WAYS: readonly ControlAction[] = ['left', 'up', 'down', 'right'];

/** What is drawn on the four round buttons, lowest first and then as the browser numbers them. In a box of 24 by 24. */
const ROUND: Readonly<Record<Exclude<PadMake, 'other'>, readonly { color: string; sign: string }[]>> = {
  playstation: [
    { color: '#8fb8ff', sign: '<path d="m7 7 10 10M17 7 7 17" />' },
    { color: '#ff8a8a', sign: '<circle cx="12" cy="12" r="5.4" />' },
    { color: '#ff9fdc', sign: '<path d="M7 7h10v10H7Z" />' },
    { color: '#6ff0c8', sign: '<path d="M12 6 18 16.500H6Z" />' },
  ],
  xbox: ['A', 'B', 'X', 'Y'].map((letter, i) => ({
    color: ['#8fe36a', '#ff8a8a', '#8fb8ff', '#ffe06a'][i] ?? '#fff',
    sign: `<text x="12" y="17" text-anchor="middle">${letter}</text>`,
  })),
};

/** Signs that are only a speck on a key, and cannot be read from the sofa unless they are drawn much bigger than a letter. */
const SPECKS: ReadonlySet<string> = new Set([',', '.']);

function cap(name: string | undefined, round?: { color: string; sign: string }): HTMLElement {
  if (!round) return el('kbd', {}, name !== undefined && SPECKS.has(name) ? el('i', { className: 'speck' }, name) : name ?? '?');
  const made = el('kbd', { className: 'round', title: name ?? '' });
  made.style.setProperty('--sign', round.color);
  made.innerHTML = `<svg viewBox="0 0 24 24" role="img" aria-label="${name}">${round.sign}</svg>`;
  return made;
}

/** A picture of one gamepad button, as it looks on the make she is holding. */
export function padCap(input: Hands, button: number): HTMLElement {
  const make = input.padMake();
  return cap(input.gamepad.nameOf(button), make === 'other' ? undefined : ROUND[make][button]);
}

export const keyCap = (input: Hands, key: string): HTMLElement => cap(input.keyboard.nameOf(key));

/** A picture of the key or gamepad button to press for something, on whichever of the two was used last. */
export function capFor(input: Hands, action: ControlAction): HTMLElement {
  if (input.lastUsed() === 'gamepad') {
    const button = input.gamepad.bindings()[action][0];
    return button === undefined ? cap(undefined) : padCap(input, button);
  }
  const key = input.keyboard.bindings()[action][0];
  return key === undefined ? cap(undefined) : keyCap(input, key);
}

/** The keys to run with. */
export const runCaps = (input: Hands): HTMLElement[] =>
  input.lastUsed() === 'gamepad' ? [cap('Stick')] : WAYS.map((way) => capFor(input, way));

/**
 * Button pictures for a page that stays a while: they change when she goes from the keys to a gamepad, or takes one of another make.
 * Call `refresh` for every picture; it does nothing while she uses the same.
 */
export function createLiveCaps(input: Hands) {
  const all: { action: ControlAction; element: HTMLElement }[] = [];
  const used = () => `${input.lastUsed()} ${input.padMake()}`;
  let drawn = used();
  return {
    cap(action: ControlAction): HTMLElement {
      const element = el('span', { className: 'live-cap' }, capFor(input, action));
      all.push({ action, element });
      return element;
    },
    refresh(): void {
      if (drawn === used()) return;
      drawn = used();
      for (const { action, element } of all) element.replaceChildren(capFor(input, action));
    },
  };
}
