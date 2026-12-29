import { cfg } from '../../content/config.ts';
import { atGoal, headed, headingTo } from '../aim.ts';
import { lift } from '../player.ts';
import { lowBall } from './moments.ts';
import { nearestGoal, sideFor } from './places.ts';
import type { Rule } from './rule.ts';

/** Bicycle Kick: over backwards, and hard at the goal. */
export const volley: Rule = (stage) => {
  const { me, numbers: { reach, power }, take, send, worked } = stage;
  const ball = lowBall(stage, reach);
  const end = nearestGoal(stage);
  if (!ball || !end) return { isOver: () => true };
  const { position } = me.state;
  take(ball, 'feet');
  lift(me, cfg('tricks.low.lift'));
  const way = headingTo(position, { x: end.goal.x, z: 0 });
  me.lookAt = way;
  return {
    act(command) {
      send(ball, atGoal(ball.state.position, end, power, sideFor(stage, end, command)), 'kick');
      worked();
    },
    place() {
      const { footHeight, footAhead } = cfg('tricks.low');
      const { x, z } = headed(way);
      return { x: position.x + x * footAhead, y: position.y + footHeight, z: position.z + z * footAhead };
    },
    holdsBall: true,
  };
};
