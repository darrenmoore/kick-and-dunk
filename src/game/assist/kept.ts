/** How it has gone against one opponent lately. */
export interface Kept {
  /** Quiet help at the start of the next match, and how much sharper that team is then. From 0 to 1. */
  help: number;
  sharper: number;
  /** Matches in a row that were won with ease. */
  easyWins: number;
}

const NOTHING: Kept = { help: 0, sharper: 0, easyWins: 0 };
const KEY = 'kick-and-dunk.against';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const share = (value: unknown) => (typeof value === 'number' && value >= 0 && value <= 1 ? value : 0);
const count = (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0);

/**
 * What this computer remembers between matches: how each opponent went, and how the last one played. Everything that knows where it is
 * kept is in here, so a campaign (065) or a memory for each person (085) only has to give another store.
 */
export function createMemory(store: () => Store) {
  // Without a store, or with one that is full, it is remembered until the page is closed.
  let known: Fields | undefined;

  function all(): Fields {
    if (known) return known;
    try {
      const saved: unknown = JSON.parse(store().getItem(KEY) ?? '{}');
      known = isFields(saved) ? saved : {};
    } catch {
      known = {};
    }
    return known;
  }

  function write(change: Fields): void {
    known = { ...all(), ...change };
    try {
      store().setItem(KEY, JSON.stringify(known));
    } catch (error) {
      console.warn('How this match went could not be remembered:', error);
    }
  }

  const opponents = () => {
    const { opponents: them } = all();
    return isFields(them) ? them : {};
  };

  return {
    /** `opponent` is any name for a team at a difficulty, such as `red easy` or a country. */
    against(opponent: string): Kept {
      const them = opponents();
      const kept = Object.hasOwn(them, opponent) ? them[opponent] : undefined;
      return isFields(kept) ? { help: share(kept.help), sharper: share(kept.sharper), easyWins: count(kept.easyWins) } : NOTHING;
    },
    keep: (opponent: string, kept: Kept) => write({ opponents: { ...opponents(), [opponent]: kept } }),
    /** How the last team played, so that the next one is another. */
    lastStyle: () => all().style,
    keepStyle: (style: string) => write({ style }),
    /** The surprises there were in the last match, so that the next has others. */
    lastSurprises(): string[] {
      const { surprises } = all();
      return Array.isArray(surprises) ? surprises.filter((each) => typeof each === 'string') : [];
    },
    keepSurprises: (surprises: readonly string[]) => write({ surprises }),
  };
}
export type Memory = ReturnType<typeof createMemory>;

export const memory = createMemory(() => localStorage);
