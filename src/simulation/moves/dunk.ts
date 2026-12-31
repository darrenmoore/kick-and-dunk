import { cfg } from '../../content/config.ts';
import { headed } from '../aim.ts';
import { apart, nearestHoop } from './places.ts';
import { flyToRing, slamDown } from './ring.ts';
import type { Rule } from './rule.ts';

/** Metres. A ball that is further than this from over the ring is thrown instead. */
const BESIDE = 0.6;

/** Slam Dunk and Mega Dunk: flies to the hoop and puts it in from above, unless a keeper has jumped up there too. */
export const dunk: Rule = (stage) => {
  const { me, ball, numbers: { windUp, power }, take, throwIt, isKnockedOut, worked } = stage;
  const end = nearestHoop(stage);
  if (!ball || !end) return { isOver: () => true };
  const { hoop } = end;
  const { state: { position, velocity } } = me;
  const { ballThere, ballOver } = cfg('tricks.dunk');
  const { handHeight, handsAhead } = cfg('game.player');
  if (ball.state.held !== 'hands') take(ball, 'hands');

  const spot = flyToRing(me, end, windUp);
  let hasActed = false;

  return {
    act(command) {
      hasActed = true;
      velocity.x /= 5;
      velocity.z /= 5;
      const at = ball.state.position;
      if (isKnockedOut(ball, end)) return;
      if (at.y - hoop.y > 0.05 && apart(at, hoop) < BESIDE) slamDown(stage, ball, end, power);
      else throwIt(ball, command);
      worked();
    },
    steer: () => (hasActed ? undefined : 'fly'),
    place() {
      const { x, z } = headed(me.state.facing);
      const hand = { x: position.x + x * handsAhead, y: position.y + handHeight, z: position.z + z * handsAhead };
      // There before the end, or it lags behind her and misses.
      const share = Math.min(1, (me.doing?.time ?? 0) / (windUp * ballThere));
      const near = share * share;
      return { x: hand.x + (hoop.x - hand.x) * near, y: hand.y + (hoop.y + ballOver - hand.y) * near, z: hand.z + (hoop.z - hand.z) * near };
    },
    to: () => ({ x: spot.x, z: spot.z }),
    holdsBall: true,
    flying: () => true,
  };
};
