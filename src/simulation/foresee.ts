import { cfg } from '../content/config.ts';
import type { Point } from './arena_shape.ts';
import { type Ball, moveBall } from './ball.ts';
import type { Vec3 } from './types.ts';
import type { World } from './world.ts';

/** Share of a second she needs to get going. */
const STARTS = 0.08;
/** She has it a little before she is right at it. */
const REACHES = 0.6;

/**
 * Where a loose ball will be after each of the next steps. It moves a copy with the real rules, so it is right for every wall, post and
 * floor. Only a boost pad, a player or a ball that is brought back to her is a surprise. Ends early if it goes in.
 */
export function foresee(ball: Ball, world: World, seconds: number): Vec3[] {
  const dt = 1 / cfg('game.simulation.stepsPerSecond');
  const copy: Ball = { ...ball, state: structuredClone(ball.state), nearMiss: null };
  const path: Vec3[] = [];
  for (let time = 0; time < seconds; time += dt) {
    if (moveBall(copy, world, dt, () => {})) break;
    path.push({ ...copy.state.position });
  }
  return path;
}

/** The first place on a path where somebody this fast can take the ball, which is no higher than `height` then. If there is none, where it ends. */
export function meet(path: readonly Vec3[], from: Point, speed: number, notBefore = 0, height: number = cfg('game.player.gatherHeight')): (Vec3 & { seconds: number }) | undefined {
  const dt = 1 / cfg('game.simulation.stepsPerSecond');
  const { gatherReach } = cfg('game.player');
  const found = path.findIndex(({ x, y, z }, i) => {
    const seconds = (i + 1) * dt;
    return seconds >= notBefore && y < height && Math.hypot(x - from.x, z - from.z) - REACHES * gatherReach < (seconds - STARTS) * speed;
  });
  const i = found < 0 ? path.length - 1 : found;
  const at = path[i];
  return at && { ...at, seconds: (i + 1) * dt };
}
