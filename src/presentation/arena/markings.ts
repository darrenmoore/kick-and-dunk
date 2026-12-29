import { Color, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial, type Object3D, Vector3 } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { isCalm } from '../library/lettering.ts';
import { moving } from '../scenery/shared/build.ts';
import { pitchOutline } from './outline.ts';
import { neon, neonMaterial, solid, type Step, Strips } from './strips.ts';

const ROUND_PIECES = 64;
/** High enough above the ground not to flicker into it, too low to see. */
const LIFT = 0.012;
/** Before anything else see-through, except the sky. */
const RENDER_ORDER = -10;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** More light round the pitch when the match gets exciting. */
export interface EdgeLight {
  /** From 0 to 1. */
  excite(how: number): void;
  update(seconds: number): void;
}
const lights = new WeakMap<Object3D, EdgeLight>();

/** The one of the edge in a whole floor, whatever the floor. */
export function edgeLight(floor: Object3D): EdgeLight | undefined {
  let found: EdgeLight | undefined;
  floor.traverse((part) => void (found ??= lights.get(part)));
  return found;
}

/** The white lines and the glowing edge, on any floor. Everything is a share of the pitch or the goal. */
export function pitchMarkings(arena: Arena): Group {
  const object = new Group();
  const lines = new Mesh(paintedLines(arena), new MeshLambertMaterial({ vertexColors: true, emissive: arena.colors.lines, emissiveIntensity: 0.25 }));
  lines.receiveShadow = true;
  const edge = new Mesh(glowingEdge(arena), neonMaterial());
  const excited = { value: 0 };
  // Along the sides only: the ends are where everybody is looking for the ball. The light runs along towards both goals.
  const time = moving(edge.material, `
    float side = 1.0 - smoothstep(${(arena.pitch.length * 0.3).toFixed(2)}, ${(arena.pitch.length * 0.42).toFixed(2)}, abs(position.x));
    vColor.rgb *= 1.0 + excited * side * (0.9 + 0.7 * sin(abs(position.x) * 1.3 - time * 5.0));`, { uniforms: { excited } });
  lights.set(edge, {
    excite: (how) => void (excited.value = how),
    update: (seconds) => void (time.value += isCalm() ? 0 : seconds),
  });
  edge.renderOrder = RENDER_ORDER;
  object.add(lines, edge);
  return object;
}

function paintedLines({ pitch, goal, colors }: Arena) {
  const { lineWidth, circle, spot, bigBox, smallBox, arc } = cfg('arenas.markings');
  const strips = new Strips();
  const color = new Color(colors.lines);
  const edges = solid(lineWidth);
  const step = (x: number, z: number, acrossX: number, acrossZ: number): Step =>
    ({ at: new Vector3(x, LIFT, z), across: new Vector3(acrossX, 0, acrossZ), color });

  /** Straight lines meeting at square corners, each corner cut at 45 degrees so none overlap. */
  function line(...points: [x: number, z: number][]) {
    strips.add(points.map(([x, z], i) => {
      const before = points[i - 1] ?? [x, z];
      const after = points[i + 1] ?? [x, z];
      const sum = (a: number, b: number) => Math.sign(a) + Math.sign(b);
      const [dx, dz] = [sum(x - before[0], after[0] - x), sum(z - before[1], after[1] - z)];
      const both = i > 0 && i < points.length - 1 ? 1 : 1 / Math.max(1, Math.hypot(dx, dz));
      return step(x, z, dz * both, -dx * both);
    }), edges);
  }
  function round(x: number, z: number, radius: number, from: number, to: number) {
    const pieces = Math.ceil((ROUND_PIECES * Math.abs(to - from)) / (Math.PI * 2));
    strips.add(Array.from({ length: pieces + 1 }, (_, i) => {
      const angle = from + ((to - from) * i) / pieces;
      return step(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius, Math.cos(angle), Math.sin(angle));
    }), edges);
  }

  const halfLength = pitch.length / 2;
  const halfWidth = pitch.width / 2;
  line([0, -halfWidth], [0, halfWidth]);
  round(0, 0, pitch.width * circle, 0, Math.PI * 2);
  strips.fill(new Vector3(0, LIFT, 0), Array.from({ length: 24 }, (_, i) => {
    const angle = (-i / 24) * Math.PI * 2;
    return new Vector3(Math.cos(angle) * spot, LIFT, Math.sin(angle) * spot);
  }), color);

  const widest = halfWidth - pitch.corner;
  const small = Math.min(widest, goal.width / 2 + pitch.width * smallBox.besideGoal);
  const big = Math.min(widest, Math.max(small + lineWidth * 3, (pitch.width * bigBox.width) / 2));
  const arcRadius = pitch.width * arc.radius;
  const arcFrom = pitch.length * bigBox.length + pitch.length * arc.beyond - arcRadius;
  const reach = Math.acos(Math.min(1, (arcRadius - pitch.length * arc.beyond) / arcRadius));
  for (const end of [-1, 1]) {
    for (const [length, half] of [[bigBox.length, big], [smallBox.length, small]] as const) {
      const x = end * (halfLength - pitch.length * length);
      line([end * halfLength, -half], [x, -half], [x, half], [end * halfLength, half]);
    }
    const facing = end > 0 ? Math.PI : 0;
    round(end * (halfLength - arcFrom), 0, arcRadius, facing - reach, facing + reach);
  }

  const geometry = strips.build();
  geometry.setAttribute('normal', upwards(geometry.getAttribute('position').count));
  return geometry;
}

/** The end colours along the ends, the side colour round the corners, fading to the line colour half way along. */
function glowingEdge(arena: Arena) {
  const { pitch, colors } = arena;
  const { width, glow, strength, middleStrength } = cfg('arenas.edge');
  const ends = { left: new Color(colors.left), right: new Color(colors.right) };
  const sides = new Color(colors.sides);
  const lines = new Color(colors.lines);
  const halfLength = pitch.length / 2;

  const outline = pitchOutline(arena);
  const points = outline.flatMap((from, i) => {
    const to = outline[i + 1];
    if (!to) return [from];
    // Long sides are cut up so that the colour can change along them.
    const pieces = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z) / 0.5));
    return Array.from({ length: pieces }, (_, j) => ({
      ...from, x: from.x + ((to.x - from.x) * j) / pieces, z: from.z + ((to.z - from.z) * j) / pieces,
    }));
  });

  const strips = new Strips();
  strips.add(points.map(({ x, z, outX, outZ }) => {
    const endness = smooth(Math.min(1, Math.max(0, (Math.abs(outX) - 0.35) / 0.6)));
    const along = Math.abs(x) / (halfLength - pitch.corner);
    const middle = Math.abs(outZ) < 1 ? 0 : 1 - smooth(Math.min(1, Math.max(0, (along - 0.45) / 0.5)));
    const color = sides.clone().lerp(x < 0 ? ends.left : ends.right, endness).lerp(lines, middle);
    return {
      at: new Vector3(x, LIFT, z),
      across: new Vector3(outX, 0, outZ),
      color,
      strength: strength + (middleStrength - strength) * middle,
    };
  }), neon(width, glow, 1));
  return strips.build();
}

function upwards(count: number) {
  return new Float32BufferAttribute(Array.from({ length: count }, () => [0, 1, 0]).flat(), 3);
}
