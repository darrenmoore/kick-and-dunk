import {
  type BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, type Material, Mesh,
  MeshBasicMaterial, PlaneGeometry, Quaternion, RepeatWrapping, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { arenaShape, type End } from '../../simulation/arena_shape.ts';
import { drawn, joined, painted, toon } from '../scenery/shared/build.ts';
import type { BuiltPiece } from './piece.ts';
import { neon, neonMaterial, solid, type Step, Strips } from './strips.ts';

const FRAME = '#f5f0ff';
const FRAME_BACK = '#b9b0d8';
const STEEL = '#2f2748';
const BOARD = '#151a3e';
const RIM = '#ff6a1f';
const CROWN = '#ffc23a';

export const POST = 0.085;
const BAR = 0.04;
const RIM_THICK = 0.035;
/** Metres between the threads of a net. */
const MESH = 0.17;
const NET_DEPTH = 0.62;

/** How much of the reaction to a goal the frame gets when it is only hit. */
const CLANG = 0.85;

const UP = new Vector3(0, 1, 0);

/** Which end a shape belongs to, and which way each of its points is thrown when someone scores there. */
function reacting(geometry: BufferGeometry, { side }: End, push: (at: Vector3) => Vector3 | undefined): BufferGeometry {
  const position = geometry.getAttribute('position');
  const at = new Vector3();
  const pushes: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const { x, y, z } = push(at.fromBufferAttribute(position, i)) ?? { x: 0, y: 0, z: 0 };
    pushes.push(x, y, z);
  }
  geometry.setAttribute('push', new Float32BufferAttribute(pushes, 3));
  geometry.setAttribute('end', new Float32BufferAttribute(new Array(position.count).fill(side === 'left' ? 0 : 1), 1));
  return geometry;
}

const still = () => undefined;

/** How far through its reaction each end is: x is the left end and y the right. */
interface Reactions { throw: { value: Vector2 }; flash: { value: Vector2 } }

function react(material: Material, reactions: Reactions, moves: boolean): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { thrown: reactions.throw, flash: reactions.flash });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float end;
        ${moves ? 'attribute vec3 push;' : ''}
        uniform vec2 thrown;
        uniform vec2 flash;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${moves ? 'transformed += push * mix(thrown.x, thrown.y, end);' : 'vColor.rgb *= 1.0 + mix(flash.x, flash.y, end);'}`);
  };
  material.customProgramCacheKey = () => `goals ${moves}`;
}

function tube(from: Vector3, to: Vector3, radius: number, color: string): BufferGeometry {
  const along = to.clone().sub(from);
  return painted(
    new CapsuleGeometry(radius, along.length(), 3, 10)
      .applyQuaternion(new Quaternion().setFromUnitVectors(UP, along.normalize()))
      .translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2),
    color,
  );
}

function path(points: readonly Vector3[], radius: number, color: string): BufferGeometry[] {
  return points.slice(1).map((to, i) => tube(points[i] ?? to, to, radius, color));
}

/** Both goals and both hoops, exactly where arenaShape() says a shot counts. */
export function buildGoals(arena: Arena): BuiltPiece {
  const { ends } = arenaShape(arena);
  const reactions: Reactions = { throw: { value: new Vector2() }, flash: { value: new Vector2() } };
  const solids: BufferGeometry[] = [];
  const nets: BufferGeometry[] = [];
  const lights = new Strips();

  for (const end of ends) {
    solids.push(...goalFrame(end), ...hoopFrame(end));
    nets.push(...goalNet(end), hoopNet(end));
    boardLights(lights, end, end.side === 'left' ? arena.colors.left : arena.colors.right);
  }

  const metal = toon();
  react(metal, reactions, true);
  const frames = new Mesh(joined(solids), metal);
  frames.castShadow = true;

  const threads = new MeshBasicMaterial({ alphaMap: netting(), color: '#f7f3ff', transparent: true, side: DoubleSide, depthWrite: false });
  react(threads, reactions, true);
  const glow = neonMaterial();
  react(glow, reactions, false);

  const object = new Group().add(frames, new Mesh(joined(nets), threads), new Mesh(lights.build(), glow));
  // Counts down to 0 at each end after a score, or from half way after a shot against the frame.
  const left = { left: 0, right: 0 };

  return {
    object,
    onScore: (side) => void (left[side] = 1),
    onClang: (side) => void (left[side] = Math.max(left[side], CLANG)),
    update(seconds) {
      const reaction = cfg('arenas.reaction');
      for (const [side, axis] of [['left', 'x'], ['right', 'y']] as const) {
        left[side] = Math.max(0, left[side] - seconds / reaction.seconds);
        const t = 1 - left[side];
        // Out with the ball first and furthest, then back past rest by a quarter as much.
        reactions.throw.value[axis] = left[side] ** 3 * Math.sin(t * 10);
        reactions.flash.value[axis] = left[side] ** 2 * reaction.flash;
      }
    },
  };
}

function goalFrame(end: End): BufferGeometry[] {
  const { direction, goal: { x, halfWidth, height, depth } } = end;
  const at = (out: number, y: number, z: number) => new Vector3(x + direction * out, y, z);
  // The posts stand outside the mouth, so that the gap between them is the size a shot has to fit.
  const side = halfWidth + POST;
  const top = height + POST;
  const parts = [...path([at(0, 0, -side), at(0, top, -side), at(0, top, side), at(0, 0, side)], POST, FRAME)];
  for (const z of [-side, side]) {
    parts.push(...path([at(0, top, z), at(depth * 0.4, top, z), at(depth, BAR, z), at(0, BAR, z)], BAR, FRAME_BACK));
  }
  parts.push(tube(at(depth, BAR, -side), at(depth, BAR, side), BAR, FRAME_BACK));
  parts.push(tube(at(depth * 0.4, top, -side), at(depth * 0.4, top, side), BAR, FRAME_BACK));
  // Fixed in the ground, so the higher up, the more it shakes.
  const { frame } = cfg('arenas.reaction');
  return parts.map((part) => reacting(part.deleteAttribute('uv'), end, (point) => new Vector3((direction * frame * point.y) / top, 0, 0)));
}

/** The net from the bar back and down to the ground, and a side piece at each post. */
function goalNet(end: End): BufferGeometry[] {
  const { direction, goal: { x, halfWidth, height, depth } } = end;
  const { net } = cfg('arenas.reaction');
  const side = halfWidth + POST;
  const top = height + POST;
  const bend = 0.4;
  const slope = Math.hypot(depth * (1 - bend), top);
  const share = (depth * bend) / (depth * bend + slope);
  // From the bar (0) to the ground (1): first straight back, then down the slope, hanging a little slack.
  const down = (t: number) => {
    const out = t < share ? (t / share) * bend : bend + ((t - share) / (1 - share)) * (1 - bend);
    const y = t < share ? 1 : 1 - (t - share) / (1 - share);
    return { out: out * depth, y: y * top };
  };

  const back = new PlaneGeometry(side * 2, depth * bend + slope, 16, 14);
  bendInto(back, (u, v, out) => {
    const t = 1 - v;
    const { out: away, y } = down(t);
    const slack = Math.sin(t * Math.PI) * Math.abs(Math.sin(u * Math.PI)) ** 0.6;
    out.set(x + direction * (away - slack * 0.1), Math.max(0.01, y - slack * 0.17), (u - 0.5) * 2 * side);
  });
  reacting(back, end, (at) => {
    const middle = Math.cos((at.z / side) * (Math.PI / 2)) * Math.sin(Math.min(1, at.y / top) * Math.PI * 0.8 + 0.3);
    return new Vector3(direction * net * middle, net * 0.35 * middle, 0);
  });

  const sides = [-1, 1].map((which) => {
    const flat = new PlaneGeometry(depth, top, 8, 8);
    bendInto(flat, (u, v, out) => {
      const away = u * depth;
      const roof = away < depth * bend ? top : top * (1 - (away - depth * bend) / (depth * (1 - bend)));
      const slack = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.06;
      out.set(x + direction * away, roof * v, which * (side - slack));
    });
    // The threads run straight up, so squashing the net under the slope must not squash them too.
    threadsPerMetre(flat, (at) => [Math.abs(at.x - x), at.y]);
    return reacting(flat, end, (at) => new Vector3(0, 0, which * net * 0.25 * Math.sin(Math.min(1, at.y / top) * Math.PI)));
  });
  return [back, ...sides].map(netOnly);
}

function hoopNet(end: End): BufferGeometry {
  const { hoop } = end;
  const { net } = cfg('arenas.reaction');
  // An even number, or the crossed threads would not meet where the net joins up.
  const around = Math.max(4, Math.round((Math.PI * hoop.radius) / (MESH * 2.2))) * 2;
  const geometry = new PlaneGeometry(1, 1, 24, 6);
  bendInto(geometry, (u, v, out) => {
    const down = 1 - v;
    const radius = hoop.radius * (1 - 0.42 * Math.sin((down * Math.PI) / 2) + 0.05 * down ** 4);
    const angle = u * Math.PI * 2;
    out.set(hoop.x + Math.cos(angle) * radius, hoop.y - down * NET_DEPTH, hoop.z + Math.sin(angle) * radius);
  });
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const [a, b] = [uv.getX(i) * around, uv.getY(i) * 2];
    uv.setXY(i, (a + b) / 2, (a - b) / 2);
  }
  return netOnly(reacting(geometry, end, (at) => {
    const down = (hoop.y - at.y) / NET_DEPTH;
    return new Vector3((hoop.x - at.x) * net * down * 1.6, -net * down, (hoop.z - at.z) * net * down * 1.6);
  }));
}

function bendInto(geometry: PlaneGeometry, surface: (u: number, v: number, out: Vector3) => void): void {
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const { width, height } = geometry.parameters;
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    const [u, v] = [uv.getX(i), uv.getY(i)];
    surface(u, v, point);
    position.setXYZ(i, point.x, point.y, point.z);
    uv.setXY(i, (u * width) / MESH, (v * height) / MESH);
  }
}

function threadsPerMetre(geometry: BufferGeometry, across: (at: Vector3) => [number, number]): void {
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const at = new Vector3();
  for (let i = 0; i < position.count; i++) {
    const [u, v] = across(at.fromBufferAttribute(position, i));
    uv.setXY(i, u / MESH, v / MESH);
  }
}

const netOnly = (geometry: BufferGeometry) => geometry.deleteAttribute('normal');

/** One square of net. White is thread. */
function netting() {
  const map = drawn(64, 64, (pen) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, 64, 64);
    pen.strokeStyle = '#ffffff';
    pen.lineWidth = 15;
    pen.strokeRect(0, 0, 64, 64);
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  return map;
}

/** The middle of the board, the way along it, and the way it faces. */
function boardPlaces({ board, hoop }: End) {
  const a = new Vector3(board.a.x, 0, board.a.z);
  const b = new Vector3(board.b.x, 0, board.b.z);
  const across = b.clone().sub(a);
  const width = across.length();
  across.normalize();
  const middle = a.add(b).multiplyScalar(0.5).setY((board.bottom + board.top) / 2);
  const facing = new Vector3(hoop.x, middle.y, hoop.z).sub(middle).normalize();
  return { across, middle, facing, width, height: board.top - board.bottom };
}

function hoopFrame(end: End): BufferGeometry[] {
  const { hoop, goal, direction } = end;
  const { middle, facing, width, height } = boardPlaces(end);
  const thick = 0.07;
  const slab = new CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1)
    .rotateY(Math.PI / 4).scale(width, height, thick)
    .rotateY(Math.atan2(facing.x, facing.z))
    .translate(middle.x, middle.y, middle.z).translate(-facing.x * thick * 0.55, 0, -facing.z * thick * 0.55);
  const flat = [painted(slab, BOARD)];

  // Stands behind the goal and leans over it to hold the board up.
  const foot = new Vector3(goal.x + direction * (goal.depth + 0.25), 0, middle.z);
  const elbow = foot.clone().setY(middle.y - 0.35);
  const back = middle.clone().addScaledVector(facing, -thick);
  flat.push(...path([foot, elbow, back], 0.085, STEEL));
  flat.push(tube(elbow.clone().setY(middle.y - 1.1), back.clone().setY(middle.y - height * 0.35), 0.05, STEEL));

  const rim = [
    painted(new TorusGeometry(hoop.radius, RIM_THICK, 8, 32).rotateX(Math.PI / 2).translate(hoop.x, hoop.y, hoop.z), RIM),
    painted(new SphereGeometry(0.09, 8, 6).translate(
      hoop.x - facing.x * (hoop.radius + 0.06), hoop.y - 0.03, hoop.z - facing.z * (hoop.radius + 0.06)), RIM),
  ];
  const { hoop: dip } = cfg('arenas.reaction');
  const reach = hoop.radius * 2;
  return [
    ...flat.map((part) => reacting(part.deleteAttribute('uv'), end, still)),
    // Hinged at the board: the further out, the further down.
    ...rim.map((part) => reacting(part.deleteAttribute('uv'), end, (at) => {
      const out = (at.x - hoop.x) * facing.x + (at.z - hoop.z) * facing.z + hoop.radius;
      return new Vector3(0, (-dip * Math.max(0, out)) / reach, 0);
    })),
  ];
}

/** The glowing frame, the box to aim at and a crown, drawn on the front of the board. */
function boardLights(strips: Strips, end: End, team: string): void {
  const { middle, across, facing, width, height } = boardPlaces(end);
  const { glow, glowStrength } = cfg('arenas.backboard');
  const number = end.side === 'left' ? 0 : 1;
  const white = new Color('#ffffff');
  const ink = new Color(team);
  const on = (right: number, up: number, off = 0.012) =>
    middle.clone().addScaledVector(across, right).addScaledVector(UP, up).addScaledVector(facing, off);

  /** A box with cut-off corners. The slanted sides are short enough to look round. */
  function box(right: number, up: number, w: number, h: number, cut: number, color: Color): Step[] {
    const corners: Step[] = [];
    for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) {
      for (let i = 0; i <= 4; i++) {
        const angle = (from + i / 4) * (Math.PI / 2);
        const out = new Vector3().addScaledVector(across, Math.cos(angle)).addScaledVector(UP, Math.sin(angle));
        corners.push({ at: on(right + sx * (w / 2 - cut), up + sy * (h / 2 - cut)).addScaledVector(out, cut), across: out, color });
      }
    }
    return [...corners, ...corners.slice(0, 1)];
  }

  const round = 0.14;
  strips.add(box(0, 0, width, height, round, ink), neon(0.075, glow, glowStrength, round - 0.04), number);
  strips.add(box(0, 0, width, height, round, ink.clone().lerp(white, 0.75)), solid(0.028), number);
  strips.add(box(0, -height * 0.16, width * 0.34, height * 0.38, 0.02, new Color(RIM).lerp(white, 0.15)), solid(0.05), number);

  const crown = [[-0.5, -0.32], [0.5, -0.32], [0.62, 0.3], [0.26, 0], [0, 0.45], [-0.26, 0], [-0.62, 0.3]] as const;
  const size = height * 0.24;
  strips.fill(on(0, height * 0.21), crown.map(([x, y]) => on(x * size, height * 0.24 + y * size)), new Color(CROWN), number);
}
