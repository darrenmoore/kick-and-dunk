import { cfg } from '../content/config.ts';
import type { End } from './arena_shape.ts';
import type { Ball, Hit } from './ball.ts';
import type { MatchEvent, MatchSetup } from './types.ts';

type ScoreEvent = Extract<MatchEvent, { type: 'goal' | 'hoop' }>;

/** A goal or hoop, for whoever scores in that end. The ball is out of play until it is put back. */
export function score(ball: Ball, end: End, into: 'goal' | 'hoop', { attacks, points }: MatchSetup): ScoreEvent | undefined {
  ball.state.live = false;
  ball.nearMiss = null;
  ball.shot = false;
  ball.back = cfg('game.ball.backSeconds');
  const { position, velocity, lastTouch, id } = ball.state;
  if (into === 'hoop') {
    // Falls through the net, not out of the side of it.
    velocity.x *= cfg('game.ball.netKeeps');
    velocity.z *= cfg('game.ball.netKeeps');
  }
  const long = into === 'hoop'
    && Math.hypot(ball.from.x - end.hoop.x, ball.from.z - end.hoop.z) > cfg('game.aim.longHoopDistance');
  const worth = into === 'goal' ? points.goal : long ? points.longHoop : points.hoop;
  const team = Object.keys(attacks).find((name) => attacks[name]?.includes(end.side));
  return team === undefined ? undefined
    : { type: into, side: end.side, team, player: lastTouch, points: worth, long, ball: id, at: { ...position } };
}

/** Off the post, off the rim or just over the bar. It is only a miss if it does not go in after all. */
export function watchForNearMiss(ball: Ball, { solid: { part, end }, at }: Hit): void {
  const { seconds, overBar } = cfg('game.ball.nearMiss');
  const nearly = part === 'post' || part === 'rim' || (part === 'above' && end && at.y < end.above.bottom + overBar);
  if (ball.shot && nearly && end) ball.nearMiss = { side: end.side, left: seconds };
}
