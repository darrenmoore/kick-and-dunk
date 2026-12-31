import { cfg } from '../content/config.ts';
import type { Random } from '../core/random.ts';
import { atan2, cos, sin } from '../core/trig.ts';
import type { End, Point } from './arena_shape.ts';
import { type Gives, gives } from './assist.ts';
import { timingOf, wildness } from './shot.ts';
import type { PlayerState, Vec3 } from './types.ts';

const RADIANS = Math.PI / 180;
/** Radians for each metre: enough to choose the nearer of two that she faces equally. */
const NEARER = 0.01;

export const headingTo = (from: Point, to: Point) => atan2(to.x - from.x, to.z - from.z);
export const headed = (heading: number): Point => ({ x: sin(heading), z: cos(heading) });
/** The short way round from one heading to another. */
export const turnBetween = (from: number, to: number) => atan2(sin(to - from), cos(to - from));

interface Target { end: End; at: Point }

/** The target she most seems to mean, or none if they are all too far round. Which way she faces matters less close by. */
function meant(from: Point, heading: number, targets: readonly Target[], cone: number): Target | undefined {
  let best: Target | undefined;
  let least = Infinity;
  for (const target of targets) {
    const away = Math.hypot(target.at.x - from.x, target.at.z - from.z);
    const off = Math.abs(turnBetween(heading, headingTo(from, target.at))) * Math.min(1, away / cfg('game.aim.closeBy'));
    const score = off + away * NEARER;
    if (off > cone * RADIANS || score >= least) continue;
    best = target;
    least = score;
  }
  return best;
}

/**
 * Whether a pass back to her own keeper gets there. She may only have turned round and pressed by mistake, and then it must not
 * be a present: they are near, and no opponent is close to the way there. Out of the hands it goes over heads, and from further away.
 */
export function isSafeBack(from: Point, keeper: Point, opponents: readonly Point[], overHeads = false): boolean {
  const { keeperNear, keeperNearHands, keeperRoom } = cfg('game.aim');
  const [x, z] = [keeper.x - from.x, keeper.z - from.z];
  const away = Math.hypot(x, z);
  return away < (overHeads ? keeperNearHands : keeperNear) && !opponents.some((one) => {
    const along = Math.max(0, Math.min(1, ((one.x - from.x) * x + (one.z - from.z) * z) / (away * away || 1)));
    return Math.hypot(from.x + x * along - one.x, from.z + z * along - one.z) < keeperRoom;
  });
}

/** The teammate who is most that way, if any. A keeper only if she faces straight at them, or a pass by mistake goes back there. */
export function passTo<T extends Pick<PlayerState, 'position' | 'role'>>(from: Vec3, heading: number, mates: readonly T[]): { heading: number; mate: T } | undefined {
  const { passCone, keeperCone } = cfg('game.aim');
  const [best] = mates
    .map((mate) => ({ mate, heading: headingTo(from, mate.position) }))
    .map((each) => ({ ...each, off: Math.abs(turnBetween(heading, each.heading)) }))
    .filter(({ off, mate }) => off < (mate.role === 'keeper' ? keeperCone : passCone) * RADIANS)
    .sort((one, two) => one.off - two.off);
  return best;
}

/**
 * A throw to a teammate's chest or a little in front of them, never in a wall. To somebody close by it is a soft one and hardly in front of
 * them: a fast one flies past before anybody can turn. `most` is how far in front of them, as a part of the way there. By their own goal it always goes away from it.
 */
export function throwVelocity(from: Vec3, { position, velocity }: { position: Vec3; velocity: Vec3 }, pitch: { length: number; width: number }, own?: End, lead: number = cfg('game.keeper.throwLead'), most: number = cfg('game.keeper.throwAhead')): Vec3 {
  const { gravity } = cfg('game.ball');
  const { throwSpeed, throwSoonest, throwOffWall } = cfg('game.keeper');
  const away = Math.hypot(position.x - from.x, position.z - from.z);
  const seconds = Math.max(throwSoonest, away / throwSpeed);
  // Only part of the way they are running: somebody waiting for the ball turns towards it.
  const ahead = Math.hypot(velocity.x, velocity.z) * lead * seconds;
  const share = lead * seconds * (ahead > 0 ? Math.min(1, (away * most) / ahead) : 0);
  const inside = (value: number, size: number) => Math.max(throwOffWall - size / 2, Math.min(size / 2 - throwOffWall, value));
  const x = (inside(position.x + velocity.x * share, pitch.length) - from.x) / seconds;
  return {
    x: own ? -own.direction * Math.max(0, -own.direction * x) : x,
    y: (cfg('game.player.handHeight') - from.y) / seconds + (gravity * seconds) / 2,
    z: (inside(position.z + velocity.z * share, pitch.width) - from.z) / seconds,
  };
}

/** The same along the ground: slower to somebody close by. */
export function rollVelocity(from: Vec3, { position, velocity }: { position: Vec3; velocity: Vec3 }, own: End, lead: number): Vec3 {
  const { rollSpeed, throwSoonest, throwAhead } = cfg('game.keeper');
  const away = Math.hypot(position.x - from.x, position.z - from.z);
  const seconds = Math.max(throwSoonest, away / rollSpeed);
  const ahead = Math.hypot(velocity.x, velocity.z) * lead * seconds;
  const share = lead * seconds * (ahead > 0 ? Math.min(1, (away * throwAhead) / ahead) : 0);
  const x = (position.x + velocity.x * share - from.x) / seconds;
  return { x: -own.direction * Math.max(0, -own.direction * x), y: 0, z: (position.z + velocity.z * share - from.z) / seconds };
}

/** The part of a goal mouth nearest to where somebody faces. `inside` is how much of it counts, or shots would hit the posts. */
export function facedAt(from: Point, heading: number, { goal, direction }: End, inside: number): Point {
  const facing = headed(heading);
  // Facing along the goal line or away from it never meets the line, so take the side she faces.
  const across = Math.max(facing.x * direction, 1e-3);
  const z = from.z + (facing.z / across) * Math.abs(goal.x - from.x);
  const widest = goal.halfWidth * inside;
  return { x: goal.x, z: Math.max(-widest, Math.min(widest, z)) };
}

/**
 * A shot along the ground or just over it. It leans towards the part of the goal mouth nearest to where she faces, less from
 * beside the goal, and never goes to exactly the same place twice. Let go too late, it may go anywhere near the goal. The further round
 * from the goal she faces, the less exact it is, and also when the stick has only just moved: `swung` is from 0 to 1.
 */
export function shotVelocity(from: Vec3, heading: number, ends: readonly End[], charge: number, random: Random, extra: Gives = gives(0), swung = 0): Vec3 {
  const { goalCone, goalHelp, goalInside, goalLow, goalHigh, mostLift, closeBy } = cfg('game.aim');
  const { shotSpeedMin, shotSpeedMax, gravity } = cfg('game.ball');
  const { best, off, besideLess, wildHigher, wildLift } = cfg('game.shot');
  const isBest = timingOf(charge, extra.stripe) === 'perfect';
  const wild = wildness(charge, extra.stripe);
  const speed = shotSpeedMin + (shotSpeedMax - shotSpeedMin) * charge;
  const target = meant(from, heading, ends.map((end) => ({ end, at: facedAt(from, heading, end, (isBest ? best.inside : goalInside) + extra.corner) })), goalCone);
  if (!target) {
    const way = headed(heading);
    return { x: way.x * speed, y: Math.min(speed * mostLift, gravity / 2), z: way.z * speed };
  }
  const { at, end: { goal } } = target;
  const away = Math.max(1, Math.hypot(at.x - from.x, at.z - from.z));
  const help = (isBest ? best.help : goalHelp) * (1 - besideLess * (1 - Math.abs(at.x - from.x) / away));
  const round = Math.abs(turnBetween(heading, headingTo(from, { x: goal.x, z: 0 }))) / RADIANS;
  const sharp = Math.max(0, Math.min(1, (round - off.sharpFrom) / (90 - off.sharpFrom)));
  const missesBy = (random() * 2 - 1) * ((isBest ? off.best : off.usual + (off.wild - off.usual) * wild) + (sharp * off.sharp + swung * off.swung) * Math.min(1, away / closeBy)) * extra.off;
  const way = headed(heading + turnBetween(heading, headingTo(from, at)) * help + missesBy / away);
  const height = goal.height * (goalLow + (goalHigh - goalLow) * charge * (0.5 + 0.7 * random()) + wildHigher * wild * random());
  const seconds = away / speed;
  const lift = (height - from.y) / seconds + (gravity * seconds) / 2;
  return { x: way.x * speed, y: Math.max(0, Math.min(speed * (mostLift + (wildLift - mostLift) * wild), lift)), z: way.z * speed };
}

/**
 * An arc that drops into the hoop she faces. From far away it is less and less sure, and with somebody close by: `crowded` is from 0 to 1.
 * Shoot held to the stripe makes it surer and a little higher, and held for longer it may go anywhere round the hoop.
 */
export function hoopVelocity(from: Vec3, heading: number, ends: readonly End[], random: Random, extra: Gives = gives(0), crowded = 0, charge = 0): Vec3 | undefined {
  const { hoopCone, hoopHelp, sureDistance, wobble } = cfg('game.aim');
  const { gravity } = cfg('game.ball');
  const target = meant(from, heading, ends.map((end) => ({ end, at: end.hoop })), hoopCone);
  if (!target) return undefined;
  const { hoop } = target.end;
  const held = cfg('game.aim.held');
  const isBest = timingOf(charge, extra.stripe) === 'perfect';
  const unsure = (Math.max(0, Math.hypot(hoop.x - from.x, hoop.z - from.z) - sureDistance) * wobble + crowded * cfg('game.aim.crowded.metres') + wildness(charge, extra.stripe) * held.wild) * (isBest ? held.surer : 1) * extra.off;
  const at = { x: hoop.x + (random() * 2 - 1) * unsure, z: hoop.z + (random() * 2 - 1) * unsure };
  const distance = Math.hypot(at.x - from.x, at.z - from.z);
  const up = Math.sqrt(2 * gravity * (arcTop(from, target.end, distance) + (isBest ? held.higher : 0) - from.y));
  const seconds = (up + Math.sqrt(up * up - 2 * gravity * (hoop.y - from.y))) / gravity;
  const way = headed(heading + turnBetween(heading, headingTo(from, at)) * hoopHelp);
  return { x: (way.x * distance) / seconds, y: up, z: (way.z * distance) / seconds };
}

/** How high the arc has to go: comfortably over the rim, and over the backboard too when thrown from behind it. */
function arcTop(from: Vec3, { hoop, board }: End, distance: number): number {
  const { arcHeight, arcPerMetre } = cfg('game.aim');
  const { gravity, radius } = cfg('game.ball');
  const top = Math.max(from.y, hoop.y) + Math.max(arcHeight, distance * arcPerMetre);
  const room = radius * 1.25;
  const before = leftOf(from, board.a, board.b);
  const after = leftOf(hoop, board.a, board.b);
  const [a, b] = [leftOf(board.a, from, hoop), leftOf(board.b, from, hoop)];
  if (before > 0 || (a > room && b > room) || (a < -room && b < -room)) return top;

  /** How far above the rim the ball is on its way down, with this share of the way still to go. */
  const heightAt = (share: number, highest: number) => {
    const falling = Math.sqrt((2 * (highest - hoop.y)) / gravity);
    const left = (Math.sqrt((2 * (highest - from.y)) / gravity) + falling) * share;
    return gravity * (falling * left - (left * left) / 2);
  };
  const edge = board.top - hoop.y;
  const way = after - before;
  let highest = top;
  while (highest < top + MOST_OVER && (heightAt(after / way, highest) < edge + room || heightAt((after - room) / way, highest) < edge)) {
    highest += 0.25;
  }
  return highest;
}

/** Metres to the left of the line from a to b, or less than 0 on its right. */
const leftOf = (at: Point, a: Point, b: Point) =>
  ((b.x - a.x) * (at.z - a.z) - (b.z - a.z) * (at.x - a.x)) / Math.max(1e-6, Math.hypot(b.x - a.x, b.z - a.z));

/** Metres. Enough to clear any backboard from a few steps behind it. */
const MOST_OVER = 8;

/**
 * Hard and straight into the goal, low, to one side: -1 is away from the camera and 1 towards it. From round the post it is the middle,
 * just behind the line. For moves: a kick has `shotVelocity()`.
 */
export function atGoal(from: Vec3, { goal, direction }: End, speed: number, side: number): Vec3 {
  const { goalInside, goalLow } = cfg('game.aim');
  const { gravity } = cfg('game.ball');
  const out = Math.max(0.01, (goal.x - from.x) * direction);
  const isSharp = Math.abs(from.z) / out > 1.2;
  const at = { x: goal.x + (isSharp ? direction * 0.3 : 0), z: isSharp ? 0 : side * goal.halfWidth * goalInside };
  const seconds = Math.max(0.01, Math.hypot(at.x - from.x, at.z - from.z) / speed);
  return { x: (at.x - from.x) / seconds, y: (goal.height * goalLow - from.y) / seconds + (gravity * seconds) / 2, z: (at.z - from.z) / seconds };
}
