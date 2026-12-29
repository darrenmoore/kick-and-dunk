import { tour } from '../../content/country_files.ts';
import type { Country } from '../../content/country.ts';
import { isStyle } from '../../simulation/ai/numbers.ts';
import { type Plan, planGame, type TwoPeople } from '../setup.ts';
import type { Choice } from './choice.ts';

/** The country of the tour that a team is at home in, for how they play and what they like to do. */
export const homeOf = (of: string): Country | undefined => tour().find(({ team }) => team === of);

/**
 * The match she chose. A team from the tour plays the way it does there, and any other in a style by luck. `two` is how a second person plays, if there
 * is one. `address` can still change it, for checks.
 */
export function planArcade({ people: [mine = ''], against, place, kind, level }: Choice, address: URLSearchParams = new URLSearchParams(), two?: TwoPeople): Plan {
  const style = homeOf(against)?.id ?? '';
  const asked = new URLSearchParams({ player: mine, against, arena: place, match: kind, difficulty: level, ...(isStyle(style) ? { style } : {}), ...(two ? { two } : {}) });
  for (const [name, value] of address) asked.set(name, value);
  return planGame('match', asked);
}
