import type { Stick } from '../../core/input.ts';

export type PadMake = 'playstation' | 'xbox' | 'other';

export interface PadState {
  connected: boolean;
  down: ReadonlySet<number>;
  stick: Stick;
  /** The right stick, for looking round. */
  look: Stick;
  /** Of the one being used. Undefined while nobody touches any. */
  make: PadMake | undefined;
}

/** 054c and 045e are the numbers of Sony and Microsoft. Firefox writes them without the words round them. */
export function makeOf(id: string): PadMake {
  if (/054c|playstation|dualshock|dualsense/i.test(id)) return 'playstation';
  return /045e|xbox|xinput/i.test(id) ? 'xbox' : 'other';
}

const usable = () => navigator.getGamepads().filter((pad) => pad !== null && pad.connected && pad.mapping === 'standard');

/** The gamepads there are, by the number that the browser gives them. It only knows of one once a button on it has been pressed. */
export const gamepadNumbers = (): number[] => usable().flatMap((pad) => pad?.index ?? []);

/** What a gamepad calls itself: its make and kind. Two of the same kind say the same, so this does not tell which of them it is. */
export const gamepadId = (number: number): string | undefined => usable().find((pad) => pad?.index === number)?.id;

/**
 * Everything held on any gamepad right now, or only on the one with this number. Asking each time, instead of listening, means one can be plugged
 * in or pulled out at any moment. Pads the browser does not recognise are left out: their buttons are in
 * another order, and some report a stick that is always pushed.
 */
export function readGamepads(only?: number): PadState {
  const pads = usable().filter((pad) => only === undefined || pad?.index === only);
  const down = new Set<number>();
  let stick: Stick = { x: 0, z: 0 };
  let look: Stick = { x: 0, z: 0 };
  let make: PadMake | undefined;
  for (const pad of pads) {
    if (!pad) continue;
    pad.buttons.forEach((button, index) => button.pressed && down.add(index));
    const pushed = { x: pad.axes[0] ?? 0, z: pad.axes[1] ?? 0 };
    const isPushed = Math.hypot(pushed.x, pushed.z) > Math.hypot(stick.x, stick.z);
    if (isPushed) stick = pushed;
    const looking = { x: pad.axes[2] ?? 0, z: pad.axes[3] ?? 0 };
    if (Math.hypot(looking.x, looking.z) > Math.hypot(look.x, look.z)) look = looking;
    if (pad.buttons.some(({ pressed }) => pressed) || (isPushed && Math.hypot(pushed.x, pushed.z) > 0.5)) make = makeOf(pad.id);
  }
  return { connected: pads.length > 0, down, stick, look, make };
}
