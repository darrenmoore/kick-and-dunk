import { cfg } from '../content/config.ts';
import type { Ball } from './ball.ts';
import type { Runner } from './player.ts';

/**
 * Whether a shot is too hard for somebody in the way to take at their feet: one let go at the best moment, or held too long, while it is
 * still fast. Keepers by their own goal have hands, and are not asked.
 */
export function isTooHard({ timing, state: { velocity, lastTouch } }: Ball, { state: { id } }: Runner): boolean {
  return timing !== null && lastTouch !== id && Math.hypot(velocity.x, velocity.z) > cfg('game.shot.bowlsOver.from');
}

/** Whoever it hits falls over. One at the best moment just goes on, and a wild one comes off them high in the air, for anybody. */
export function bowlOver(ball: Ball, runner: Runner): void {
  const { back, up, reachableAfter } = cfg('game.shot.bowlsOver');
  // Before it has gone past, they are on their feet again.
  ball.letGo = { player: runner.state.id, left: cfg('game.player.actionSeconds.stumble') };
  if (ball.timing !== 'wild') return;
  const { velocity } = ball.state;
  Object.assign(velocity, { x: -velocity.x * back, y: up, z: velocity.z * back });
  // Or it would be at the feet of whoever shot it before it is up.
  ball.outOfReach = reachableAfter;
  ball.timing = null;
  ball.shot = false;
}
