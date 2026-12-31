import { cfg } from '../../content/config.ts';
import { ownThrow } from './moments.ts';
import { apart, nearestHoop, overRing } from './places.ts';
import { flyToRing, slamDown } from './ring.ts';
import type { Rule } from './rule.ts';

/** Flies up to a ball that is in the air by the hoop and slams it in: her own throw that would have missed, or one that a friend threw up for her. */
export const slamIn: Rule = (stage) => {
  const { me, balls, numbers: { power }, isKnockedOut, worked } = stage;
  const end = nearestHoop(stage);
  const { id } = me.state;
  const isForHer = balls.find(({ onlyFor }) => onlyFor?.player === id);
  const ball = isForHer ?? ownThrow(stage);
  const meets = end && ball ? overRing(stage, ball, end, !isForHer) : undefined;
  if (!end || !ball || !meets) return { isOver: () => true };
  ball.onlyFor = { player: id, left: meets.seconds + 0.1 };
  const spot = flyToRing(me, end, meets.seconds);
  let hasActed = false;
  return {
    windUp: meets.seconds,
    meetsBall: true,
    act() {
      hasActed = true;
      me.state.velocity.x /= 5;
      me.state.velocity.z /= 5;
      const { held, live, position } = ball.state;
      const { x, y, z } = end.hoop;
      if (held !== 'free' || !live || apart(position, end.hoop) > cfg('tricks.slamBack.beside') || isKnockedOut(ball, end)) return;
      ball.state.position = { x, y: y + cfg('tricks.dunk.ballOver'), z };
      slamDown(stage, ball, end, power);
      worked();
    },
    steer: () => (hasActed ? undefined : 'fly'),
    to: () => ({ x: spot.x, z: spot.z }),
    flying: () => true,
  };
};
