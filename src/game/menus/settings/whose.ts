import { el } from '../../../../tools/shared/dom.ts';
import { cfg } from '../../../content/config.ts';
import { type ControlAction, namesIn } from '../../../core/input.ts';
import { colorOfPerson } from '../../../presentation/match/player.ts';
import { twoNow } from '../../arcade/two.ts';
import { devicePicture, deviceShort } from '../../input/device_pictures.ts';
import { readGamepads } from '../../input/gamepads.ts';
import { keyCap } from '../../input/key_caps.ts';
import type { Device, Hands, Input } from '../../input/input.ts';
import { profiles } from '../../profiles/profiles.ts';
import { gameAudio } from '../../sound.ts';

export const label = (action: ControlAction): string => cfg(`controls.actions.${action}`);

/** A line of text with pictures of keys and buttons in it. */
export type Words = readonly (string | Node)[];

/** Pictures of keys or buttons, one after the other in a line of text. */
export const inARow = (caps: readonly HTMLElement[]): Words => caps.flatMap((cap, i) => (i ? [' ', cap] : [cap]));

/** Whose controls are shown, and those for the keyboard or for a gamepad. Two people have a tab each, with only what they play on. */
export function createWhose(input: Input) {
  const people = twoNow() ? profiles.last().slice(0, input.seats.all.length) : [];
  const isShared = people.length > 1;
  let person = 0;
  let hands: Hands = isShared ? input.handsOf(0) : input;
  let device: Device = isShared || readGamepads().connected ? hands.lastUsed() : 'keyboard';

  /** Does something, and answers in a few words what changed for the other one, if they are at the same keyboard: only then can the two want the same key. */
  function forTheOther(change: () => void): Words | undefined {
    const isAtOneKeyboard = isShared && input.seats.all.every((seat) => seat === 'left' || seat === 'right');
    const keyboard = isAtOneKeyboard ? input.handsOf(1 - person).keyboard : undefined;
    const before = keyboard?.bindings();
    change();
    const after = keyboard?.bindings();
    if (!keyboard || !before || !after) return undefined;
    const [action] = namesIn(after).filter((each) => after[each].join() !== before[each].join());
    return action && [`${people[1 - person]?.name ?? ''}'s ${label(action)} is now `, ...inARow(after[action].map((key) => keyCap(input.handsOf(1 - person), key))), '.'];
  }

  return {
    isShared,
    /** Whose they are. Undefined for somebody on her own. */
    name: () => people[person]?.name,
    hands: () => hands,
    device: () => device,
    setDevice(to: Device): void { device = to; },
    /** The gamepad to listen to. On her own it is any of them. */
    pad() {
      const seat = isShared ? input.seats.all[person] : undefined;
      return readGamepads(typeof seat === 'number' ? seat : undefined);
    },
    /** The other person pressed the way back on their own gamepad. Ask every frame, or it answers about an old press. */
    otherGoesBack(): boolean {
      return isShared && [...input.pressesBySeat()].some(([seat, presses]) => seat !== input.seats.all[person] && presses.includes('back'));
    },
    forTheOther,
    /** Answers what to say about it. */
    putBack(): Words {
      const store = hands[device];
      const theirs = forTheOther(store.putBack);
      return [`Back to ${store.presets()[store.preset()]?.label}. `, ...(theirs ?? [])];
    },
    /** A tab for each of two people, in the colour of their ring. `draw` after every change, `turn` for L1 and R1. */
    tabs(onTurn: () => void) {
      const element = el('nav', { className: 'whose', hidden: !isShared, ariaLabel: 'Whose controls' });
      const turnTo = (to: number) => {
        person = to;
        hands = input.handsOf(to);
        device = hands.lastUsed();
        onTurn();
      };
      const draw = () => {
        if (!isShared) return;
        element.replaceChildren(...people.map(({ name }, i) => {
          const seat = input.seats.all[i] ?? 'keyboard';
          const button = el('button', { type: 'button', id: `whose-${i}`, innerHTML: devicePicture(seat) });
          button.append(el('b', {}, name), el('small', {}, deviceShort(seat)));
          button.style.setProperty('--person', colorOfPerson(i));
          if (i === person) button.setAttribute('aria-current', 'true');
          button.addEventListener('click', () => turnTo(i));
          return button;
        }));
      };
      return { element, draw, turn() {
        if (!isShared) return;
        turnTo(1 - person);
        gameAudio().play('menu-move');
      } };
    },
  };
}
export type Whose = ReturnType<typeof createWhose>;

/**
 * Draws buttons anew. The one with the ring is another element afterwards, so it is found by its id. If it is not there any more, the ring goes
 * to `orElse`, because without a ring nobody with a gamepad knows where they are.
 */
export function keepingTheRing(draw: () => void, orElse: () => HTMLElement | null): void {
  const had = document.activeElement;
  draw();
  const now = had?.id ? document.getElementById(had.id) : had;
  const isThere = now instanceof HTMLElement && now !== document.body && now.checkVisibility();
  (isThere ? now : orElse())?.focus();
}
