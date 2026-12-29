import { cfg } from '../../content/config.ts';
import { headed } from '../aim.ts';
import type { Ball } from '../ball.ts';
import type { Runner } from '../player.ts';
import type { MatchEvent } from '../types.ts';

/**
 * Whoever runs or jumps into a high ball without pressing anything knocks it on with their body, the way they face. Not what a friend has
 * just thrown to them, or their own keeper's throws would bounce off their heads.
 */
export function knockOn(runners: readonly Runner[], ball: Ball, canTake: (ball: Ball, runner: Runner) => boolean): MatchEvent[] {
  const { reach, from, height, speed, ofHers, up, seconds } = cfg('tricks.knock');
  const { position: at, velocity } = ball.state;
  const teamOf = (id: string | null) => runners.find(({ state }) => state.id === id)?.state.team;
  const isFriends = ({ state: { id, team } }: Runner) => ball.state.lastTouch !== id && teamOf(ball.state.lastTouch) === team && !ball.offWall;
  const runner = runners.find((one) => {
    const { state: { position, move, action, ball: has } } = one;
    return has === null && move === null && action !== 'stumble' && !one.catching && at.y > position.y + from
      && Math.hypot(at.x - position.x, at.y - position.y - height, at.z - position.z) < reach
      // Not one that is already on its way up from their head.
      && velocity.y < up / 2 && canTake(ball, one) && !isFriends(one);
  });
  if (!runner) return [];
  const { state: { id, facing, velocity: running } } = runner;
  const { x, z } = headed(facing);
  const fast = speed + ofHers * Math.hypot(running.x, running.z);
  ball.state.velocity = { x: x * fast, y: up, z: z * fast };
  ball.state.lastTouch = id;
  ball.letGo = { player: id, left: seconds };
  Object.assign(ball, { shot: true, from: { ...at }, timing: null, wallPass: null, offWall: false, move: null });
  return [{ type: 'knock', player: id, ball: ball.state.id, at: { ...at } }];
}
