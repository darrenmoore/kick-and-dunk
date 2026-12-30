import { cfg } from '../../content/config.ts';
import type { Country } from '../../content/country.ts';
import { move, moveIds } from '../../content/lookup.ts';
import { momentCalled } from '../../simulation/moves/moments.ts';
import { type Lesson, lessonCalled } from '../training/course.ts';
import type { Progress } from './progress.ts';

/** A move that a captain teaches her, because she has the stamp for it. */
export interface Earned {
  lesson: Lesson;
  country: Country;
  /** She has not done it yet, so she cannot do it in a match either. */
  isNew: boolean;
}

/** Without one of these she has no Hype bar. */
export const isSuper = (id: string): boolean => momentCalled(move(id).moment)?.super === true;

const taughtFor = ({ id, move: own, gold }: Country, { stamps, gold: golden }: Pick<Progress, 'stamps' | 'gold'>): string[] =>
  [...(own && stamps.includes(id) ? [own] : []), ...(gold?.move && golden.includes(id) ? [gold.move] : [])];

/**
 * Which moves she has on the tour: the basic ones, what she has done with a captain, and whatever she could do before, from a star in Practice or
 * from a stamp of the time when nobody had to learn anything. Only a move that is in `toLearn` has to be learnt first, so nothing is ever taken away.
 */
export function movesOf(countries: readonly Country[], progress: Progress, stars: Readonly<Record<string, number>>): { knows: string[]; earned: Earned[] } {
  const taught = countries.flatMap((country) => taughtFor(country, progress).map((id) => ({ id, country, lesson: lessonCalled(id) })));
  const all = moveIds();
  const has = new Set([
    ...cfg('tour.moves.basic'), ...progress.moves, ...Object.keys(stars),
    // What nobody can teach is simply hers.
    ...taught.filter(({ id, lesson }) => !lesson || !progress.toLearn.includes(id)).map(({ id }) => id),
  ]);
  return {
    knows: all.filter((id) => has.has(id)),
    earned: taught.flatMap(({ id, country, lesson }) => (lesson ? [{ lesson, country, isNew: !has.has(id) }] : [])),
  };
}

/** What the home team can do: the basic moves and their captain's one. In the final, where nothing new is taught, it is every captain's. */
export function movesOfHome({ move: own }: Country, countries: readonly Country[]): string[] {
  const theirs = own ? [own] : countries.flatMap((each) => each.move ?? []);
  return moveIds().filter((id) => theirs.includes(id) || cfg('tour.moves.basic').some((basic) => basic === id));
}
