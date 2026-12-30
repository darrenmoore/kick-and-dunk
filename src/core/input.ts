import type controls from '../../content/config/controls.json';
import type { Command } from '../simulation/types.ts';

/** What a key or button is for. The list is `actions` in content/config/controls.json. */
export type ControlAction = keyof typeof controls.actions;

/** The keys (by `event.code`) or gamepad buttons (by number) for each action. No key is in it twice. */
export type Bindings<Key> = Readonly<Record<ControlAction, readonly Key[]>>;

/** One new key for some of a preset's actions. */
export type Changes<Key> = Readonly<Partial<Record<ControlAction, Key>>>;

const BUTTONS = ['pass', 'shoot', 'special', 'run', 'switch'] as const satisfies readonly (ControlAction & keyof Command)[];

/** The names in a list of keys, buttons or actions. Object.keys() forgets what they are. */
export const namesIn = <Name extends string>(list: Readonly<Record<Name, unknown>>) => Object.keys(list) as Name[];

export function actionsDown<Name extends string, Key>(
  bindings: Readonly<Record<Name, readonly Key[]>>,
  down: ReadonlySet<Key>,
): Set<Name> {
  return new Set(namesIn(bindings).filter((name) => bindings[name].some((key) => down.has(key))));
}

/** Gives an action a new key. If another action had it, that one gets the old key, so none is left without. */
export function rebind<Key>(bindings: Bindings<Key>, action: ControlAction, key: Key): Bindings<Key> {
  const old = bindings[action][0];
  const next = { ...bindings, [action]: [key] };
  for (const other of namesIn(bindings)) {
    if (other === action || !bindings[other].includes(key)) continue;
    const rest = bindings[other].filter((each) => each !== key);
    next[other] = rest.length || old === undefined ? rest : [old];
  }
  return next;
}

/** As `rebind`, for two people at one keyboard. If the other one had the key, their action gets the old key, so both can always do everything. */
export function rebindApart<Key>(mine: Bindings<Key>, theirs: Bindings<Key>, action: ControlAction, key: Key): { mine: Bindings<Key>; theirs: Bindings<Key> } {
  const old = mine[action][0];
  const next = { ...theirs };
  for (const other of namesIn(theirs)) {
    if (!theirs[other].includes(key)) continue;
    const rest = theirs[other].filter((each) => each !== key);
    next[other] = rest.length || old === undefined ? rest : [old];
  }
  return { mine: rebind(mine, action, key), theirs: next };
}

/**
 * The same keys without any that somebody else has. An action that is left without one gets its key from the first of `presets`, or else any
 * that is free in them. The very same object if there was nothing to do.
 */
export function apart<Key>(bindings: Bindings<Key>, theirs: Bindings<Key>, presets: readonly Bindings<Key>[]): Bindings<Key> {
  const keysIn = (some: Bindings<Key>) => namesIn(some).flatMap((name) => some[name]);
  const taken = new Set(keysIn(theirs));
  if (!keysIn(bindings).some((key) => taken.has(key))) return bindings;
  const next = { ...bindings };
  for (const name of namesIn(next)) next[name] = next[name].filter((key) => !taken.has(key));
  for (const name of namesIn(next)) {
    if (next[name].length) continue;
    const used = new Set([...taken, ...keysIn(next)]);
    const free = [...(presets[0]?.[name] ?? []), ...presets.flatMap(keysIn)].find((key) => !used.has(key));
    if (free !== undefined) next[name] = [free];
  }
  return next;
}

/** Each change is a swap, so whatever has been saved or added since, two actions never share a key. */
export function withChanges<Key>(preset: Bindings<Key>, changes: Changes<Key>): Bindings<Key> {
  let bindings = preset;
  for (const action of namesIn(preset)) {
    const key = changes[action];
    if (key !== undefined) bindings = rebind(bindings, action, key);
  }
  return bindings;
}

export function changesFrom<Key>(preset: Bindings<Key>, bindings: Bindings<Key>): Changes<Key> {
  const changes: Partial<Record<ControlAction, Key>> = {};
  for (const action of namesIn(preset)) {
    if (bindings[action].join() !== preset[action].join()) changes[action] = bindings[action][0];
  }
  return changes;
}

export interface Stick { x: number; z: number }

/** A stick at rest is never quite at 0. Past the dead zone it starts from 0 again, so a small push is a slow walk. */
export function withDeadZone({ x, z }: Stick, deadZone: number): Stick {
  const length = Math.hypot(x, z);
  if (length <= deadZone) return { x: 0, z: 0 };
  const scale = (Math.min(1, length) - deadZone) / (1 - deadZone) / length;
  return { x: x * scale, z: z * scale };
}

/** Notices each new press and keeps it until somebody asks. */
export function createPresses<Name extends string>() {
  let down: ReadonlySet<Name> = new Set();
  const waiting = new Set<Name>();
  return {
    update(now: ReadonlySet<Name>) {
      for (const name of now) if (!down.has(name)) waiting.add(name);
      down = now;
    },
    isDown: (name: Name) => down.has(name),
    isWaiting: (name: Name) => waiting.has(name),
    /** True once for each press. */
    take: (name: Name) => waiting.delete(name),
    forget: () => waiting.clear(),
  };
}

/** Turns what is down into one Command for each step. */
export function createCommands() {
  const presses = createPresses<ControlAction>();
  /** Held since before play started, such as the button that chose Play. Not a shot until pressed again. */
  let ignored: readonly ControlAction[] = [];
  let sent: Command = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };

  /** Down now, or tapped so quickly that it is up again already. */
  function direction(action: ControlAction): number {
    const tapped = presses.take(action);
    return tapped || presses.isDown(action) ? 1 : 0;
  }

  function button(action: (typeof BUTTONS)[number]): boolean {
    // Let go and pressed again since the last step. Without one step of "up" it would look like one long press.
    if (sent[action] && presses.isWaiting(action)) return false;
    const tapped = presses.take(action);
    return tapped || (presses.isDown(action) && !ignored.includes(action));
  }

  return {
    /** Call it whenever anything goes down or up, not once a frame, or quick taps are missed. */
    update(down: ReadonlySet<ControlAction>) {
      presses.update(down);
      ignored = ignored.filter((action) => down.has(action));
    },
    startFresh() {
      presses.forget();
      // Running faster goes on, as running does.
      ignored = BUTTONS.filter((action) => action !== 'run' && presses.isDown(action));
    },
    next(stick: Stick): Command {
      const x = direction('right') - direction('left');
      const z = direction('down') - direction('up');
      const length = Math.hypot(x, z);
      sent = {
        move: length ? { x: x / length, z: z / length } : { ...stick },
        pass: button('pass'),
        shoot: button('shoot'),
        special: button('special'),
        run: button('run'),
        switch: button('switch'),
      };
      return sent;
    },
  };
}
