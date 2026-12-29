import type { Arena, Place } from '../content/arena.ts';
import { cfg } from '../content/config.ts';
import { atan2, cos, sin } from '../core/trig.ts';
import { type ArenaShape, arenaShape, type End, insideWalls, type Point, RIM, type Wall } from './arena_shape.ts';
import { elementRules } from './elements/index.ts';
import type { ElementRules } from './elements/rules.ts';
import type { Vec3 } from './types.ts';

/** Something to bump into. */
export interface Solid {
  part: 'floor' | 'wall' | 'above' | 'post' | 'rim' | 'board' | 'net';
  /** The end it belongs to, if any. */
  end?: End;
  /** Bumped into this far from its middle, for round things. */
  thick: number;
  /** Seen from above, its middle is all inside this. Most things are far away, and this is the quick way to tell. */
  bounds: Bounds;
  /** The nearest point of its middle. */
  near(at: Vec3): Vec3;
}

interface Bounds { left: number; right: number; back: number; front: number }

const boundsOf = (points: readonly Point[]): Bounds => ({
  left: Math.min(...points.map(({ x }) => x)),
  right: Math.max(...points.map(({ x }) => x)),
  back: Math.min(...points.map(({ z }) => z)),
  front: Math.max(...points.map(({ z }) => z)),
});

/** Whether something is certainly further away than this from the middle of a solid. */
export const isFar = ({ bounds }: Solid, { x, z }: Point, distance: number) =>
  x < bounds.left - distance || x > bounds.right + distance || z < bounds.back - distance || z > bounds.front + distance;

/** One copy of an element, standing in the arena. */
export interface Placed {
  piece: string;
  rules: ElementRules;
  /** The way its own +X points. */
  way: Point;
  top: number;
  bounds: Bounds;
  /** The nearest point in or on it. */
  near(at: Vec3): Vec3;
}

export interface World {
  arena: Arena;
  shape: ArenaShape;
  /** What stops a ball, and what stops a player. Players run through nets, and land on elements. */
  forBalls: Solid[];
  forPlayers: Solid[];
  elements: Placed[];
}

/** Feet this far up do not catch on what they are standing on. */
export const STEP = 0.01;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

const EVERYWHERE: Bounds = { left: -Infinity, right: Infinity, back: -Infinity, front: Infinity };

export function createWorld(arena: Arena): World {
  const shape = arenaShape(arena);
  const elements = arena.elements.flatMap((item) => {
    const rules = elementRules[item.piece];
    return rules && !item.hidden ? item.places.map((place) => stand(item.piece, rules, place)) : [];
  });
  const blocks = elements.filter(({ rules }) => rules.solid).map(({ near, bounds }): Solid => ({ part: 'wall', thick: 0, near, bounds }));
  const line = arena.pitch.length / 2;
  // The walls round the inside of a goal are its net too.
  const outline = shape.walls.map((wall) => upright(Math.abs(wall.a.x + wall.b.x) / 2 > line ? 'net' : 'wall', wall, 0, Infinity));
  const overBars = shape.ends.map((end) => upright('above', end.above, end.above.bottom, Infinity, end));
  const boards = shape.ends.map((end) => upright('board', end.board, end.board.bottom, end.board.top, end));
  const bars = shape.ends.flatMap((end) => end.frame.map((bar) => rod(bar, end)));
  return {
    arena,
    shape,
    elements,
    // What sticks out comes first. A ball can touch the bar and the wall over it in one move, and it is the bar it hit.
    forBalls: [
      ...bars, ...shape.ends.map(ring), ...boards, ...blocks,
      ...outline, ...overBars, ...shape.ends.flatMap(net),
      { part: 'floor', thick: 0, bounds: EVERYWHERE, near: ({ x, z }) => ({ x, y: 0, z }) },
    ],
    forPlayers: [...bars, ...boards, ...blocks, ...outline, ...overBars],
  };
}

/** How high a player here stands: on the ground, or on an element that was jumped onto. */
export function groundAt({ elements }: World, at: Vec3, radius: number): number {
  let ground = 0;
  for (const { rules, near, top } of elements) {
    if (!rules.solid || at.y < top - 1e-6) continue;
    const { x, z } = near(at);
    if (Math.hypot(at.x - x, at.z - z) < radius) ground = Math.max(ground, top);
  }
  return ground;
}

/**
 * How a solid is in the way of an upright player, whose feet or head are at this height: how deep they are in it, and the
 * way out, seen from above.
 */
export function touching(solid: Solid, at: Vec3, radius: number): { deep: number; out: Point } | undefined {
  const { near, thick } = solid;
  if (isFar(solid, at, radius + thick)) return undefined;
  const { x, y, z } = near(at);
  if (Math.abs(y - at.y) > 1e-6) return undefined;
  const away = Math.hypot(at.x - x, at.z - z);
  const deep = radius + thick - away;
  return deep > 0 && away > 0 ? { deep, out: { x: (at.x - x) / away, z: (at.z - z) / away } } : undefined;
}

/** Whether a player standing somewhere could get to a ball that has stopped here. */
export function canBeReached(world: World, ball: Vec3): boolean {
  const { radius, gatherReach, gatherHeight, jumpHeight } = cfg('game.player');
  for (const share of [0, 0.5, 0.95]) {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const x = ball.x + cos(angle) * share * gatherReach;
      const z = ball.z + sin(angle) * share * gatherReach;
      if (!insideWalls(world.shape.walls, { x, z })) continue;
      const y = groundAt(world, { x, y: jumpHeight, z }, radius);
      if (Math.abs(ball.y - y) <= gatherHeight && !world.forPlayers.some((solid) => touching(solid, { x, y: y + STEP, z }, radius))) return true;
    }
  }
  return false;
}

/** How far along from a to b the nearest point is, from 0 to 1. */
function along(at: Vec3, a: Vec3, b: Vec3): number {
  const [x, y, z] = [b.x - a.x, b.y - a.y, b.z - a.z];
  return clamp(((at.x - a.x) * x + (at.y - a.y) * y + (at.z - a.z) * z) / (x * x + y * y + z * z), 0, 1);
}

const between = (a: Vec3, b: Vec3, share: number): Vec3 => ({
  x: a.x + (b.x - a.x) * share,
  y: a.y + (b.y - a.y) * share,
  z: a.z + (b.z - a.z) * share,
});

function upright(part: Solid['part'], { a, b }: Wall, bottom: number, top: number, end?: End): Solid {
  const [x, z] = [b.x - a.x, b.z - a.z];
  const square = x * x + z * z;
  return {
    part,
    end,
    thick: 0,
    bounds: boundsOf([a, b]),
    near(at) {
      const share = clamp(((at.x - a.x) * x + (at.z - a.z) * z) / square, 0, 1);
      return { x: a.x + x * share, y: clamp(at.y, bottom, top), z: a.z + z * share };
    },
  };
}

const rod = ({ a, b, radius }: End['frame'][number], end: End): Solid => ({
  part: 'post',
  end,
  thick: radius,
  bounds: boundsOf([a, b]),
  near: (at) => between(a, b, along(at, a, b)),
});

function ring(end: End): Solid {
  const { x, y, z, radius } = end.hoop;
  return {
    part: 'rim',
    end,
    thick: RIM,
    bounds: { left: x - radius, right: x + radius, back: z - radius, front: z + radius },
    near(at) {
      const angle = atan2(at.z - z, at.x - x);
      return { x: x + cos(angle) * radius, y, z: z + sin(angle) * radius };
    },
  };
}

function net(end: End): Solid[] {
  return end.net.slice(1).map((to, i) => {
    const [a, b] = [{ ...(end.net[i] ?? to), z: 0 }, { ...to, z: 0 }];
    const { halfWidth } = end.goal;
    return {
      part: 'net',
      end,
      thick: 0,
      bounds: boundsOf([{ x: a.x, z: -halfWidth }, { x: b.x, z: halfWidth }]),
      near: (at) => ({ ...between(a, b, along({ ...at, z: 0 }, a, b)), z: clamp(at.z, -halfWidth, halfWidth) }),
    };
  });
}

function stand(piece: string, rules: ElementRules, place: Place): Placed {
  const turn = (place.turn * Math.PI) / 180;
  const way = { x: cos(turn), z: -sin(turn) };
  const [length, height, width] = [rules.size.x * place.size, rules.size.y * place.size, rules.size.z * place.size];
  const top = place.y + height;
  const furthest = Math.hypot(length, width) / 2;
  return {
    piece,
    rules,
    way,
    top,
    bounds: { left: place.x - furthest, right: place.x + furthest, back: place.z - furthest, front: place.z + furthest },
    near(at) {
      const [x, z] = [at.x - place.x, at.z - place.z];
      const forward = clamp(x * way.x + z * way.z, -length / 2, length / 2);
      const across = clamp(z * way.x - x * way.z, -width / 2, width / 2);
      return {
        x: place.x + forward * way.x - across * way.z,
        y: clamp(at.y, place.y, top),
        z: place.z + forward * way.z + across * way.x,
      };
    },
  };
}
