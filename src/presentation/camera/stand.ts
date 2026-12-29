import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import type { Arena } from '../../content/arena.ts';
import type { Vec3 } from '../../simulation/types.ts';
import { crowdLine, paintedCloth } from './rig.ts';

/** Wider than this, the scenery ends somewhere whatever the camera does. The same as in backdrop.ts. */
const WIDEST = 2.7;
/** Nearer to the ground than this, in metres, the camera would look through the grass. */
const LOWEST = 0.45;
/** It keeps this far inside the goal lines, in metres, or a goal would be in front of it. */
const INSIDE = 0.4;
/** Halving that often is exact enough for a picture. */
const HALVINGS = 18;
const STEEPEST = 1.3;
const MOST_TURN = 1.2;

/**
 * A camera, told by how it sees one spot: how far off that is and where in the picture. Between two of these the spot itself goes in a
 * straight line over the screen, so a close-up can come and go from anywhere without losing who it is about.
 */
export interface Stand {
  /** Radians. Above 0 it looks to the left, as for rotation.y. */
  turn: number;
  /** Radians it looks down. */
  down: number;
  /** Metres into the picture. */
  depth: number;
  /** Where the spot is in the picture, from -1 to 1. */
  across: number;
  up: number;
  /** The tangent of half the view, up and down. */
  slope: number;
}

export interface Placed { position: Vector3; rotation: Quaternion; slope: number }

function axes({ turn, down }: Pick<Stand, 'turn' | 'down'>) {
  const [sin, cos, dip, level] = [Math.sin(turn), Math.cos(turn), Math.sin(down), Math.cos(down)];
  return {
    right: new Vector3(cos, 0, -sin),
    up: new Vector3(-sin * dip, level, -cos * dip),
    ahead: new Vector3(-sin * level, -dip, -cos * level),
  };
}

const positionOf = (spot: Vec3, stand: Stand, aspect: number): Vector3 => {
  const { right, up, ahead } = axes(stand);
  return new Vector3(spot.x, spot.y, spot.z)
    .addScaledVector(ahead, -stand.depth)
    .addScaledVector(right, -stand.across * stand.slope * aspect * stand.depth)
    .addScaledVector(up, -stand.up * stand.slope * stand.depth);
};

export const placedBy = (spot: Vec3, stand: Stand, aspect: number): Placed => ({
  position: positionOf(spot, stand, aspect), rotation: new Quaternion().setFromEuler(new Euler(-stand.down, stand.turn, 0, 'YXZ')), slope: stand.slope,
});

/** How a camera that only looks down, as in every view, sees the spot. */
export function standFrom(position: Vec3, down: number, slope: number, spot: Vec3, aspect: number): Stand {
  const { right, up, ahead } = axes({ turn: 0, down });
  const there = new Vector3(spot.x - position.x, spot.y - position.y, spot.z - position.z);
  const depth = there.dot(ahead);
  return { turn: 0, down, depth, across: there.dot(right) / (slope * aspect * depth), up: there.dot(up) / (slope * depth), slope };
}

/** Sizes go by the logarithm, or coming nearer would look slow at first and then far too fast. */
const between = (from: number, to: number, share: number) => from * (to / from) ** share;

export const mixStands = (from: Stand, to: Stand, share: number): Stand => ({
  turn: MathUtils.lerp(from.turn, to.turn, share),
  down: MathUtils.lerp(from.down, to.down, share),
  depth: between(from.depth, to.depth, share),
  across: MathUtils.lerp(from.across, to.across, share),
  up: MathUtils.lerp(from.up, to.up, share),
  slope: between(from.slope, to.slope, share),
});

/** The place where a sum that only goes up or only goes down passes 0. */
function crossing(of: (at: number) => number, from: number, to: number): number {
  const rises = of(to) > of(from);
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (from + to) / 2;
    if (of(middle) > 0 === rises) to = middle;
    else from = middle;
  }
  return (from + to) / 2;
}

/**
 * Looks down more until the heads of the front crowd are out of the way, and turns less until no side of the painted cloth shows and it
 * does not stand past the goals. The spot stays where it is in the picture. `room` is metres above the crowd.
 */
export function withinScenery(arena: Arena, spot: Vec3, wanted: Stand, screen: number, room: number): Stand {
  const cloth = paintedCloth(arena);
  const stand = { ...wanted };

  /** Metres that the picture reaches past the cloth on its right (1) or left (-1), where the cloth meets the ground. */
  const past = (side: 1 | -1) => (turn: number) => {
    const { x, y, z } = positionOf(spot, { ...stand, turn }, screen);
    const wide = side * stand.slope * Math.min(screen, WIDEST);
    const [sin, cos, dip, level] = [Math.sin(turn), Math.cos(turn), Math.sin(stand.down), Math.cos(stand.down)];
    const away = z - cloth.z;
    const reach = (wide * (y * dip + away * cos * level) - away * sin) / (cos + wide * sin * level);
    return side * (x + reach) - cloth.halfWidth;
  };
  const above = (down: number) => {
    const { y, z } = positionOf(spot, { ...stand, down }, screen);
    return Math.min(y - crowdLine(arena, z) - room, y - LOWEST);
  };

  const beyondGoal = (side: 1 | -1) => (turn: number) => side * positionOf(spot, { ...stand, turn }, screen).x - (arena.pitch.length / 2 - INSIDE);

  // Each moves the other a little, so twice. Turning to the left takes it to the right.
  for (let i = 0; i < 2; i++) {
    if (above(stand.down) < 0) stand.down = crossing(above, stand.down, STEEPEST);
    if (beyondGoal(1)(stand.turn) > 0) stand.turn = crossing(beyondGoal(1), -MOST_TURN, stand.turn);
    if (beyondGoal(-1)(stand.turn) > 0) stand.turn = crossing(beyondGoal(-1), stand.turn, MOST_TURN);
    if (past(1)(stand.turn) > 0) stand.turn = crossing(past(1), stand.turn, MOST_TURN);
    if (past(-1)(stand.turn) > 0) stand.turn = crossing(past(-1), -MOST_TURN, stand.turn);
  }
  return stand;
}
