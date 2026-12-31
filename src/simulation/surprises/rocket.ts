import { cfg } from '../../content/config.ts';
import type { Look, Surprise } from './rule.ts';

const canCatchUp = ({ behind, mostPoints }: Look) => behind !== undefined && behind.by <= mostPoints;

/** Last-chance rocket: in the last seconds the team that is behind has a full Hype bar, if one score can save it. */
export const rocket: Surprise = {
  gives: 'hype',
  onTop: true,
  comingSeconds: () => cfg('surprises.rocket.comingSeconds'),
  seconds: () => cfg('surprises.rocket.seconds'),
  fits(look) {
    const { last, least } = cfg('surprises.rocket');
    return look.left !== undefined && look.left <= last && look.left >= least && canCatchUp(look) && (look.state.hype[look.behind?.team ?? '']?.full ?? 1) < 1;
  },
  mayBegin: canCatchUp,
  taken: ({ behind }) => behind && { team: behind.team },
};
