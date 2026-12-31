import { cfg } from '../../content/config.ts';
import { headed } from '../aim.ts';
import { heading } from '../player.ts';
import type { Rule } from './rule.ts';

/** Fake Shot: swings at the ball, does not kick it, and bursts away with it. */
export const fake: Rule = ({ me, numbers: { windUp, recovery, speed }, worked }) => {
  me.ignoresShoot = true;
  me.safe = Math.max(me.safe, windUp + recovery + cfg('tricks.fake.safeAfter'));
  let hasActed = false;
  return {
    act() {
      hasActed = true;
      worked();
    },
    steer(command) {
      if (!hasActed) return undefined;
      const { x, z } = headed(heading(me, command));
      const { ahead } = cfg('tricks.fake');
      return { to: { x: me.state.position.x + x * ahead, z: me.state.position.z + z * ahead }, speed };
    },
    isOver: () => me.state.ball === null,
    holdsBall: true,
  };
};
