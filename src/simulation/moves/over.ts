import { cfg } from '../../content/config.ts';
import { createChase } from './chase.ts';
import { inTheWay, landing } from './places.ts';
import type { Rule } from './rule.ts';

/** Rainbow Flick: over their head and into her own hands behind them. Nobody else can take it on the way. */
export const over: Rule = (stage) => {
  const { me, ball, numbers: { power, reach, recovery }, send, worked } = stage;
  const them = inTheWay(stage, reach);
  const at = them && landing(stage, them);
  if (!ball || !at) return { isOver: () => true };
  /** Until she takes it with her hands. Not on its way up, right in front of her. */
  let wait = 0;
  const chase = createChase(stage, ball, () => wait);
  return {
    act() {
      const { letGo, headsAfter, defenderWaits } = cfg('tricks.flick');
      const { position: from } = ball.state;
      const seconds = (2 * power) / cfg('game.ball.gravity');
      send(ball, { x: (at.x - from.x) / seconds, y: power, z: (at.z - from.z) / seconds }, 'pass');
      ball.shot = false;
      wait = seconds / 2 + letGo;
      // From here on she may head it: over their head, and in.
      ball.letGo = { player: me.state.id, left: headsAfter };
      ball.onlyFor = { player: me.state.id, left: recovery };
      them.tackleWait = Math.max(them.tackleWait, defenderWaits);
    },
    steer(_, dt) {
      wait = Math.max(0, wait - dt);
      me.catching = wait <= 0;
      return ball.state.held === 'free' ? chase.steer() : undefined;
    },
    goesInto: worked,
    isOver() {
      if (me.state.ball === ball.state.id) {
        worked();
        // Time to look where she is.
        me.safe = Math.max(me.safe, cfg('tricks.flick.safeAfter'));
      }
      return ball.state.held !== 'free' || !ball.state.live;
    },
    to: chase.to,
    through: true,
  };
};
