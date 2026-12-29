import { cfg } from '../content/config.ts';
import { headingTo } from './aim.ts';
import type { End } from './arena_shape.ts';
import type { Ball } from './ball.ts';
import { begin, type Runner } from './player.ts';
import type { BallState, Vec3 } from './types.ts';

/** Where a loose ball will cross a line at this x, if it is on its way there. Bounces on the ground are left out. */
export function crossing({ position, velocity }: Pick<BallState, 'position' | 'velocity'>, x: number): (Vec3 & { seconds: number }) | undefined {
  const seconds = (x - position.x) / velocity.x;
  if (!(seconds >= 0) || seconds > 2) return undefined;
  const { gravity, radius } = cfg('game.ball');
  const y = position.y + velocity.y * seconds - (gravity * seconds * seconds) / 2;
  return { x, y: Math.max(radius, y), z: position.z + velocity.z * seconds, seconds };
}

/** Whether a loose ball is on its way into a goal. */
export function goingIn(ball: Pick<BallState, 'position' | 'velocity'>, { goal, direction }: End): boolean {
  const at = ball.velocity.x * direction > 1 ? crossing(ball, goal.x) : undefined;
  return at !== undefined && Math.abs(at.z) < goal.halfWidth && at.y < goal.height;
}

/** Whether a place is close enough to a goal for its keeper to use their hands. */
export function inArea({ x, z }: { x: number; z: number }, { goal }: End): boolean {
  const { areaLength, areaBeside } = cfg('game.keeper');
  return Math.abs(goal.x - x) < areaLength && Math.abs(z) < goal.halfWidth + areaBeside;
}

/** Whether a keeper's hands or body get to a ball. A dive reaches further, and so do arms and legs spread wide. */
export function keeperReaches({ position, action }: Runner['state'], { state: { position: ball }, timing }: Ball): boolean {
  const { reach, diveReach, spreadReach } = cfg('game.keeper');
  const highest = position.y + cfg('game.player.height');
  const y = Math.max(position.y, Math.min(highest, ball.y));
  const far = action === 'dive' ? diveReach : action === 'spread' ? spreadReach : reach;
  return Math.hypot(ball.x - position.x, ball.y - y, ball.z - position.z) < far * (timing === 'perfect' ? cfg('game.shot.best.reach') : 1);
}

/**
 * Whether a ball that a keeper reaches goes between their legs. Always if they have spread them, and now and then if they only
 * stand there, for a low one from near by that comes straight at them. `luck` is thrown once for each shot.
 */
export function throughLegs({ position, action }: Runner['state'], { state: { position: { x, y, z } }, from, luck }: Ball): boolean {
  const { wide, high, standing, low, chance, within } = cfg('game.keeper.legs');
  const beside = Math.abs(z - position.z);
  if (action === 'spread') return y < position.y + high && beside < wide;
  return action === 'run' && luck < chance && Math.hypot(from.x - x, from.z - z) < within && y < position.y + low && beside < standing;
}

/** The shot that is on its way past a keeper, if there is one. */
function shotComing({ state: { position } }: Runner, balls: readonly Ball[], end: End) {
  return balls.map(({ state }) => state)
    .filter((ball) => ball.held === 'free' && ball.live && ball.velocity.x * end.direction > 1)
    .flatMap((ball) => crossing(ball, position.x) ?? [])
    // A ball higher than the bar is on its way to the hoop, which takes a jump.
    .filter(({ y, z }) => y < end.goal.height && Math.abs(z) < end.goal.halfWidth + cfg('game.keeper.areaBeside'))
    .sort((one, two) => one.seconds - two.seconds)[0];
}

/**
 * Throws themselves sideways: the way they steer, or else to where the ball will come past. The wrong way is their own mistake.
 * While somebody is about to shoot they may go before the ball does. False if there is nothing to dive for.
 */
export function dive(runner: Runner, balls: readonly Ball[], end: End, steer: number, aboutToShoot: boolean): boolean {
  const { state: { position, velocity } } = runner;
  const coming = shotComing(runner, balls, end);
  const wanted = Math.abs(steer) > 0.5 ? Math.sign(steer) : 0;
  if (!coming && !(aboutToShoot && wanted)) return false;
  const { gravity, handHeight, jumpHeight, radius } = cfg('game.player');
  const { diveSpeed, diveBlind, mistakeSeconds } = cfg('game.keeper');
  const right = coming ? Math.sign(coming.z - position.z) || 1 : 0;
  const side = wanted || right;
  begin(runner, 'dive');
  if (side !== right) runner.mistake = { how: coming ? 'wrong-way' : 'early', left: mistakeSeconds };
  runner.lunge = { x: 0, z: side };
  const inGoal = end.goal.halfWidth - radius;
  runner.diveTo = coming && side === right ? coming.z : Math.max(-inGoal, Math.min(inGoal, position.z + side * diveBlind));
  runner.push = { x: 0, z: side * diveSpeed };
  velocity.z += runner.push.z;
  const up = coming && side === right ? coming.y - handHeight : 0;
  velocity.y = Math.sqrt(2 * gravity * Math.max(0.1, Math.min(jumpHeight, up)));
  runner.grounded = false;
  runner.lookAt = headingTo(position, { x: position.x - end.direction, z: position.z });
  return true;
}

/** Arms and legs out, standing still: wide, but with a gap in the middle. Pressing again changes nothing. False if there is nothing to do it for. */
export function spread(runner: Runner, balls: readonly Ball[], end: End, aboutToShoot: boolean): boolean {
  if (runner.state.action === 'spread') return true;
  if (!aboutToShoot && !shotComing(runner, balls, end)) return false;
  begin(runner, 'spread');
  return true;
}

/** Ends the rush once they are there, or an early dive would carry them right past the ball. */
export function stopDive({ state: { position }, lunge, diveTo, push }: Runner): void {
  if (!lunge || (diveTo - position.z) * lunge.z > 0) return;
  lunge.z = 0;
  push.z = 0;
}

/** Knocks a hard shot away from the goal, to the side it was already going. A wild one is punched up high. */
export function parry({ state: { position, velocity }, timing }: Ball, { direction }: End): void {
  const { parrySpeed, parryUp, punchUp } = cfg('game.keeper');
  const side = Math.sign(position.z) || 1;
  Object.assign(velocity, { x: -direction * parrySpeed * 0.6, y: timing === 'wild' ? punchUp : parryUp, z: side * parrySpeed * 0.8 });
}

/** A hard shot comes back off the bar up in the air, where somebody can get to it with their head. */
export function offTheBar({ state: { position, velocity } }: Ball, { goal, direction }: End): void {
  const { back, up } = cfg('game.shot.offTheBar');
  // Not off a post, and not off the underside on its way in.
  const isBack = velocity.x * direction < 0 && (goal.x - position.x) * direction > 0;
  if (!isBack || position.y < goal.height - cfg('game.ball.radius')) return;
  velocity.x = -direction * Math.max(back, -velocity.x * direction);
  velocity.y = Math.max(up, velocity.y);
}
