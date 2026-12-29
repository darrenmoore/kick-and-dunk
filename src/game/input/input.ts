import { cfg } from '../../content/config.ts';
import { gamepadPreset } from '../../content/lookup.ts';
import {
  actionsDown, type ControlAction, createCommands, createPresses, namesIn, type Stick, withDeadZone,
} from '../../core/input.ts';
import type { Command } from '../../simulation/types.ts';
import { type ChoiceStore, createChoice } from './choice.ts';
import { gamepadNumbers, type PadMake, readGamepads } from './gamepads.ts';
import { listenToKeyboard } from './keyboard.ts';
import { buttonName, keyName } from './names.ts';
import { createSeats, type Seat } from './seats.ts';

export type Device = 'keyboard' | 'gamepad';
export type MenuAction = keyof ReturnType<typeof cfg<'controls.menuButtons'>>;

/** How far to push a stick before it counts as a direction in a menu. */
const PUSHED = 0.5;
const waysOf = ({ x, z }: Stick) => {
  const ways = { up: z < -PUSHED, down: z > PUSHED, left: x < -PUSHED, right: x > PUSHED };
  return namesIn(ways).filter((way) => ways[way]);
};

/** Make one for the whole game. It listens for as long as the page is open. */
export function createInput() {
  let padMake: PadMake = 'other';
  const keyboard = createChoice<string>('kick-and-dunk.keyboard', {
    presets: () => cfg('controls.keyboard'),
    usual: () => cfg('controls.defaultKeyboard'),
    nameOf: keyName,
    isKey: (value): value is string => typeof value === 'string' && keyName(value) !== undefined,
  });
  const gamepad = createChoice<number>('kick-and-dunk.gamepad', {
    presets: () => cfg('controls.gamepad'),
    usual: () => cfg('controls.defaultGamepad'),
    nameOf: (button) => buttonName(button, padMake),
    isKey: (value): value is number => typeof value === 'number' && buttonName(value) !== undefined,
  });

  const commands = createCommands();
  const presses = createPresses<ControlAction>();
  const menuPresses = createPresses<MenuAction>();
  let stick: Stick = { x: 0, z: 0 };
  let look: Stick = { x: 0, z: 0 };
  let lastUsed: Device = 'keyboard';
  let padWas: ReadonlySet<number> = new Set();
  let pressedAt = -Infinity;
  let inMenu = false;
  /** With two people, what each of them has in their hands. On her own she has everything. */
  const seats = createSeats();
  const persons = seats.all.map(() => ({ commands: createCommands(), stick: { x: 0, z: 0 } as Stick, make: 'other' as PadMake }));

  const keys = listenToKeyboard({
    isBound: (code) => Object.values(keyboard.bindings()).some((codes) => codes.includes(code)),
    inMenu: () => inMenu,
    onChange(what) {
      update();
      if (what !== 'pressed') return;
      lastUsed = 'keyboard';
      pressedAt = performance.now();
    },
  });

  function update() {
    const pad = readGamepads();
    const { stickDeadZone } = gamepadPreset(gamepad.preset());
    stick = withDeadZone(pad.stick, stickDeadZone);
    look = withDeadZone(pad.look, stickDeadZone);
    if (pad.down.size || stick.x || stick.z) lastUsed = 'gamepad';
    padMake = pad.make ?? padMake;
    if ([...pad.down].some((button) => !padWas.has(button))) pressedAt = performance.now();
    padWas = pad.down;
    const down = new Set([...actionsDown(keyboard.bindings(), keys), ...actionsDown(gamepad.bindings(), pad.down)]);
    commands.update(down);
    seats.look(gamepadNumbers(), (number) => readGamepads(number).down);
    persons.forEach((person, i) => {
      const seat = seats.all[i];
      if (seat === undefined) return;
      if (seat === 'keyboard') return person.commands.update(actionsDown(keyboard.bindings(), keys));
      const own = readGamepads(seat);
      person.stick = withDeadZone(own.stick, stickDeadZone);
      person.make = own.make ?? person.make;
      person.commands.update(actionsDown(gamepad.bindings(), own.down));
    });
    presses.update(down);
    menuPresses.update(new Set([...actionsDown(cfg('controls.menuButtons'), pad.down), ...waysOf(stick)]));
  }

  /** Forgets every press so far. Call it when play starts, or carries on after a pause. */
  function startFresh() {
    update();
    commands.startFresh();
    for (const person of persons) person.commands.startFresh();
    presses.forget();
    menuPresses.forget();
  }

  // She may use any key to say that she wants the keyboard, not only those of the game.
  window.addEventListener('keydown', ({ code, repeat, ctrlKey, altKey, metaKey }) => {
    if (!repeat && !ctrlKey && !altKey && !metaKey && code !== 'Escape') seats.pressed('keyboard');
  });

  return {
    /**
     * For the player's next step. Call it once for each step, so that a quick tap is in exactly one of them. `person` is 0 or 1 when two
     * people play, and then only what they have in their own hands counts. Left out, everything does.
     */
    command(person?: number): Command {
      update();
      const own = person === undefined ? undefined : persons[person];
      if (!own) return commands.next(stick);
      return own.commands.next(seats.all[person ?? 0] === 'keyboard' ? { x: 0, z: 0 } : own.stick);
    },
    /** What each of two people plays on. */
    seats,
    /** What one of two people has in their hands, for the pictures of their buttons. */
    handsOf(person: number): Hands {
      const make = () => persons[person]?.make ?? 'other';
      return {
        lastUsed: () => (seats.all[person] === 'keyboard' ? 'keyboard' : 'gamepad'),
        padMake: make,
        keyboard,
        gamepad: { ...gamepad, nameOf: (button) => buttonName(button, make()) },
      };
    },
    /** True once for each press, for things that are not part of the simulation, such as pause. */
    pressed(action: ControlAction): boolean {
      update();
      return presses.take(action);
    },
    /** Where the right stick is, for looking round, as at the last question of any kind. */
    look: (): Stick => look,
    startFresh,
    lastUsed: () => lastUsed,
    /** When a key of the game or a button on the gamepad last went down, in the time of `performance.now()`. Ask every frame, or it misses a quick press. */
    pressedAt(): number {
      update();
      return pressedAt;
    },
    /** Whose gamepad was used last, for what is drawn on its buttons. */
    padMake: () => padMake,

    /** What the player has chosen. The controls screen changes it. */
    keyboard,
    gamepad,

    /** Leaves the keyboard to the page while a menu is up. `openMenu` in menus/ does this. */
    setInMenu(on: boolean) {
      inMenu = on;
      startFresh();
    },
    /** New presses on a gamepad for moving round a menu. Its buttons are fixed, so a change cannot lock anyone out. */
    menuPresses(): MenuAction[] {
      update();
      return namesIn(cfg('controls.menuButtons')).filter(menuPresses.take);
    },
  };
}
export type Input = ReturnType<typeof createInput>;

/** Enough to draw the buttons that somebody has to press. */
export interface Hands {
  lastUsed(): Device;
  padMake(): PadMake;
  keyboard: ChoiceStore<string>;
  gamepad: ChoiceStore<number>;
}
export type { Seat };
