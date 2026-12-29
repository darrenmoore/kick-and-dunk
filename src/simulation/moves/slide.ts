import { heading } from '../player.ts';
import { lunge } from '../tackle.ts';
import type { Rule } from './rule.ts';

/** Sliding tackle: a tackle from further away. Whether it gets there is worked out where all tackles are. */
export const slide: Rule = ({ me, command, foes, numbers: { power, reach } }) => {
  lunge(me, heading(me, command), foes.filter(({ state }) => state.ball !== null), { speed: power, helpDistance: reach });
  return { tackles: true, isOver: () => !me.tackling };
};
