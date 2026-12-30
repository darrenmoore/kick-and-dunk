import { who as playing } from '../profiles/who.ts';
import { STARS } from './turns.ts';

/** What somebody has learnt. */
export interface Learnt {
  /** How many stars, by lesson. */
  stars: Readonly<Record<string, number>>;
  /** She has been asked whether she wants to learn the tricks first. */
  asked: boolean;
}

const KEY = 'kick-and-dunk.training';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whatever is not as expected counts as not there, so that broken data never keeps her from playing. */
function read(value: unknown): Learnt {
  const { stars, asked } = isFields(value) ? value : {};
  const known = Object.entries(isFields(stars) ? stars : {}).filter((each): each is [string, number] => Number.isInteger(each[1]) && Number(each[1]) > 0 && Number(each[1]) <= STARS);
  return { stars: Object.fromEntries(known), asked: asked === true };
}

/** Remembers which lessons she has done. `who` is for one set for each person: each has a place of their own in the same store. */
export function createLearnt(store: () => Store, who: () => string = () => 'one') {
  // Without a store, or with one that is full, it is remembered until the page is closed.
  let known: Fields | undefined;
  let isKept = true;

  function everybody(): Fields {
    if (known) return known;
    try {
      const saved: unknown = JSON.parse(store().getItem(KEY) ?? '{}');
      known = isFields(saved) ? saved : {};
    } catch (error) {
      console.warn('What she has learnt would not load:', error);
      known = {};
    }
    return known;
  }
  /** Another tab may have written something since, and all of it is written at once. Nothing there does not mean that it was deleted. */
  function readAgain(): void {
    if (!isKept) return;
    const before = everybody();
    known = undefined;
    known = { ...before, ...everybody() };
  }
  const now = (): Learnt => read(Object.hasOwn(everybody(), who()) ? everybody()[who()] : undefined);
  function change(to: Partial<Learnt>): void {
    known = { ...everybody(), [who()]: { ...now(), ...to } };
    try {
      store().setItem(KEY, JSON.stringify(known));
      isKept = true;
    } catch (error) {
      isKept = false;
      console.warn('What she has learnt could not be remembered:', error);
    }
  }

  return {
    now,
    /** Never fewer than she had. */
    earned(lesson: string, stars: number): void {
      readAgain();
      const { stars: before } = now();
      if (stars > (before[lesson] ?? 0)) change({ stars: { ...before, [lesson]: Math.min(STARS, stars) } });
    },
    asked(): void {
      readAgain();
      change({ asked: true });
    },
    /** Whether to ask if she wants to learn the tricks first: once, and never somebody who has been there. */
    mayAsk: (): boolean => !now().asked && Object.keys(now().stars).length === 0,
  };
}

export const learnt = createLearnt(() => localStorage, playing.now);
export type KeptLearnt = ReturnType<typeof createLearnt>;
