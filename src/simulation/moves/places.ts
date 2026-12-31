import { cfg } from '../../content/config.ts';
import { headed, headingTo, turnBetween } from '../aim.ts';
import { type End, insideWalls, type Point } from '../arena_shape.ts';
import { type Ball, isCaughtBy } from '../ball.ts';
import { foresee } from '../foresee.ts';
import { heading, type Runner } from '../player.ts';
import type { Command, Vec3 } from '../types.ts';
import type { Look } from './rule.ts';

/** What moments and rules both ask, so that a hint is true. */

export const apart = (one: Point, two: Point) => Math.hypot(one.x - two.x, one.z - two.z);

/** Whether somebody is that way, give or take so many degrees. */
export const isThatWay = ({ me, command }: Pick<Look, 'me' | 'command'>, to: Point, degrees: number) =>
  Math.abs(turnBetween(heading(me, command), headingTo(me.state.position, to))) < (degrees * Math.PI) / 180;

const nearestTo = <T>(from: Point, all: readonly T[], at: (each: T) => Point): T | undefined =>
  all.reduce<T | undefined>((best, each) => (best && apart(at(best), from) <= apart(at(each), from) ? best : each), undefined);

/** The nearest opponent in front of her who is on their feet. */
export function inTheWay(look: Look, reach: number): Runner | undefined {
  const { position } = look.me.state;
  const near = look.foes.filter(({ state }) => state.action !== 'stumble' && apart(state.position, position) < reach && isThatWay(look, state.position, cfg('tricks.inTheWayDegrees')));
  return nearestTo(position, near, ({ state }) => state.position);
}

/** The way from one to the other, 1 long. */
export function wayTo(from: Point, to: Point): Point {
  const away = apart(from, to);
  return away > 0 ? { x: (to.x - from.x) / away, z: (to.z - from.z) / away } : headed(0);
}

/** Behind an opponent, where a flick over them comes down. Nothing if that is not on the pitch: inside a goal is not. */
export function landing({ me, world }: Look, { state: { position: them } }: Runner): Point | undefined {
  const { past, inside } = cfg('tricks.flick');
  const way = wayTo(me.state.position, them);
  const at = { x: them.x + way.x * past, z: them.z + way.z * past };
  const line = world.shape.ends[1].goal.x - inside;
  // All round it too, or it would land against a wall.
  const isFree = [[inside, 0], [-inside, 0], [0, inside], [0, -inside]].every(([x = 0, z = 0]) => insideWalls(world.shape.walls, { x: at.x + x, z: at.z + z }));
  return isFree && Math.abs(at.x) < line ? at : undefined;
}

export const nearestHoop = ({ me, ends }: Look): End | undefined => nearestTo(me.state.position, ends, ({ hoop }) => hoop);
export const nearestGoal = ({ me, ends }: Look): End | undefined => nearestTo(me.state.position, ends, ({ goal }) => ({ x: goal.x, z: 0 }));
export const toGoal = ({ me }: Look, { goal }: End) => apart(me.state.position, { x: goal.x, z: 0 });

/** Where she can get her head to a loose ball in time, and in how many seconds. The place that is the easiest to get to and the highest. */
export function headAt(look: Look, ball: Ball, reach: number): { at: Vec3; seconds: number } | undefined {
  const { me: { state: { id, position } }, pathOf } = look;
  if (isCaughtBy(ball, id)) return undefined;
  const { soonest, latest, bouncesUnder, quickness, stepAside } = cfg('tricks.head');
  const { height, jumpHeight, gravity } = cfg('game.player');
  const { position: at, velocity } = ball.state;
  // Most balls never get that high, or are too far away, and this is asked at every step.
  const highest = at.y + (velocity.y * velocity.y) / (2 * cfg('game.ball.gravity'));
  if (highest < bouncesUnder || apart(at, position) > reach + Math.hypot(velocity.x, velocity.z) * latest) return undefined;
  const perSecond = cfg('game.simulation.stepsPerSecond');
  const up = Math.sqrt(2 * gravity * jumpHeight);
  let best: { at: Vec3; seconds: number } | undefined;
  let least = Infinity;
  pathOf(ball).forEach((place, i) => {
    const seconds = (i + 1) / perSecond;
    if (seconds < soonest || seconds > latest || place.y < bouncesUnder) return;
    const jumped = seconds * gravity > up ? jumpHeight : up * seconds - (gravity * seconds * seconds) / 2;
    if (place.y < position.y + height * 0.95 || place.y > position.y + height + jumped) return;
    const away = apart(place, position);
    const score = away - 0.5 * place.y;
    if (away > Math.min(reach, stepAside + quickness * seconds) || score >= least) return;
    least = score;
    best = { at: place, seconds };
  });
  return best;
}

/** The side of the goal she steers to, or else away from its keeper: -1 or 1. */
export function sideFor({ foes, me }: Look, { goal }: End, { move }: Command): number {
  if (Math.abs(move.z) > 0.3) return Math.sign(move.z);
  const keeper = foes.find(({ state: { role, position } }) => role === 'keeper' && Math.abs(position.x - goal.x) < cfg('game.keeper.areaLength'));
  return -Math.sign(keeper?.state.position.z || me.state.position.z) || 1;
}

/**
 * When a ball in the air is nearest to being over the ring, if that is near enough to slam it in, and she can be there by then. With `misses`
 * only for one that would not go in by itself.
 */
export function overRing({ me: { state: { position } }, world }: Look, ball: Ball, { hoop }: End, misses: boolean): { seconds: number } | undefined {
  const { soonest, latest, beside, fastest } = cfg('tricks.slamBack');
  const perSecond = cfg('game.simulation.stepsPerSecond');
  const path = foresee(ball, world, latest);
  // It ends early if it goes in.
  if (misses && path.length < Math.floor(latest * perSecond)) return undefined;
  const over = hoop.y + cfg('tricks.dunk.ballOver');
  let best: { seconds: number } | undefined;
  let least = beside;
  path.forEach(({ x, y, z }, i) => {
    const seconds = (i + 1) / perSecond;
    const away = Math.hypot(x - hoop.x, y - over, z - hoop.z);
    if (seconds < soonest || away >= least) return;
    least = away;
    best = { seconds };
  });
  return best && apart(position, hoop) / best.seconds < fastest ? best : undefined;
}
