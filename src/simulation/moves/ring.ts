import { cfg } from '../../content/config.ts';
import { headingTo } from '../aim.ts';
import type { End } from '../arena_shape.ts';
import type { Ball } from '../ball.ts';
import type { Runner } from '../player.ts';
import type { Vec3 } from '../types.ts';
import { apart, wayTo } from './places.ts';
import type { Stage } from './rule.ts';

/** Sends her up to the ring, to be there after so many seconds. She arrives in front of it, on the side that has no board. */
export function flyToRing(me: Runner, { hoop, board }: End, seconds: number): Vec3 {
  const { state: { position, velocity } } = me;
  const { beforeRing, feetUnderRing } = cfg('tricks.dunk');
  const awayFromBoard = wayTo({ x: (board.a.x + board.b.x) / 2, z: (board.a.z + board.b.z) / 2 }, hoop);
  let out = apart(position, hoop) > 0.2 ? wayTo(hoop, position) : awayFromBoard;
  if (out.x * awayFromBoard.x + out.z * awayFromBoard.z < 0.3) out = awayFromBoard;
  const spot = { x: hoop.x + out.x * beforeRing, y: Math.max(0.3, hoop.y - feetUnderRing), z: hoop.z + out.z * beforeRing };
  me.push = { x: 0, z: 0 };
  velocity.x = (spot.x - position.x) / seconds;
  velocity.z = (spot.z - position.z) / seconds;
  velocity.y = (spot.y - position.y) / seconds + (cfg('game.player.gravity') * seconds) / 2;
  me.grounded = false;
  me.lookAt = headingTo(spot, hoop);
  return spot;
}

/** Exactly through the middle of the ring, however the ball lies above it. */
export function slamDown({ send }: Stage, ball: Ball, { hoop }: End, power: number): void {
  const at = ball.state.position;
  const above = at.y - hoop.y;
  send(ball, { x: ((hoop.x - at.x) * power) / above, y: -power, z: ((hoop.z - at.z) * power) / above }, 'throw');
  // A keeper who comes a moment too late must not pick it out of the ring.
  ball.outOfReach = 0.2;
}
