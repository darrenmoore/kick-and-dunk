import { cfg } from '../content/config.ts';
import type { End } from './arena_shape.ts';
import type { Timing } from './shot.ts';
import type { BallState, Side, Vec3 } from './types.ts';
import { isFar, type Solid, type World } from './world.ts';

/** A ball, with what the match has to remember about it that nobody outside needs. */
export interface Ball {
  state: BallState;
  /** Who has just let go of it, and the seconds until they can take it again. */
  letGo: { player: string; left: number } | null;
  /** Seconds that nobody can take it, for a keeper's throw or kick over whoever stands in front of them. */
  outOfReach: number;
  /** Where it was last kicked or thrown from, for long hoops. */
  from: Vec3;
  /** On its way up from a throw at the hoop. It passes the hoop then, so that she can throw from right under it. */
  rising: boolean;
  /** Flown to the hoop in somebody's hands just now. It passes the hoop then too. */
  flown: boolean;
  /** Kicked or thrown, and not yet a score or a near miss. */
  shot: boolean;
  /** How the shot was let go, until somebody or something has touched it. */
  timing: Timing | null;
  /** From 0 to 1, thrown once when it is sent off. */
  luck: number;
  /** Passed against a wall on purpose: on its way there, or on its way back to whoever did. */
  wallPass: 'there' | 'back' | null;
  /** Has hit a wall, post or board since it was sent. */
  offWall: boolean;
  /** Nobody else can take it for so many seconds. */
  onlyFor: { player: string; left: number } | null;
  /** Whom it was passed to, and who did. Over as soon as anybody else touches it. */
  meantFor: { player: string; by: string } | null;
  /** Thrown out of somebody's hands, so whoever it is meant for catches it in theirs. */
  toHands: boolean;
  /** The move that sent it, until somebody else touches it. */
  move: string | null;
  nearMiss: { side: Side; left: number } | null;
  /** Seconds it has been held back from its player by something in between. */
  heldBack: number;
  /** Where it has stayed close to, and for how many seconds. */
  still: { at: Vec3; seconds: number };
  /** Seconds until it is put back at the middle, after a score. */
  back: number;
}

/** Thrown to them, and nobody else has touched it since: it goes to their hands, and no press turns it into a kick or a header. */
export const isCaughtBy = ({ toHands, meantFor, state: { lastTouch } }: Ball, player: string) =>
  toHands && meantFor?.player === player && meantFor.by === lastTouch;

export interface Hit { solid: Solid; speed: number; at: Vec3 }

export const newBall = (id: number, at: Vec3): Ball => ({
  state: {
    id,
    position: { ...at },
    velocity: { x: 0, y: 0, z: 0 },
    spin: { x: 0, y: 0, z: 0 },
    held: 'free',
    holder: null,
    lastTouch: null,
    live: true,
  },
  letGo: null,
  outOfReach: 0,
  toHands: false,
  from: { ...at },
  rising: false,
  flown: false,
  shot: false,
  timing: null,
  luck: 1,
  wallPass: null,
  offWall: false,
  onlyFor: null,
  meantFor: null,
  move: null,
  nearMiss: null,
  heldBack: 0,
  still: { at: { ...at }, seconds: 0 },
  back: 0,
});

/**
 * Moves a ball by one step, bouncing off whatever is in the way. A held ball is only stopped by things, so its
 * velocity decides where it goes. Stops early, and says so, at the end whose goal or hoop it went in.
 */
export function moveBall(ball: Ball, world: World, dt: number, onHit: (hit: Hit) => void): { end: End; into: 'goal' | 'hoop' } | undefined {
  const { position, velocity } = ball.state;
  const settings = ballSettings();
  const { radius, gravity, topSpeed } = settings;
  const free = ball.state.held === 'free';
  const speed = Math.hypot(velocity.x, velocity.y, velocity.z);
  if (speed > topSpeed) scale(velocity, topSpeed / speed);
  // Never further than half its radius at a time, so it cannot jump over anything, however thin.
  const parts = Math.max(1, Math.ceil((Math.min(speed, topSpeed) * dt) / (radius / 2)));
  const time = dt / parts;
  for (let part = 0; part < parts; part++) {
    const before = position.y;
    position.x += velocity.x * time;
    position.y += velocity.y * time - (free ? (gravity * time * time) / 2 : 0);
    position.z += velocity.z * time;
    if (free) velocity.y -= gravity * time;
    if (velocity.y <= 0) ball.rising = false;
    for (const solid of world.forBalls) {
      if ((ball.rising || ball.flown) && (solid.part === 'rim' || solid.part === 'board')) continue;
      bump(ball.state, solid, world, settings, time, onHit);
    }
    const scored = ball.state.live ? inGoal(position, world) ?? (free ? throughHoop(ball, before, world) : undefined) : undefined;
    if (scored) return scored;
  }
  return undefined;
}

function scale(velocity: Vec3, by: number): void {
  velocity.x *= by;
  velocity.y *= by;
  velocity.z *= by;
}

type BallSettings = ReturnType<typeof ballSettings>;
const ballSettings = () => cfg('game.ball');

function bump({ position, velocity, spin, held }: BallState, solid: Solid, { arena }: World, ball: BallSettings, seconds: number, onHit: (hit: Hit) => void): void {
  if (isFar(solid, position, ball.radius + solid.thick)) return;
  const near = solid.near(position);
  const gap = Math.hypot(position.x - near.x, position.y - near.y, position.z - near.z);
  const deep = ball.radius + solid.thick - gap;
  if (deep <= 0) return;
  const out = gap > 0
    ? { x: (position.x - near.x) / gap, y: (position.y - near.y) / gap, z: (position.z - near.z) / gap }
    : { x: 0, y: 1, z: 0 };
  position.x += out.x * deep;
  position.y += out.y * deep;
  position.z += out.z * deep;
  const into = -(velocity.x * out.x + velocity.y * out.y + velocity.z * out.z);
  if (into <= 0) return;
  const bounce = {
    floor: ball.bounce * arena.floor.bounce,
    wall: arena.walls.bounce,
    above: arena.walls.bounce,
    post: ball.hardBounce,
    rim: ball.hardBounce,
    board: ball.hardBounce,
    net: ball.netBounce,
  }[solid.part];
  const settles = held !== 'free' || into < ball.restSpeed;
  const back = into * (settles ? 1 : 1 + Math.min(ball.mostBounce, bounce));
  velocity.x += out.x * back;
  velocity.y += out.y * back;
  velocity.z += out.z * back;
  if (held !== 'free') return;
  if (solid.part === 'net') scale(velocity, ball.netKeeps);
  if (settles && out.y > 0.7) {
    const rolling = Math.hypot(velocity.x, velocity.z);
    const slower = Math.max(0, rolling - ball.rollSlowdown * arena.floor.grip * seconds);
    scale(velocity, rolling > 0 ? slower / rolling : 0);
  }
  // As if it rolled along whatever it touched.
  spin.x = (out.y * velocity.z - out.z * velocity.y) / ball.radius;
  spin.y = (out.z * velocity.x - out.x * velocity.z) / ball.radius;
  spin.z = (out.x * velocity.y - out.y * velocity.x) / ball.radius;
  if (!settles) onHit({ solid, speed: into, at: near });
}

/** The walls and the net leave only one way past the goal line: through the mouth. */
function inGoal({ x }: Vec3, { shape }: World) {
  const end = shape.ends.find(({ goal, direction }) => x * direction > goal.x * direction);
  return end && { end, into: 'goal' as const };
}

function throughHoop(ball: Ball, before: number, { shape }: World) {
  const { position, velocity } = ball.state;
  const end = shape.ends.find(({ hoop }) =>
    (before - hoop.y) * (position.y - hoop.y) <= 0 && before !== position.y
      && Math.hypot(position.x - hoop.x, position.z - hoop.z) < hoop.radius);
  if (!end || ball.rising) return undefined;
  if (before >= position.y) return before > end.hoop.y ? { end, into: 'hoop' as const } : undefined;
  // The net is closed from below, or a ball going up through it and dropping back would count.
  position.y = end.hoop.y - cfg('game.ball.radius') / 2;
  velocity.y = Math.min(0, -velocity.y * cfg('game.ball.netBounce'));
  return undefined;
}

/** Brings a held ball towards where its player wants it, quickly but never by a jump. */
export function follow({ state }: Ball, target: Vec3, holder: Vec3): void {
  const { dribble, topSpeed } = cfg('game.ball');
  const pull = { x: target.x - state.position.x, y: target.y - state.position.y, z: target.z - state.position.z };
  const distance = Math.hypot(pull.x, pull.y, pull.z);
  const speed = Math.min(topSpeed / 2, distance * dribble.follow);
  scale(pull, distance > 0 ? speed / distance : 0);
  state.velocity = { x: holder.x + pull.x, y: holder.y + pull.y, z: holder.z + pull.z };
  const { radius } = cfg('game.ball');
  state.spin = state.held === 'feet'
    ? { x: state.velocity.z / radius, y: 0, z: -state.velocity.x / radius }
    : { x: 0, y: 0, z: 0 };
}

/** Loose balls knock each other away. */
export function knockApart(balls: readonly Ball[]): void {
  const { radius, hardBounce } = cfg('game.ball');
  balls.forEach(({ state: one }, i) => {
    for (const { state: two } of balls.slice(i + 1)) {
      if (one.held !== 'free' || two.held !== 'free') continue;
      const gap = { x: two.position.x - one.position.x, y: two.position.y - one.position.y, z: two.position.z - one.position.z };
      const distance = Math.hypot(gap.x, gap.y, gap.z);
      if (distance >= radius * 2) continue;
      // In exactly the same place there is no way apart, so any will do.
      const way = distance > 0 ? { x: gap.x / distance, y: gap.y / distance, z: gap.z / distance } : { x: 1, y: 0, z: 0 };
      // A little at a time, because a big push could put one through a wall.
      const push = Math.min(radius / 2, radius - distance / 2);
      const closing = (one.velocity.x - two.velocity.x) * way.x + (one.velocity.y - two.velocity.y) * way.y + (one.velocity.z - two.velocity.z) * way.z;
      const knock = Math.max(0, closing) * (1 + hardBounce) / 2;
      for (const axis of ['x', 'y', 'z'] as const) {
        one.position[axis] -= way[axis] * push;
        two.position[axis] += way[axis] * push;
        one.velocity[axis] -= way[axis] * knock;
        two.velocity[axis] += way[axis] * knock;
      }
    }
  });
}
