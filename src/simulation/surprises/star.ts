import { cfg } from '../../content/config.ts';
import { isFree, placeFor, takenBy } from './place.ts';
import type { Surprise } from './rule.ts';

/** Star: about half-way through it lands near the middle, a little nearer the team that is behind. Whoever gets to it has a full Hype bar. */
export const star: Surprise = {
  gives: 'hype',
  forAll: true,
  comingSeconds: () => cfg('surprises.star.comingSeconds'),
  seconds: () => cfg('surprises.star.seconds'),
  fits: ({ gone }) => gone >= cfg('surprises.star.from') && gone <= cfg('surprises.star.to'),
  place: (look) => placeFor(look, cfg('surprises.star')),
  mayBegin: (look, at) => isFree(look, at, cfg('surprises.star.within')),
  taken: (look, _events, at) => takenBy(look, at, cfg('surprises.star.within')),
};
