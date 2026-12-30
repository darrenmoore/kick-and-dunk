const KEY = 'kick-and-dunk.profiles';
/** Whoever is first on this computer, and everybody's things from before there were profiles. */
export const FIRST = 'one';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const isFields = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const ids = (value: unknown): string[] => (Array.isArray(value) ? [...new Set(value.filter((each): each is string => typeof each === 'string'))] : []);

/** Remembers who is playing, by the id of their profile. What each of them has is kept elsewhere, under that id. */
export function createWho(store: () => Store) {
  // Without a store, or with one that is full, it is remembered until the page is closed.
  let known: { last: string[]; gone: string[] } | undefined;

  function all() {
    if (known) return known;
    try {
      const saved: unknown = JSON.parse(store().getItem(KEY) ?? '{}');
      const { last, gone } = isFields(saved) ? saved : {};
      known = { last: ids(last), gone: ids(gone) };
    } catch (error) {
      console.warn('Who played last would not load:', error);
      known = { last: [], gone: [] };
    }
    return known;
  }
  function keep(to: Partial<NonNullable<typeof known>>) {
    known = { ...all(), ...to };
    try {
      store().setItem(KEY, JSON.stringify(known));
    } catch (error) {
      console.warn('Who plays could not be remembered:', error);
    }
  }
  const last = (): string[] => all().last.filter((id) => !all().gone.includes(id));

  return {
    /** Whose player, tour and stars count now. */
    now: (): string => last()[0] ?? FIRST,
    /** Whoever plays first, and then the second person, who is remembered while somebody plays alone. */
    last,
    play(first: string, second = last().find((id, i) => i > 0 && id !== first)): void {
      keep({ last: [first, ...(second === undefined || second === first ? [] : [second])] });
    },
    isGone: (id: string): boolean => all().gone.includes(id),
    /** Nothing of theirs is deleted: a grown-up can take their id out of `gone` again. */
    takeAway: (id: string) => keep({ gone: [...new Set([...all().gone, id])] }),
  };
}
export type Who = ReturnType<typeof createWho>;

export const who = createWho(() => localStorage);
