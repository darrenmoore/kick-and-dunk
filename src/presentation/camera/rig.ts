import { MathUtils, type PerspectiveCamera, type Quaternion } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import type { Vec3 } from '../../simulation/types.ts';
import { awayForWholePitch, DESIGNED_FOR } from '../arena/camera.ts';
import { backdrop } from '../scenery/shared/backdrop.ts';

/**
 * Metres along the camera's own right, up the picture and into it. The camera only slides and never turns, so these ways
 * stay the same wherever it is, and whether something is in the picture is a sum with straight lines.
 */
export interface Along { a: number; b: number; c: number }

/** Something that has to be in the picture, with room round it in metres. */
export interface Seen { at: Along; room: number }

/** How much of the picture may be used, as shares of half its width and height. */
export interface Edges { side: number; top: number; bottom: number }

/** The painted cloth that the sky hangs on, as sky.ts puts it up. */
const CLOTH_DEPTH = 0.96;
/** Metres from the edge of the pitch to where the front crowd may begin to show, as in crowd.ts. */
const CROWD_GAP = 0.2;

export const paintedCloth = (arena: Arena) => backdrop(arena, CLOTH_DEPTH);

/** How high a camera has to be at this `z` to see no more of the front crowd than from the arena's own place. */
export function crowdLine({ pitch, camera: { height, distance } }: Arena, z: number): number {
  const edge = pitch.width / 2 + CROWD_GAP;
  return (z - edge) * (height / (distance - edge));
}

export type Rig = ReturnType<typeof createRig>;

/** The sums for one arena. The angle is the arena file's own, and always stays that. */
export function createRig(arena: Arena) {
  const { height, distance, fieldOfView } = arena.camera;
  const down = Math.atan2(height, distance);
  const [sin, cos] = [Math.sin(down), Math.cos(down)];
  const usual = Math.tan(MathUtils.degToRad(fieldOfView) / 2);
  const to = ({ x, y, z }: Vec3): Along => ({ a: x, b: y * cos - z * sin, c: -y * sin - z * cos });
  const from = ({ a, b, c }: Along): Vec3 => ({ x: a, y: b * cos - c * sin, z: -b * sin - c * cos });

  const { pitch, goal } = arena;
  const cloth = paintedCloth(arena);
  const clothDepth = to({ x: 0, y: 0, z: cloth.z }).c;
  const edge = pitch.width / 2 + CROWD_GAP;
  const crowdSlope = height / (distance - edge);

  return {
    /** Radians it looks down. */
    down,
    /** Where the arena file puts the camera. */
    home: to({ x: 0, y: height, z: distance }),
    to,
    from,

    /** The tangent of half the view, up and down. A squarer screen sees as much from side to side. */
    slope: (wider: number, aspect: number): number => usual * wider * Math.max(1, DESIGNED_FOR / aspect),

    /** Looking at this spot on the ground. `near` 1 shows the whole pitch, and 0.5 stands half as far away. */
    over(x: number, z: number, near: number, wider: number): Along {
      const nearer = awayForWholePitch(arena, usual * wider) / awayForWholePitch(arena, usual);
      const { a, b, c } = to({ x, y: 0, z });
      return { a, b, c: c - Math.hypot(height, distance) * nearer * near };
    },

    /**
     * Slides back across until no edge of the painted cloth shows, and up until the front crowd is under the pitch. Never nearer or
     * further. `beyondGoal` is how much may show past the goals, which is only for looks: where the camera likes to be, and not
     * where it is on its way there, or it would stop as if it ran into a wall.
     */
    limit({ a, b, c }: Along, slope: number, aspect: number, beyondGoal = Infinity): Along {
      const wide = slope * aspect;
      const ends = pitch.length / 2 + goal.depth + beyondGoal;
      const reach = Math.max(0, Math.min(ends + wide * c, cloth.halfWidth - wide * (clothDepth - c)));
      const lowest = (c * sin - crowdSlope * (c * cos + edge)) / (cos + crowdSlope * sin);
      return { a: MathUtils.clamp(a, -reach, reach), b: Math.max(b, lowest), c };
    },

    /** The widest view from this far back, as a slope, that has the painted cloth right across the picture. */
    widest: (c: number, aspect: number): number => cloth.halfWidth / (aspect * (clothDepth - c)),

    /** How big a metre is in the picture, beside the whole pitch where it is 1. Below 1 is bigger. */
    near(camera: Along, wider: number): number {
      return (wider * (from(camera).y / sin)) / Math.hypot(height, distance);
    },
  };
}

/** Moves the camera as little as it takes to get everything in: back first, then across and up. There is always an answer. */
export function fit(camera: Along, seen: readonly Seen[], slope: number, aspect: number, edges: Edges): Along {
  const across = slope * aspect * edges.side;
  const top = slope * edges.top;
  const bottom = slope * edges.bottom;
  let [left, low, right, high] = [-Infinity, -Infinity, Infinity, Infinity];
  for (const { at, room } of seen) {
    left = Math.max(left, at.a + room - across * at.c);
    right = Math.min(right, at.a - room + across * at.c);
    low = Math.max(low, at.b + room - top * at.c);
    high = Math.min(high, at.b - room + bottom * at.c);
  }
  const c = Math.min(camera.c, (right - left) / (2 * across), (high - low) / (top + bottom));
  return {
    a: MathUtils.clamp(camera.a, left + across * c, right - across * c),
    b: MathUtils.clamp(camera.b, low + top * c, high - bottom * c),
    c,
  };
}

/** Wider than this, the score may cover the ball. Keeping clear of it would send the camera into the sky, and in the end past any answer. */
const WIDEST = 21 / 9;

/** The score and the hints are as big as the window is wide, so they cover more of a wide one. */
export function edges(which: 'aim' | 'must', aspect: number): Edges {
  const { side, top, bottom } = cfg('camera.keepIn')[which];
  const covered = Math.max(1, Math.min(aspect, WIDEST) / DESIGNED_FOR);
  return { side, top: 1 - (1 - top) * covered, bottom: 1 - (1 - bottom) * covered };
}

/**
 * Follows something that went from `before` to `wanted` in these seconds, about `lag` behind it. It never overshoots, and it
 * is worked out exactly instead of added up, so that it is the same however often there is a picture.
 */
export function spring(now: number, speed: number, before: number, wanted: number, lag: number, seconds: number): [now: number, speed: number] {
  if (seconds <= 0) return [now, speed];
  const pull = 2 / lag;
  const pace = (wanted - before) / seconds;
  const behind = pace * lag;
  const off = now - before + behind;
  const push = speed - pace + pull * off;
  const left = Math.exp(-pull * seconds);
  return [wanted - behind + (off + push * seconds) * left, pace + (speed - pace - pull * push * seconds) * left];
}

/** Puts a real camera there. `turn` is the arena's own. */
export function place(camera: PerspectiveCamera, at: Vec3, turn: Quaternion, slope: number): void {
  camera.fov = MathUtils.radToDeg(Math.atan(slope)) * 2;
  camera.near = 0.5;
  camera.far = 1000;
  camera.position.set(at.x, at.y, at.z);
  camera.quaternion.copy(turn);
  camera.updateProjectionMatrix();
}
