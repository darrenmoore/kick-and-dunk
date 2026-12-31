import { who as playing } from '../profiles/who.ts';
/** How far somebody is on the tour. */
export interface Progress {
  /** Countries she has won, by id, in the order in which she did. */
  stamps: readonly string[];
  gold: readonly string[];
  /** What she has done with a captain. */
  moves: readonly string[];
  /**
   * Moves that came with a stamp and have to be done once before they are hers. Nothing is ever taken out, because two copies of this may be put
   * together: whatever is in `moves` as well has been learnt. A stamp from before there was anything to learn has nothing in here.
   */
  toLearn: readonly string[];
  /** Matches in a row that she did not win, by country. */
  losses: Readonly<Record<string, number>>;
  /** Where her plane is. Nowhere yet before the first match. */
  at?: string;
}

const NOTHING: Progress = { stamps: [], gold: [], moves: [], toLearn: [], losses: {} };
const KEY = 'kick-and-dunk.campaign';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const names = (value: unknown): string[] => (Array.isArray(value) ? [...new Set(value.filter((each): each is string => typeof each === 'string'))] : []);

/** Whatever is not as expected counts as not there, so that old or broken data never keeps her from playing. */
function read(value: unknown): Progress {
  if (!isFields(value)) return NOTHING;
  const losses = Object.entries(isFields(value.losses) ? value.losses : {}).filter((each): each is [string, number] => Number.isInteger(each[1]) && Number(each[1]) > 0);
  return {
    stamps: names(value.stamps), gold: names(value.gold), moves: names(value.moves), toLearn: names(value.toLearn),
    losses: Object.fromEntries(losses),
    ...(typeof value.at === 'string' ? { at: value.at } : {}),
  };
}

const withOne = (list: readonly string[], id: string) => (list.includes(id) ? list : [...list, id]);

/**
 * Remembers how far she is. Everything that knows where that is kept is in here. `who` is for one set for each person: each has
 * a place of their own in the same store.
 */
export function createProgress(store: () => Store, who: () => string = () => 'one') {
  // Without a store, or with one that is full, it is remembered until the page is closed.
  let known: Fields | undefined;

  function everybody(): Fields {
    if (known) return known;
    try {
      const saved: unknown = JSON.parse(store().getItem(KEY) ?? '{}');
      known = isFields(saved) ? saved : {};
    } catch (error) {
      console.warn('How far the tour was would not load:', error);
      known = {};
    }
    return known;
  }
  const now = (): Progress => read(Object.hasOwn(everybody(), who()) ? everybody()[who()] : undefined);

  function change(to: Partial<Progress>): void {
    known = { ...everybody(), [who()]: { ...now(), ...to } };
    try {
      store().setItem(KEY, JSON.stringify(known));
    } catch (error) {
      console.warn('How far the tour is could not be remembered:', error);
    }
  }

  return {
    now,
    /** Answers whether the stamp is new. `teaches` is the move that comes with it, and is still to be learnt. */
    won(country: string, teaches?: string): boolean {
      const { stamps, losses, toLearn } = now();
      const isNew = !stamps.includes(country);
      change({ ...(isNew && teaches !== undefined ? { toLearn: withOne(toLearn, teaches) } : {}), stamps: withOne(stamps, country), losses: { ...losses, [country]: 0 }, at: country });
      return isNew;
    },
    notWon(country: string): void {
      const { losses } = now();
      change({ losses: { ...losses, [country]: (losses[country] ?? 0) + 1 }, at: country });
    },
    /** The same for the gold stamp. */
    goldFor(country: string, teaches?: string): boolean {
      const { gold, toLearn } = now();
      const isNew = !gold.includes(country);
      if (isNew) change({ gold: withOne(gold, country), ...(teaches === undefined ? {} : { toLearn: withOne(toLearn, teaches) }) });
      return isNew;
    },
    learnt: (move: string) => change({ moves: withOne(now().moves, move) }),
    flewTo: (country: string) => change({ at: country }),
  };
}
export type KeptProgress = ReturnType<typeof createProgress>;

export const progress = createProgress(() => localStorage, playing.now);

/** Every place she may go to: those she has won, and the first one she has not. */
export function openPlaces(order: readonly string[], { stamps }: Pick<Progress, 'stamps'>): string[] {
  const next = nextPlace(order, { stamps });
  return order.filter((id) => stamps.includes(id) || id === next);
}

/** Whether she has won the cup. It stays hers, also when another country is added to the tour later. */
export const isChampion = (countries: readonly { id: string; cup?: true }[], { stamps }: Pick<Progress, 'stamps'>): boolean =>
  countries.some(({ id, cup }) => cup === true && stamps.includes(id));

/** The first country without a stamp. None once she has been round the world. */
export const nextPlace = (order: readonly string[], { stamps }: Pick<Progress, 'stamps'>): string | undefined => order.find((id) => !stamps.includes(id));

/** Where she flies after winning in `id`. Once she has been round the world there is no next place, and staying where she is looks as if Next did nothing. */
export const placeAfter = (order: readonly string[], progress: Pick<Progress, 'stamps'>, id: string): string | undefined =>
  nextPlace(order, progress) ?? order[(order.indexOf(id) + 1) % order.length];
