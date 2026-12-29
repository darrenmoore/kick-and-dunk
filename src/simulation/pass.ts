import { cfg } from '../content/config.ts';
import { headed } from './aim.ts';
import type { Point } from './arena_shape.ts';
import { type Ball, moveBall, newBall } from './ball.ts';
import type { BallState, PlayerState, Vec3 } from './types.ts';
import { isFar, type World } from './world.ts';

/** Degrees between two ways that are tried. */
const LEAN_STEP = 10;

/**
 * How to play a ball off a wall so that it comes back to her, or nothing if no wall close by sends it back. It may lean
 * from the way she faces: with the arrow keys that is often half-way along the wall, and the ball would be gone.
 */
export function wallPass(world: World, ball: Ball, way: number, her: PlayerState): Vec3 | undefined {
  const { near, within, lean, up } = cfg('game.wallPass');
  const { passSpeed } = cfg('game.ball');
  const { position } = ball.state;
  // This is asked for every picture, and most of the arena is too far away to matter.
  const closeBy = { ...world, forBalls: world.forBalls.filter((solid) => !isFar(solid, position, near * 2)) };
  if (!closeBy.forBalls.some((solid) => solid.part === 'wall' && !isFar(solid, position, near))) return undefined;
  let best: Vec3 | undefined;
  let least: number = within;
  for (let off = -lean; off <= lean; off += LEAN_STEP) {
    const { x, z } = headed(way + (off * Math.PI) / 180);
    const velocity = { x: x * passSpeed, y: ball.state.held === 'hands' ? up : 0, z: z * passSpeed };
    const miss = missesBy(closeBy, position, velocity, her);
    if (miss >= least) continue;
    least = miss;
    best = velocity;
  }
  return best;
}

/**
 * Turns a ball on its way back from the wall towards her. She may stop, turn or run away after she pressed, most of all if that
 * was a mistake, so it goes to where she is on her way to now, and a little faster than she does. False once it is with her.
 */
export function bringBack({ position, velocity }: BallState, her: PlayerState): boolean {
  const { lead, catchUp } = cfg('game.wallPass');
  const rolling = Math.hypot(velocity.x, velocity.z);
  const speed = Math.max(rolling, Math.hypot(her.velocity.x, her.velocity.z) + catchUp);
  const away = Math.hypot(her.position.x - position.x, her.position.z - position.z);
  if (away < cfg('game.player.gatherReach') / 2 || rolling < cfg('game.ball.restSpeed')) return false;
  // Only part of the way she is running, or it would go behind a wall that is about to stop her.
  const seconds = (away / speed) * lead;
  const x = her.position.x + her.velocity.x * seconds - position.x;
  const z = her.position.z + her.velocity.z * seconds - position.z;
  const length = Math.hypot(x, z);
  if (length === 0) return false;
  velocity.x = (x / length) * speed;
  velocity.z = (z / length) * speed;
  return true;
}

/**
 * How far from her a ball sent off like this comes back off a wall by itself, if she goes on beside the wall or stands still as
 * she does now. The less, the less `bringBack` has to turn it. Infinity if it does not come back to where she can take it, or would
 * go past her if she just runs on. It rolls and bounces a copy of the ball, so it is right for any wall and floor.
 */
function missesBy(world: World, from: Vec3, velocity: Vec3, her: PlayerState): number {
  const dt = 1 / cfg('game.simulation.stepsPerSecond');
  const copy = newBall(0, from);
  const { state: ball } = copy;
  Object.assign(ball.velocity, velocity);
  /** Straight out from the wall, once it has hit one. */
  let out: Point | undefined;
  /** Whether it has come back as far as she would be by then, running straight on. */
  let hasPassed = false;
  const { gatherHeight } = cfg('game.player');
  for (let seconds = dt; Math.hypot(ball.velocity.x, ball.velocity.z) > cfg('game.ball.restSpeed'); seconds += dt) {
    const before = { x: ball.velocity.x, z: ball.velocity.z };
    const hits: string[] = [];
    if (moveBall(copy, world, dt, ({ solid: { part } }) => void (part === 'floor' || hits.push(part)))) return Infinity;
    if (!out) {
      if (Math.hypot(ball.position.x - from.x, ball.position.z - from.z) > cfg('game.wallPass.near')) return Infinity;
      if (!hits.length) continue;
      // Off a post, the hoop or the net it could go anywhere.
      if (hits[0] !== 'wall') return Infinity;
      const turned = { x: ball.velocity.x - before.x, z: ball.velocity.z - before.z };
      const size = Math.hypot(turned.x, turned.z) || 1;
      out = { x: turned.x / size, z: turned.z / size };
    } else if (hits.length) return Infinity;
    const [x, z] = [ball.position.x - her.position.x, ball.position.z - her.position.z];
    const on = { x: x - her.velocity.x * seconds, z: z - her.velocity.z * seconds };
    if (!hasPassed && on.x * out.x + on.z * out.z >= 0) {
      hasPassed = true;
      if (Math.abs(on.z * out.x - on.x * out.z) >= cfg('game.player.gatherReach')) return Infinity;
    }
    if (x * out.x + z * out.z < 0) continue;
    // Thrown at the wall in a jump, it can come back over her head.
    if (ball.position.y > gatherHeight) return Infinity;
    // Both seen along the wall.
    return Math.abs(z * out.x - x * out.z - (her.velocity.z * out.x - her.velocity.x * out.z) * seconds);
  }
  return Infinity;
}
