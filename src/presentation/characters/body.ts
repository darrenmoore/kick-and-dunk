import { type Color, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import { NUMBER, PAINTED, uvIn } from './artwork.ts';
import { type Look, type Parts, sides } from './look.ts';
import { along, contrast, lerp, type Sculpt, shade, smoothstep } from './shapes.ts';

// Sizes are in body heights, each about its own joint.

/** Shirt outline from the collar down: height above the hips, half width, half depth. */
const TORSO = {
  height: [0.258, 0.244, 0.214, 0.155, 0.095, 0.06, 0.036, 0.028, 0.03],
  width: [0.036, 0.058, 0.114, 0.126, 0.112, 0.113, 0.124, 0.112, 0],
  depth: [0.036, 0.052, 0.072, 0.089, 0.088, 0.09, 0.098, 0.088, 0],
};
/** Trainer above the sole, from the ankle down: height, half width, and how far the toe and heel reach. */
const TRAINER = {
  height: [0.036, 0.022, 0.004, -0.012, -0.026, -0.042],
  width: [0.043, 0.05, 0.052, 0.056, 0.06, 0.061],
  toe: [0.044, 0.053, 0.074, 0.106, 0.121, 0.124],
  heel: [0.05, 0.057, 0.06, 0.063, 0.066, 0.066],
};
/** Rounds the body towards a box, so the chest is broad and flat enough for a number. */
const TORSO_SQUARE = 0.82;

function torsoPoint(turn: number, v: number, build: number, out: Vector3): Vector3 {
  const s = Math.sin(turn);
  const c = Math.cos(turn);
  const at = Math.min(1, Math.max(0, v));
  return out.set(
    Math.sign(s) * Math.abs(s) ** TORSO_SQUARE * along(TORSO.width, at) * build,
    along(TORSO.height, at),
    Math.sign(c) * Math.abs(c) ** TORSO_SQUARE * along(TORSO.depth, at) * lerp(1, build, 0.7),
  );
}

function sculptTorso(sculpt: Sculpt, look: Look) {
  const { build } = look;
  sculpt.add(look.shirt, (u, v, out) => torsoPoint(u * Math.PI * 2, v, build, out), { around: 18, along: 10 });
  sculpt.lathe(look.skin, [0, 0, 0], [[0.29, 0.044], [0.25, 0.045], [0.23, 0.05]], { along: 2 });
  sculpt.lathe(look.trim, [0, 0, 0],
    [[0.25, 0.044], [0.257, 0.05], [0.252, 0.058], [0.242, 0.062], [0.235, 0.056]], { along: 5 });

  const number = (middle: number, half: number, top: number, bottom: number) =>
    sculpt.add(PAINTED, (u, v, out) => torsoPoint(middle + lerp(-half, half, u), lerp(top, bottom, v), build, out),
      { around: 7, along: 5, lift: 0.003, uv: uvIn(NUMBER) });
  number(0, 0.55, 0.3, 0.55);
  number(Math.PI, 0.78, 0.25, 0.62);
}

/** `v` runs down the trainer. A `wrap` past 1 makes something that goes around it. */
function trainerPoint(turn: number, v: number, ankle: number, wrap: number, out: Vector3): Vector3 {
  const s = Math.sin(turn);
  const c = Math.cos(turn);
  // Only the collar grows with the leg inside it, or the feet of a wide player overlap.
  const collar = lerp(Math.max(1, ankle), 1, smoothstep(0, 0.6, v)) * wrap;
  return out.set(
    Math.sign(s) * Math.abs(s) ** 0.8 * along(TRAINER.width, v) * collar,
    along(TRAINER.height, v),
    Math.sign(c) * Math.abs(c) ** 0.8 * along(c > 0 ? TRAINER.toe : TRAINER.heel, v) * collar,
  );
}

function sculptTrainer(ankle: Sculpt, { shoes, soles, laces, socks, girth }: Look) {
  const wrap = (turn: number, v: number, out: Vector3) => trainerPoint(turn, v, girth, 1, out);
  ankle.ball(socks, [0, 0.016, -0.002], [0.042 * girth, 0.034, 0.042 * girth], { around: 8, along: 3 });
  ankle.add(shoes, (u, v, out) => wrap(u * Math.PI * 2, v, out), { around: 16, along: 6, exact: true });
  ankle.add(laces, (u, v, out) => wrap(lerp(-1.1, 1.1, u), lerp(0.58 + 0.3 * (2 * u - 1) ** 2, 1, v), out),
    { around: 10, along: 2, lift: 0.004 });

  const sole = { height: [-0.02, -0.027, -0.033, -0.05, -0.067, -0.07, -0.07], wrap: [0.96, 1.06, 1.1, 1.12, 1.12, 1.04, 0] };
  ankle.add((_, v) => (v < 0.2 ? laces : soles), (u, v, out) => {
    trainerPoint(u * Math.PI * 2, 1, girth, along(sole.wrap, v), out).y = along(sole.height, v);
  }, { around: 16, along: 6, exact: true });

  const at = new Vector3();
  for (const v of [0.24, 0.38, 0.52]) {
    wrap(0, v, at);
    ankle.ball(laces, [0, at.y + 0.002, at.z], [0.031, 0.0065, 0.008], { around: 5, along: 3, turn: [0.6, 0, 0] });
  }
  wrap(0, 0, at);
  ankle.ball(shoes, [0, at.y + 0.002, at.z], [0.027, 0.023, 0.011], { around: 7, along: 4, turn: [0.25, 0, 0] });
}

function sculptLeg(hip: Sculpt, knee: Sculpt, ankle: Sculpt, look: Look, sign: number) {
  const g = look.girth;
  const p = cfg('characters.proportions');
  const thigh = p.knee - p.hip;
  const shin = p.ankle - p.knee;
  const { skin, shorts, socks } = look;
  const inside = shade(shorts, -0.45);

  hip.rod(skin, [[0, 0, 0], [0, thigh / 2, 0], [0, thigh, 0]], [0.05 * g, 0.05 * g, 0.043 * g], { around: 10, along: 2 });
  hip.lathe(shorts, [0, 0, 0], [
    [0.055, 0], [0.045, 0.034 * g], [0.012, 0.06 * g], [-0.04, 0.068 * g], [-0.092, 0.077 * g], [-0.1, 0.073 * g],
  ], { around: 14, along: 6 });
  hip.lathe(inside, [0, 0, 0], [[-0.1, 0.073 * g], [-0.092, 0.064 * g], [-0.05, 0.05 * g]], { around: 14, along: 2 });
  const stripe = contrast(shorts, look.trim, look.shirt);
  hip.lathe(stripe, [0, 0, 0],
    [[0.012, 0.06 * g], [-0.04, 0.068 * g], [-0.092, 0.077 * g]],
    { around: 2, along: 4, lift: 0.0035, span: { u: [sign * 0.25 - 0.035, sign * 0.25 + 0.035] } });

  knee.ball(skin, [0, 0, 0], [0.045 * g, 0.045 * g, 0.046 * g], { around: 9, along: 4 });
  knee.rod(skin, [[0, 0, 0], [0, shin * 0.6, 0]], [0.043 * g, 0.04 * g], { around: 10, along: 2 });
  const sock = [
    [-0.03, 0.038 * g], [-0.034, 0.047 * g], [-0.06, 0.051 * g], [-0.085, 0.049 * g], [-0.11, 0.044 * g], [shin, 0.042 * g],
  ] as const;
  knee.lathe(socks, [0, 0, -0.003], sock, { along: 6 });
  const stripes = contrast(socks, look.trim, look.shirt);
  for (const top of [0.22, 0.42]) {
    knee.lathe(stripes, [0, 0, -0.003], sock, { along: 2, lift: 0.003, span: { v: [top, top + 0.11] } });
  }
  sculptTrainer(ankle, look);
}

/** A fist hanging from the wrist, thumb to the front. `size` above 1 makes a glove that covers it. */
export function sculptHand(elbow: Sculpt, color: Color, sign: number, size: number): void {
  const y = -cfg('characters.proportions.forearm') - 0.018;
  elbow.ball(color, [0, y, 0], [0.036 * size, 0.043 * size, 0.043 * size], { square: 0.88, around: 10 });
  for (const n of [-1, 0, 1]) {
    elbow.ball(color, [-sign * 0.014 * size, y - 0.026 * size, n * 0.022 * size],
      [0.028 * size, 0.019 * size, 0.014 * size], { around: 6, along: 4 });
  }
  elbow.ball(color, [-sign * 0.016 * size, y + 0.004, 0.038 * size], [0.015 * size, 0.026 * size, 0.017 * size],
    { around: 7, along: 5, turn: [0.5, 0, 0] });
}

function sculptArm(shoulder: Sculpt, elbow: Sculpt, look: Look, sign: number) {
  const g = look.girth;
  const { upperArm, forearm } = cfg('characters.proportions');
  const { skin, shirt, trim } = look;
  const inside = shade(trim, -0.45);

  shoulder.rod(skin, [[0, 0, 0], [0, -upperArm, 0]], [0.04 * g, 0.035 * g], { around: 10, along: 1 });
  shoulder.lathe(shirt, [0, 0, 0],
    [[0.04, 0], [0.031, 0.028 * g], [0.006, 0.045 * g], [-0.025, 0.05 * g], [-0.052, 0.052 * g]], { along: 5 });
  shoulder.lathe(trim, [0, 0, 0],
    [[-0.045, 0.05 * g], [-0.05, 0.055 * g], [-0.076, 0.058 * g], [-0.083, 0.054 * g]], { along: 4 });
  shoulder.lathe(inside, [0, 0, 0], [[-0.083, 0.054 * g], [-0.075, 0.046 * g], [-0.05, 0.038 * g]], { along: 2 });

  elbow.ball(skin, [0, 0, 0], [0.0365 * g, 0.0365 * g, 0.0365 * g], { around: 9, along: 4 });
  elbow.rod(skin, [[0, 0, 0], [0, -forearm / 2, 0], [0, -forearm, 0]], [0.035 * g, 0.036 * g, 0.029 * g],
    { around: 10, along: 4 });
  sculptHand(elbow, skin, sign, lerp(1, g, 0.6));
}

export function sculptBody(parts: Parts, look: Look): void {
  const { build } = look;
  parts.hips.ball(look.shorts, [0, 0.004, 0], [0.118 * build, 0.07, 0.096 * lerp(1, build, 0.7)], { square: 0.85, around: 16 });
  sculptTorso(parts.spine, look);
  for (const [side, sign] of sides) {
    sculptLeg(parts[`${side}Hip`], parts[`${side}Knee`], parts[`${side}Ankle`], look, sign);
    sculptArm(parts[`${side}Shoulder`], parts[`${side}Elbow`], look, sign);
  }
}
