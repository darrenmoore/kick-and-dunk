import type { PadMake } from './gamepads.ts';

// The last character of each asks for plain print, not an emoji.
const UP = '⬆\uFE0E', DOWN = '⬇\uFE0E', LEFT = '⬅\uFE0E', RIGHT = '➡\uFE0E';

const KEYS: Readonly<Record<string, string>> = {
  ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT,
  Space: 'Space', Enter: 'Enter', Escape: 'Esc', Backspace: 'Backspace',
  ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift',
  Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', IntlBackslash: '\\ (left)', Minus: '-', Equal: '=', Backquote: '`',
  NumpadEnter: 'Pad Enter', NumpadAdd: 'Pad +', NumpadSubtract: 'Pad -', NumpadMultiply: 'Pad *',
  NumpadDivide: 'Pad /', NumpadDecimal: 'Pad .',
};

/**
 * What is printed on a key. Undefined for keys that cannot be used in the game: Ctrl, Alt and Windows make
 * shortcuts (Ctrl + W closes the page), and Tab, Caps Lock and F5 have a job of their own.
 */
export function keyName(code: string): string | undefined {
  if (Object.hasOwn(KEYS, code)) return KEYS[code];
  const [, kind, name] = /^(Key|Digit|Numpad)([A-Z]|\d)$/.exec(code) ?? [];
  return kind === 'Numpad' ? `Pad ${name}` : name;
}

/** The half of the keyboard that a key is on, with the space bar at the left, because that is where it is used to run with. */
export const sideOf = (code: string): 'left' | 'right' =>
  /^(Escape|Backquote|Digit[1-5]|Key[QWERTASDFGHZXCVB]|Space|ShiftLeft|CapsLock|Tab|IntlBackslash|F[1-6])$/.test(code) ? 'left' : 'right';

/** The browser's standard layout, as PlayStation / Xbox. The button that opens the console's own menu is left out. */
const BUTTONS: readonly string[] = [
  'Cross / A', 'Circle / B', 'Square / X', 'Triangle / Y',
  'L1 / LB', 'R1 / RB', 'L2 / LT', 'R2 / RT',
  'Share / View', 'Options / Menu', 'Left stick click', 'Right stick click',
  `D-pad ${UP}`, `D-pad ${DOWN}`, `D-pad ${LEFT}`, `D-pad ${RIGHT}`,
];

/** Both names while it is not known whose gamepad it is. */
export function buttonName(button: number, make: PadMake = 'other'): string | undefined {
  const [playstation, xbox = playstation] = BUTTONS[button]?.split(' / ') ?? [];
  return { playstation, xbox, other: BUTTONS[button] }[make];
}
