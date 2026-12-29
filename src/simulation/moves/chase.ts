import { cfg } from '../../content/config.ts';
import type { Point } from '../arena_shape.ts';
import type { Ball } from '../ball.ts';
import { foresee, meet } from '../foresee.ts';
import type { Stage, Steer } from './rule.ts';

/** Steps. Looking ahead takes time, and nothing much changes in between. */
const LOOKS_EVERY = 6;

/** Runs to where a loose ball will be, not to where it is. `wait` is for how many seconds she leaves it alone. */
export function createChase({ me, world, numbers }: Stage, ball: Ball, wait = () => (ball.letGo?.player === me.state.id ? ball.letGo.left : 0)) {
  let to: Point | null = null;
  let steps = 0;
  return {
    to: () => to,
    steer(): Steer {
      if (steps++ % LOOKS_EVERY === 0) {
        const at = meet(foresee(ball, world, cfg('tricks.longestSeconds')), me.state.position, numbers.speed, wait());
        to = at ? { x: at.x, z: at.z } : null;
      }
      return to ? { to, speed: numbers.speed } : undefined;
    },
  };
}
