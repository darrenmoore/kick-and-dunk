import { cfg } from '../../content/config.ts';
import { headed, headingTo } from '../aim.ts';
import { apart, nearestHoop, wayTo } from './places.ts';
import type { Rule } from './rule.ts';

/** Metres. A ball that is further than this from over the ring is thrown instead. */
const BESIDE = 0.6;

/** Slam Dunk and Mega Dunk: flies to the hoop and puts it in from above, unless a keeper has jumped up there too. */
export const dunk: Rule = (stage) => {
  const { me, ball, numbers: { windUp, power }, take, send, throwIt, isKnockedOut, worked } = stage;
  const end = nearestHoop(stage);
  if (!ball || !end) return { isOver: () => true };
  const { hoop, board } = end;
  const { state: { position, velocity } } = me;
  const { beforeRing, feetUnderRing, ballThere, ballOver } = cfg('tricks.dunk');
  const { gravity, handHeight, handsAhead } = cfg('game.player');
  if (ball.state.held !== 'hands') take(ball, 'hands');

  // She arrives in front of the ring, on the side that has no board.
  const awayFromBoard = wayTo({ x: (board.a.x + board.b.x) / 2, z: (board.a.z + board.b.z) / 2 }, hoop);
  let out = apart(position, hoop) > 0.2 ? wayTo(hoop, position) : awayFromBoard;
  if (out.x * awayFromBoard.x + out.z * awayFromBoard.z < 0.3) out = awayFromBoard;
  const spot = { x: hoop.x + out.x * beforeRing, y: Math.max(0.3, hoop.y - feetUnderRing), z: hoop.z + out.z * beforeRing };
  me.push = { x: 0, z: 0 };
  velocity.x = (spot.x - position.x) / windUp;
  velocity.z = (spot.z - position.z) / windUp;
  velocity.y = (spot.y - position.y) / windUp + (gravity * windUp) / 2;
  me.grounded = false;
  me.lookAt = headingTo(spot, hoop);
  let hasActed = false;

  return {
    act(command) {
      hasActed = true;
      velocity.x /= 5;
      velocity.z /= 5;
      const at = ball.state.position;
      const above = at.y - hoop.y;
      if (isKnockedOut(ball, end)) return;
      // Exactly through the middle of the ring, however the ball lies above it.
      if (above > 0.05 && apart(at, hoop) < BESIDE) {
        send(ball, { x: ((hoop.x - at.x) * power) / above, y: -power, z: ((hoop.z - at.z) * power) / above }, 'throw');
        // A keeper who comes a moment too late must not pick it out of the ring.
        ball.outOfReach = 0.2;
      } else throwIt(ball, command);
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
