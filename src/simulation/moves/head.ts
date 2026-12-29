import { cfg } from '../../content/config.ts';
import { atGoal, headingTo, hoopVelocity } from '../aim.ts';
import type { Ball } from '../ball.ts';
import { heading } from '../player.ts';
import { apart, headAt, nearestGoal, nearestHoop, sideFor } from './places.ts';
import type { Rule } from './rule.ts';

/** Header: jumps to meet a high ball by herself, and heads it at the hoop if that is near, or else at the goal. */
export const head: Rule = (stage) => {
  const { me, balls, canTake, ends, numbers: { reach, power }, random, send, worked } = stage;
  const { state: { position, velocity, id } } = me;
  const [found] = balls.flatMap((ball) => (canTake(ball) ? [{ ball, meets: headAt(stage, ball, reach) }] : []))
    .sort((one, two) => (one.meets?.seconds ?? Infinity) - (two.meets?.seconds ?? Infinity));
  if (!found?.meets) return { isOver: () => true };
  const { ball, meets: { at, seconds } } = found;
  const { height, gravity } = cfg('game.player');
  let hasHit = false;
  me.push = { x: 0, z: 0 };
  velocity.x = (at.x - position.x) / seconds;
  velocity.z = (at.z - position.z) / seconds;
  velocity.y = Math.max(0, (at.y - height - position.y) / seconds + (gravity * seconds) / 2);
  me.grounded = false;
  ball.onlyFor = { player: id, left: seconds + 0.1 };
  const goal = nearestGoal(stage);
  if (goal) me.lookAt = headingTo(position, { x: goal.goal.x, z: 0 });

  const isHers = ({ state: { position: place, held, live } }: Ball) => held === 'free' && live
    && Math.hypot(place.x - position.x, place.y - position.y - height, place.z - position.z) < cfg('tricks.head.missedBy');
  return {
    windUp: seconds,
    act(command) {
      hasHit = true;
      if (!isHers(ball)) return;
      const from = ball.state.position;
      const hoop = nearestHoop(stage);
      const arc = hoop && apart(from, hoop.hoop) < cfg('tricks.head.hoopWithin') ? hoopVelocity(from, heading(me, command), ends, random) : undefined;
      if (arc) {
        send(ball, arc, 'throw');
        // Or it would hit the ring from below.
        ball.rising = true;
      } else if (goal) send(ball, atGoal(from, goal, power, sideFor(stage, goal, command)), 'kick');
      worked();
    },
    steer: () => (hasHit ? undefined : 'fly'),
    flying: () => !hasHit,
  };
};
