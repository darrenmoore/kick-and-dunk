import { cfg } from '../../content/config.ts';
import { gamepadPreset } from '../../content/lookup.ts';
import {
  actionsDown, type ControlAction, createCommands, createPresses, namesIn, type Stick, withDeadZone,
} from '../../core/input.ts';
import type { Command } from '../../simulation/types.ts';
import { twoNow } from '../arcade/two.ts';
import type { ChoiceStore } from './choice.ts';
import { createControls } from './controls.ts';
import { gamepadId, gamepadNumbers, type PadMake, readGamepads } from './gamepads.ts';
import { listenToKeyboard } from './keyboard.ts';
import { buttonName, sideOf } from './names.ts';
import { createSeats, type Seat, seatMemory } from './seats.ts';

export type Device = 'keyboard' | 'gamepad';
export type MenuAction = keyof ReturnType<typeof cfg<'controls.menuButtons'>>;

/**
 * What each half of a shared keyboard does in a menu. Passing is the button that picks on a gamepad and the key that the join page shows, and
 * shooting is the one that everybody tries.
 */
const HALF_IN_MENU = { up: 'up', down: 'down', left: 'left', right: 'right', pass: 'pick', shoot: 'pick' } as const satisfies Partial<Record<ControlAction, MenuAction>>;
export type HalfAction = (typeof HALF_IN_MENU)[keyof typeof HALF_IN_MENU];

/** How far to push a stick before it counts as a direction in a menu. */
const PUSHED = 0.5;
const waysOf = ({ x, z }: Stick) => {
  const ways = { up: z < -PUSHED, down: z > PUSHED, left: x < -PUSHED, right: x > PUSHED };
  return namesIn(ways).filter((way) => ways[way]);
};

/** The click inside each stick. It happens by itself while somebody only steers, or fiddles with it. */
const STICK_CLICKS: readonly number[] = [10, 11];
const isNewPress = (down: ReadonlySet<number>, was: ReadonlySet<number>) => [...down].some((button) => !was.has(button) && !STICK_CLICKS.includes(button));

/** Make one for the whole game. It listens for as long as the page is open. */
export function createInput() {
  let padMake: PadMake = 'other';
  const controls = createControls();
  const { keyboard } = controls.alone;
  const gamepad: ChoiceStore<number> = { ...controls.alone.gamepad, nameOf: (button) => buttonName(button, padMake) };

  const commands = createCommands();
  const presses = createPresses<ControlAction>();
  const menuPresses = createPresses<MenuAction>();
  /** The same for each gamepad, for a page where two people choose at once. */
  const byPad = new Map<number, ReturnType<typeof createPresses<MenuAction>>>();
  let stick: Stick = { x: 0, z: 0 };
  let look: Stick = { x: 0, z: 0 };
  let lastUsed: Device = 'keyboard';
  let padWas: ReadonlySet<number> = new Set();
  let pressedAt = -Infinity;
  let inMenu = false;
  /** With two people, what each of them has in their hands. On her own she has everything. */
  const seats = createSeats(undefined, seatMemory(gamepadId));
  /** Two people are playing, so everybody has their own controls. */
  let isShared = false;
  const persons = seats.all.map(() => ({ commands: createCommands(), stick: { x: 0, z: 0 } as Stick, make: 'other' as PadMake, padWas: new Set() as ReadonlySet<number> }));

  const keyboardOf = (person: number) => controls.keyboardOf(person, seats.all[person]);
  /** Every set of keys that does something now. With two gamepads the usual keys still pause. */
  function keyboardsNow(): ChoiceStore<string>[] {
    const theirs = isShared ? seats.all.flatMap((seat, i) => (typeof seat === 'string' ? [keyboardOf(i)] : [])) : [];
    return theirs.length ? theirs : [keyboard];
  }

  /** What a key does in a menu, only while two people share the keyboard. Also between matches, when `isShared` is off. */
  function halfKey(code: string): HalfAction | undefined {
    if (!twoNow() || !seats.all.every((seat) => seat === 'left' || seat === 'right')) return undefined;
    for (const person of seats.all.keys()) {
      const bindings = keyboardOf(person).bindings();
      const action = namesIn(HALF_IN_MENU).find((each) => bindings[each].includes(code));
      if (action) return HALF_IN_MENU[action];
    }
    return undefined;
  }

  const keys = listenToKeyboard({
    isBound: (code) => keyboardsNow().some((store) => Object.values(store.bindings()).some((codes) => codes.includes(code))),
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
    if (isNewPress(pad.down, padWas)) pressedAt = performance.now();
    padWas = pad.down;
    const down = new Set([...keyboardsNow().flatMap((store) => [...actionsDown(store.bindings(), keys)]), ...(isShared ? [] : actionsDown(gamepad.bindings(), pad.down))]);
    seats.look(gamepadNumbers(), (number) => readGamepads(number).down);
    persons.forEach((person, i) => {
      const seat = seats.all[i];
      if (seat === undefined) return;
      if (typeof seat === 'string') return person.commands.update(actionsDown(keyboardOf(i).bindings(), keys));
      const own = readGamepads(seat);
      // While one of them holds a button down, the other's press of the same one is a press too.
      if (isShared && isNewPress(own.down, person.padWas)) pressedAt = performance.now();
      person.padWas = own.down;
      const its = controls.gamepadOf(i);
      const theirs = actionsDown(its.bindings(), own.down);
      person.stick = withDeadZone(own.stick, gamepadPreset(its.preset()).stickDeadZone);
      person.make = own.make ?? person.make;
      person.commands.update(theirs);
      if (isShared) for (const action of theirs) down.add(action);
    });
    // Whoever holds a controller that is nobody's can still stop the game with it, as with the usual keys.
    const spare = isShared ? gamepadNumbers().filter((number) => !seats.all.includes(number)) : [];
    if (spare.some((number) => actionsDown(gamepad.bindings(), readGamepads(number).down).has('pause'))) down.add('pause');
    commands.update(down);
    presses.update(down);
    menuPresses.update(new Set([...actionsDown(cfg('controls.menuButtons'), pad.down), ...waysOf(stick)]));
    if (inMenu) {
      for (const number of gamepadNumbers()) {
        const its = byPad.get(number) ?? createPresses<MenuAction>();
        byPad.set(number, its);
        const { down: held, stick: pushed } = readGamepads(number);
        its.update(new Set([...actionsDown(cfg('controls.menuButtons'), held), ...waysOf(withDeadZone(pushed, stickDeadZone))]));
      }
    }
  }

  /** Forgets every press so far. Call it when play starts, or carries on after a pause. */
  function startFresh() {
    update();
    commands.startFresh();
    for (const person of persons) person.commands.startFresh();
    presses.forget();
    menuPresses.forget();
    for (const its of byPad.values()) its.forget();
  }

  // Any key says that somebody wants the keyboard, not only those of the game. Which half it is on says whose it is.
  window.addEventListener('keydown', ({ code, repeat, ctrlKey, altKey, metaKey }) => {
    if (repeat || ctrlKey || altKey || metaKey) return;
    if (code !== 'Escape') seats.pressed(sideOf(code));
    // The match is gone when its ending asks who is still tapping, and with it the keys of the two halves.
    if (halfKey(code)) pressedAt = performance.now();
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
      return own.commands.next(typeof seats.all[person ?? 0] === 'string' ? { x: 0, z: 0 } : own.stick);
    },
    /** How many play. With two, each has controls of their own, and only those count. */
    setPeople(many: number): void {
      isShared = many > 1;
      startFresh();
    },
    /** What each of two people plays on. */
    seats,
    /** What one of two people has in their hands, for the pictures of their buttons. */
    handsOf(person: number): Hands {
      const make = () => persons[person]?.make ?? 'other';
      return {
        lastUsed: () => (typeof seats.all[person] === 'string' ? 'keyboard' : 'gamepad'),
        padMake: make,
        // Asked each time, because they may sit down somewhere else.
        get keyboard() { return keyboardOf(person); },
        gamepad: { ...controls.gamepadOf(person), nameOf: (button) => buttonName(button, make()) },
      };
    },
    /** What the keys of a person do on a seat that they may not have yet. */
    keyboardOf: controls.keyboardOf,
    /** True once for each press, for things that are not part of the simulation, such as pause. */
    pressed(action: ControlAction): boolean {
      update();
      return presses.take(action);
    },
    /** Where the right stick is, for looking round, as at the last question of any kind. */
    look: (): Stick => look,
    startFresh,
    lastUsed: () => lastUsed,
    /** When a key of the game or a button on the gamepad last went down, but not the click of a stick, in the time of `performance.now()`. Ask every frame, or it misses a quick press. */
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
    halfKey,
    /** New presses for moving round a menu, for each gamepad on its own. Keys are not in it. */
    pressesBySeat(): ReadonlyMap<Seat, readonly MenuAction[]> {
      update();
      return new Map([...byPad].map(([number, its]) => [number, namesIn(cfg('controls.menuButtons')).filter(its.take)]));
    },
    /** Whether a gamepad is still plugged in. A keyboard always is. */
    isThere: (seat: Seat): boolean => typeof seat === 'string' || gamepadNumbers().includes(seat),
  };
}
export type Input = ReturnType<typeof createInput>;

/** Enough to draw the buttons that somebody has to press. */
export interface Hands {
  lastUsed(): Device;
  padMake(): PadMake;
  readonly keyboard: ChoiceStore<string>;
  readonly gamepad: ChoiceStore<number>;
}
export type { Seat };
