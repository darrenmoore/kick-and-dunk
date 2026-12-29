import type { Party } from '../party.ts';
import danceOff from './dance-off.ts';

/** It was as close as it can be, so they go on with a dance: her team, then the others, and then everybody. After a win by one. */
export default {
  ...danceOff,
  label: 'Dance battle',
  ending: 'won',
  suits: ({ story }) => story.ours - story.theirs === 1,
} satisfies Party;
