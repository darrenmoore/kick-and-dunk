import type { Arena } from '../content/arena.ts';
import { cfg } from '../content/config.ts';
import { cos, sin } from '../core/trig.ts';
import type { Vec3 } from './types.ts';

export interface Point { x: number; z: number }

/** A flat upright wall from a to b. The pitch is always on its left when walking from a to b. */
export interface Wall { a: Point; b: Point }

export interface End {
  side: 'left' | 'right';
  /** -1 for the left end, 1 for the right: the direction a ball travels to go in. */
  direction: -1 | 1;
  /** The goal mouth is the upright rectangle at this x, |z| up to halfWidth, y from 0 to height. */
  goal: { x: number; halfWidth: number; height: number; depth: number };
  /** The two posts and the bar: round, `radius` thick, with their middles running from a to b. */
  frame: { a: Vec3; b: Vec3; radius: number }[];
  /** The wall over the bar, which sends a ball that is too high back into play. It has no top. */
  above: Wall & { bottom: number };
  /** The net from the side: from the bar, back, then down to the ground. As wide as the mouth. */
  net: { x: number; y: number }[];
  hoop: { x: number; y: number; z: number; radius: number };
  /** Upright behind the rim, from a to b and bottom to top. The rim is on its left when walking from a to b. */
  board: Wall & { bottom: number; top: number };
}

export interface ArenaShape {
  /** All the way round, with a gap at each goal mouth that is walled in behind the net. */
  walls: Wall[];
  ends: [left: End, right: End];
}

const CORNER_PIECES = 6;
/** Half as thick as the posts and bar, which stand outside the mouth. */
export const POST = 0.085;
/** Half as thick as the hoop's ring. */
export const RIM = 0.035;
/** How much of the net's depth is flat roof before it slopes to the ground. */
export const NET_ROOF = 0.4;

/**
 * The parts of an arena that things bump into and score in. The game plays on this and the tool draws
 * it, so what you see in the tool is what the ball hits.
 */
export function arenaShape({ pitch, goal, hoop }: Arena): ArenaShape {
  const halfLength = pitch.length / 2;
  const halfWidth = pitch.width / 2;
  const post = goal.width / 2;

  // Half the outline, starting at the near post of the right goal and ending at the far post of the
  // left one, going round the front. The other half is the same turned by 180 degrees.
  const half: Point[] = [
    { x: halfLength, z: -post },
    { x: halfLength + goal.depth, z: -post },
    { x: halfLength + goal.depth, z: post },
    { x: halfLength, z: post },
    ...corner(halfLength - pitch.corner, halfWidth - pitch.corner, pitch.corner, 0),
    ...corner(-(halfLength - pitch.corner), halfWidth - pitch.corner, pitch.corner, 1),
  ];
  const outline = [...half, ...half.map(({ x, z }) => ({ x: -x, z: -z }))];
  const walls = outline
    .map((a, i) => ({ a, b: outline[(i + 1) % outline.length] ?? a }))
    .filter(({ a, b }) => Math.hypot(b.x - a.x, b.z - a.z) > 1e-6);

  const board = cfg('arenas.backboard');
  const end = (side: End['side'], direction: End['direction']): End => {
    const rim = { x: direction * (halfLength - hoop.reach), y: hoop.height, z: 0, radius: hoop.radius };
    // Which way the board faces. Both boards turn towards the camera, so they mirror each other.
    const turn = (hoop.turn * Math.PI) / 180;
    const facing = { x: -direction * cos(turn), z: sin(turn) };
    const back = hoop.radius + board.behindRim;
    const along = (metres: number): Point => ({
      x: rim.x - facing.x * back + facing.z * metres,
      z: rim.z - facing.z * back - facing.x * metres,
    });
    const x = direction * halfLength;
    const top = goal.height + POST;
    const near = { x, y: 0, z: post + POST };
    const far = { x, y: 0, z: -near.z };
    return {
      side,
      direction,
      goal: { x, halfWidth: post, height: goal.height, depth: goal.depth },
      frame: [
        { a: near, b: { ...near, y: top }, radius: POST },
        { a: far, b: { ...far, y: top }, radius: POST },
        { a: { ...far, y: top }, b: { ...near, y: top }, radius: POST },
      ],
      above: { a: { x, z: -direction * post }, b: { x, z: direction * post }, bottom: top },
      net: [{ x, y: top }, { x: x + direction * goal.depth * NET_ROOF, y: top }, { x: x + direction * goal.depth, y: 0 }],
      hoop: rim,
      board: {
        a: along(-board.width / 2),
        b: along(board.width / 2),
        bottom: hoop.height - board.belowRim,
        top: hoop.height - board.belowRim + board.height,
      },
    };
  };
  return { walls, ends: [end('left', -1), end('right', 1)] };
}

function corner(x: number, z: number, radius: number, quarter: number): Point[] {
  return Array.from({ length: CORNER_PIECES + 1 }, (_, i) => {
    const angle = (quarter + i / CORNER_PIECES) * (Math.PI / 2);
    return { x: x + cos(angle) * radius, z: z + sin(angle) * radius };
  });
}

/** Whether a point is inside the walls, seen from above. The goals are inside too. */
export function insideWalls(walls: readonly Wall[], { x, z }: Point): boolean {
  // Counts the walls crossed on the way out along +X: an odd number means it started inside.
  const crossed = walls.filter(({ a, b }) => (a.z > z) !== (b.z > z) && x < a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x));
  return crossed.length % 2 === 1;
}
