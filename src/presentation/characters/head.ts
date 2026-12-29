import { Vector3 } from 'three';
import { FACE, PAINTED, uvIn } from './artwork.ts';
import { type Look, sides } from './look.ts';
import { lerp, type Paint, type Sculpt, shade, type Surface } from './shapes.ts';

// Everything here is in head radii with the middle of the head at the origin. Directions are in
// degrees: `turn` is 0 at the nose and 90 at the left ear, `rise` is 90 at the crown.

export const RAD = Math.PI / 180;

/** The skin of the head, or a point `lift` above it. */
export function onHead(turn: number, rise: number, lift: number, out: Vector3): Vector3 {
  const up = Math.sin(rise * RAD);
  const flat = Math.cos(rise * RAD);
  const jaw = Math.max(0, -up);
  const r = 1 + lift;
  return out.set(
    Math.sin(turn * RAD) * flat * (1 - 0.22 * jaw * jaw) * r,
    up * (up < 0 ? 0.93 : 1) * r,
    Math.cos(turn * RAD) * flat * 0.96 * r,
  );
}

export function headPoint(turn: number, rise: number, lift = 0): readonly [number, number, number] {
  const p = onHead(turn, rise, lift, new Vector3());
  return [p.x, p.y, p.z];
}

/** A level around the head that can tip, so a band sits high at the front and low at the back. */
export interface Level { front: number; back: number }

const levelAt = ({ front, back }: Level, z: number) => lerp(back, front, (z + 1) / 2);

/** The rise at which a level crosses the head in one direction. */
export function riseAt(level: Level, turn: number, offset = 0): number {
  const z = Math.cos(turn * RAD);
  let y = 0;
  for (let i = 0; i < 4; i++) {
    y = Math.min(0.99, Math.max(-0.99, levelAt(level, z * Math.sqrt(1 - y * y)) + offset));
  }
  return Math.asin(y) / RAD;
}

/** Keeps hair under a band or a hat, whatever the style: it gets pressed in where the thing sits. */
export type HairLimit = (p: Vector3) => void;

/** Deep enough in the head that the outline around the hair stays hidden too. */
const INSIDE = 0.9;

export function pressedBy(level: Level, half: number, tight: number, hat = false): HairLimit {
  return (p) => {
    const r = p.length();
    const above = p.y - levelAt(level, p.z);
    // Hair hanging well clear of the head passes behind a band untouched.
    if (!hat && r > 1.5) return;
    const free = hat ? Math.max(0, -above - half) : Math.max(0, Math.abs(above) - half);
    // Fringes end just under the rim. Let out again there, their tips would show as cut-off stubs.
    const front = above < half * 0.7 && p.z > r * 0.65;
    const limit = front ? INSIDE : tight + free * (hat ? 0.8 : 1.6);
    if (r > limit) p.multiplyScalar(limit / r);
  };
}

/** A strap all the way around the head. */
export function strap(
  sculpt: Sculpt, paint: Paint, level: Level, half: number, lift: number,
  /** Degrees left open either side of the nose, for a strap that joins onto something at the front. */
  open = 0,
): void {
  sculpt.add(paint, (u, v, out) => {
    const turn = lerp(open, 360 - open, u);
    const bulge = Math.sin(Math.min(1, Math.max(0, v)) * Math.PI) ** 0.35;
    onHead(turn, riseAt(level, turn, lerp(half, -half, v)), lerp(0, lift, bulge), out);
  }, { around: 24, along: 4 });
}

/** A rim that follows the head: `path` gives the turn and rise for t from 0 to 1. */
export function loopOnHead(
  sculpt: Sculpt, paint: Paint, path: (t: number) => readonly [turn: number, rise: number],
  thickness: number, lift: number, segments = 24,
): void {
  const c = new Vector3();
  const t = new Vector3();
  const n = new Vector3();
  const b = new Vector3();
  const surface: Surface = (u, v, out) => {
    onHead(...path(v), lift, c);
    onHead(...path(v + 0.002), lift, t).sub(c).normalize();
    n.copy(c).addScaledVector(t, -c.dot(t)).normalize();
    b.crossVectors(n, t);
    const a = u * Math.PI * 2;
    out.copy(c).addScaledVector(n, Math.cos(a) * thickness).addScaledVector(b, Math.sin(a) * thickness);
  };
  sculpt.add(paint, surface, { around: 6, along: segments });
}

export function sculptHead(sculpt: Sculpt, { skin }: Look): void {
  sculpt.add(skin, (u, v, out) => onHead(u * 360, 90 - v * 180, 0, out), { around: 24, along: 12 });

  const { left, right, top, bottom } = FACE.area;
  sculpt.add(PAINTED, (u, v, out) => onHead(lerp(left, right, u), lerp(top, bottom, v), 0.012, out),
    { around: 14, along: 11, uv: uvIn(FACE) });

  sculpt.ball(skin, headPoint(0, -15, 0), [0.075, 0.06, 0.075], { around: 8, along: 5 });
  for (const [, sign] of sides) {
    sculpt.ball(skin, headPoint(sign * 93, -8, 0.03), [0.09, 0.2, 0.15], { around: 10, turn: [0, sign * 0.35, 0] });
    sculpt.ball(shade(skin, -0.22), headPoint(sign * 88, -8, 0.08), [0.05, 0.12, 0.085],
      { around: 7, along: 4, turn: [0, sign * 0.35, 0] });
  }
}
