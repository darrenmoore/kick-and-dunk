import type { BufferGeometry } from 'three';
import type { Arena, Place } from '../../../content/arena.ts';

/** Room between the edge of the pitch and whatever stands round it, in metres. */
export const GAP = 0.45;
/** The horizon is hidden behind this height on the far side: about the top of the fence. */
const HORIZON_BEHIND = 2.1;
/** Wide enough for a screen a bit wider than 21:9. */
const WIDEST_SCREEN = 2.7;

/** The far side of the pitch, where the fence stands. */
export const farSide = ({ pitch }: Arena): number => -pitch.width / 2 - GAP;

/**
 * Scenery is placed from the far fence instead of the middle of the pitch: z 0 is on the fence and -2
 * is two metres behind it. Otherwise making the pitch bigger would leave palm trees standing on it.
 */
export const fromFence = (arena: Arena, places: readonly Place[]): Place[] =>
  places.map((place) => ({ ...place, z: place.z + farSide(arena) }));

/** How high something at `z` may reach before it hides what is at height `y` and `behindZ`, seen from the game camera. */
export function sightLine({ camera }: Arena, behindZ: number, y: number): (z: number) => number {
  const slope = (y - camera.height) / (camera.distance - behindZ);
  return (z) => camera.height + slope * (camera.distance - z);
}

/** How near the camera the ground can be seen, along the bottom edge of the picture. */
export function bottomOfPicture({ camera }: Arena): number {
  const down = Math.atan2(camera.height, camera.distance) + (camera.fieldOfView * Math.PI) / 360;
  return camera.distance - camera.height / Math.tan(down);
}

/** Half the width of the picture at `z`, with some to spare. */
export function halfWidthAt({ camera, pitch }: Arena, z: number): number {
  const away = Math.hypot(camera.distance - z, camera.height);
  return Math.max(away * Math.tan((camera.fieldOfView * Math.PI) / 360) * WIDEST_SCREEN, pitch.length * 0.7);
}

/**
 * Where to hang something far away, such as a city. The game camera looks down so far that the real
 * horizon is off the top of the picture, and the ground carries on where the sky should be. So the
 * far-away things are small and hang just behind the fence, like the painted cloth in a theatre.
 * `depth` runs from 0 at the fence to 1, where they would sink into the ground: further things need a
 * higher number. Multiply sizes by `scale` to make them look that many metres big beside the fence.
 */
export function backdrop(arena: Arena, depth: number) {
  const { camera } = arena;
  const fence = farSide(arena);
  const behind = (depth * HORIZON_BEHIND * (camera.distance - fence)) / (camera.height - HORIZON_BEHIND);
  const z = fence - behind;
  return {
    z,
    horizon: HORIZON_BEHIND * (1 - depth),
    scale: (camera.distance - z) / (camera.distance - fence),
    halfWidth: halfWidthAt(arena, z),
  };
}

export interface Side {
  name: 'far' | 'left' | 'right';
  length: number;
  x: number;
  z: number;
  /** In radians. */
  turn: number;
}

/** Moves something built along X, facing +Z, to where a side is. */
export const along = (part: BufferGeometry, { x, z, turn }: Side): BufferGeometry => part.rotateY(turn).translate(x, 0, z);

/** The three sides that things can stand on. The near side is left open, or it would hide the pitch. */
export function sides({ pitch, goal }: Arena): readonly Side[] {
  const x = pitch.length / 2 + goal.depth + GAP;
  const z = pitch.width / 2 + GAP;
  return [
    { name: 'far', length: x * 2, x: 0, z: -z, turn: 0 },
    { name: 'left', length: z * 2, x: -x, z: 0, turn: Math.PI / 2 },
    { name: 'right', length: z * 2, x, z: 0, turn: -Math.PI / 2 },
  ];
}
