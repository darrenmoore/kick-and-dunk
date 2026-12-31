import { cfg } from '../../content/config.ts';
import { isFree, placeFor, takenBy } from './place.ts';
import type { Surprise } from './rule.ts';

/** Present: thrown in by the crowd when the match drags. Whoever gets to it runs faster for a while, and does not get tired. */
export const present: Surprise = {
  gives: 'speed',
  whenNeeded: true,
  comingSeconds: () => cfg('surprises.present.comingSeconds'),
  seconds: () => cfg('surprises.present.seconds'),
  fits: ({ state: { dragging } }) => dragging >= cfg('surprises.present.from'),
  place: (look) => placeFor(look, cfg('surprises.present')),
  mayBegin: (look, at) => isFree(look, at, cfg('surprises.present.within')),
  taken(look, _events, at) {
    const { seconds, fliesSeconds, within } = cfg('surprises.present');
    // Still in the air.
    if ((look.state.surprise?.left ?? 0) > seconds - fliesSeconds) return undefined;
    return takenBy(look, at, within);
  },
};
