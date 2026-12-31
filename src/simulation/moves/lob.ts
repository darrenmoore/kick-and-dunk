import { cfg } from '../../content/config.ts';
import { friendAtHoop } from './moments.ts';
import { nearestHoop } from './places.ts';
import type { Rule } from './rule.ts';

/** Alley-oop: throws it up over the ring, where a friend jumps up and slams it in. */
export const lob: Rule = (stage) => {
  const { ball, numbers: { reach }, send, joins } = stage;
  const [end, mate] = [nearestHoop(stage), friendAtHoop(stage, reach)];
  if (!ball || !end || !mate) return { isOver: () => true };
  return {
    act() {
      const { seconds, finish } = cfg('tricks.lob');
      const { gravity } = cfg('game.ball');
      const from = ball.state.position;
      const { x, y, z } = end.hoop;
      send(ball, { x: (x - from.x) / seconds, y: (y + cfg('tricks.dunk.ballOver') - from.y) / seconds + (gravity * seconds) / 2, z: (z - from.z) / seconds }, 'pass');
      ball.rising = true;
      ball.onlyFor = { player: mate.state.id, left: seconds + 0.1 };
      joins(mate, finish);
    },
    holdsBall: true,
  };
};
