/** What an ending is put together from. Each remembers what came lately, the latest last. */
export const PARTS = ['party', 'dance', 'words', 'remember', 'fanfare'] as const;
export type Part = (typeof PARTS)[number];

export interface Seen {
  lately: Readonly<Record<Part, readonly string[]>>;
  /** On this computer. A row ends with a match that was not won. */
  wins: number;
  inARow: number;
}

const KEY = 'kick-and-dunk.endings';
/** More than there are of anything, so that nothing is forgotten before everything has been seen. */
const REMEMBERED = 60;

const nothing = (): Seen => ({ lately: { party: [], dance: [], words: [], remember: [], fanfare: [] }, wins: 0, inARow: 0 });

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;

export type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Anything in it that is not as expected counts as never seen. */
export function readSeen(store: Store): Seen {
  const seen = nothing();
  try {
    const saved: unknown = JSON.parse(store.getItem(KEY) ?? '{}');
    if (typeof saved !== 'object' || saved === null) return seen;
    const { lately, wins, inARow }: Record<string, unknown> = { ...saved };
    const lists: Record<string, unknown> = typeof lately === 'object' && lately !== null ? { ...lately } : {};
    const read = (part: Part) => {
      const list = lists[part];
      return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : [];
    };
    return {
      lately: { party: read('party'), dance: read('dance'), words: read('words'), remember: read('remember'), fanfare: read('fanfare') },
      wins: isCount(wins) ? wins : 0,
      inARow: isCount(inARow) ? inARow : 0,
    };
  } catch (error) {
    console.warn('What the last endings were would not load:', error);
    return seen;
  }
}

export function writeSeen(store: Store, seen: Seen): void {
  try {
    store.setItem(KEY, JSON.stringify(seen));
  } catch (error) {
    console.warn('This ending could not be remembered:', error);
  }
}

/** The list with this at the end, and nowhere else. */
export const withLatest = (list: readonly string[], id: string | undefined): string[] =>
  (id === undefined ? [...list] : [...list.filter((each) => each !== id), id].slice(-REMEMBERED));
