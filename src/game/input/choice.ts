import { type Bindings, type Changes, changesFrom, type ControlAction, namesIn, rebind, withChanges } from '../../core/input.ts';

export type Presets<Key> = Readonly<Record<string, { readonly label: string; readonly bindings: Bindings<Key> }>>;

/** Changes are kept for each preset, so trying another one never loses them. */
export interface Choice<Key> { preset: string; changes: Readonly<Record<string, Changes<Key>>> }

export interface ControlSet<Key> {
  /** What `controls.json` offers. */
  presets: () => Presets<Key>;
  usual: () => string;
  /** The name to show for a key, or undefined if it cannot be used. */
  nameOf: (key: Key) => string | undefined;
  isKey: (value: unknown) => value is Key;
}

const fieldsOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? { ...value } : {};

/** Keeps what still makes sense of a saved choice. The rest goes back to the preset. */
export function parseChoice<Key>(saved: unknown, { presets, usual, isKey }: ControlSet<Key>): Choice<Key> {
  const { preset, changes } = fieldsOf(saved);
  const known = presets();
  const kept: Record<string, Changes<Key>> = {};
  for (const [id, { bindings }] of Object.entries(known)) {
    const old = fieldsOf(fieldsOf(changes)[id]);
    const good: Partial<Record<ControlAction, Key>> = {};
    for (const action of namesIn(bindings)) {
      const key = old[action];
      if (isKey(key)) good[action] = key;
    }
    kept[id] = good;
  }
  return { preset: typeof preset === 'string' && Object.hasOwn(known, preset) ? preset : usual(), changes: kept };
}

/** The controls picked on this computer for one device: a preset and the changes to it. */
export function createChoice<Key>(storageKey: string, set: ControlSet<Key>) {
  function remembered(): Choice<Key> {
    try {
      return parseChoice(JSON.parse(localStorage.getItem(storageKey) ?? 'null'), set);
    } catch (error) {
      console.warn('The controls from last time would not load:', error);
      return parseChoice(null, set);
    }
  }
  let choice = remembered();
  const preset = () => set.presets()[choice.preset]!.bindings;
  const worked = () => withChanges(preset(), choice.changes[choice.preset] ?? {});
  let bindings = worked();

  function keep(next: Choice<Key>) {
    choice = next;
    bindings = worked();
    try {
      localStorage.setItem(storageKey, JSON.stringify(choice));
    } catch (error) {
      console.warn('The controls could not be remembered:', error);
    }
  }
  const keepChanges = (changes: Changes<Key>) =>
    keep({ ...choice, changes: { ...choice.changes, [choice.preset]: changes } });

  return {
    ...set,
    preset: () => choice.preset,
    bindings: () => bindings,
    isChanged: () => Object.keys(changesFrom(preset(), bindings)).length > 0,
    pick: (id: string) => keep({ ...choice, preset: id }),
    /** Swaps if the key was taken. */
    change: (action: ControlAction, key: Key) => keepChanges(changesFrom(preset(), rebind(bindings, action, key))),
    /** All of them at once, as somebody else at the same keyboard has made them. */
    set: (all: Bindings<Key>) => keepChanges(changesFrom(preset(), all)),
    putBack: () => keepChanges({}),
  };
}
export type ChoiceStore<Key> = ReturnType<typeof createChoice<Key>>;
