import { cfg } from '../../content/config.ts';
import type { Look, Surprise } from './rule.ts';

/** The ball and everybody but the keepers, so that nobody is at a hoop already. */
function isInTheMiddle({ state: { players, balls }, arena }: Look): boolean {
  const most = arena.pitch.length * cfg('surprises.goldenHoops.middle');
  return [...players.filter(({ role }) => role !== 'keeper'), ...balls].every(({ position: { x } }) => Math.abs(x) < most);
}

/** Golden hoops: nobody has scored for a while. The first to throw it in theirs has a full Hype bar. What a hoop counts stays the same. */
export const goldenHoops: Surprise = {
  gives: 'hype',
  forAll: true,
  staysAfterScore: true,
  use: 'hoop',
  comingSeconds: () => cfg('surprises.goldenHoops.comingSeconds'),
  seconds: () => cfg('surprises.goldenHoops.seconds'),
  fits: (look) => look.quiet >= cfg('surprises.goldenHoops.quietSeconds') && isInTheMiddle(look),
  // They run on while it is coming.
  mayBegin: isInTheMiddle,
  taken(_look, events) {
    const hoop = events.find((event) => event.type === 'hoop');
    return hoop && 'team' in hoop && hoop.team !== undefined ? { team: hoop.team } : undefined;
  },
};
