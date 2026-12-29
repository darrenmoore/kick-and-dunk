import { lift } from '../player.ts';
import type { Rule } from './rule.ts';

/** Jump Shot: a throw at the hoop from up in the air. `power` is how many metres up. */
export const jumpShot: Rule = ({ me, ball, numbers: { power }, throwIt }) => {
  lift(me, power);
  return {
    act: (command) => void (ball && throwIt(ball, command)),
    holdsBall: true,
  };
};
