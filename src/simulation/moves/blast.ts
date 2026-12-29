import { atGoal, headingTo } from '../aim.ts';
import { nearestGoal, sideFor } from './places.ts';
import type { Rule } from './rule.ts';

/** Rocket Kick: stands still, winds up, and nobody can stop it. */
export const blast: Rule = (stage) => {
  const { me, ball, numbers: { power }, send, worked } = stage;
  const end = nearestGoal(stage);
  if (!ball || !end) return { isOver: () => true };
  const { position } = me.state;
  me.lookAt = headingTo(position, { x: end.goal.x, z: 0 });
  return {
    act(command) {
      send(ball, atGoal(ball.state.position, end, power, sideFor(stage, end, command)), 'kick');
      // As long as it takes from the other end of any pitch.
      ball.outOfReach = 1;
      worked();
    },
    steer: () => ({ to: { ...position }, speed: 0 }),
    holdsBall: true,
  };
};
