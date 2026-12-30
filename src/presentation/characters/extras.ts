import { Color, Euler, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import type { FacePaint } from './artwork.ts';
import { sculptHand } from './body.ts';
import { oval } from './faces.ts';
import { type HairLimit, headPoint, type Level, loopOnHead, onHead, pressedBy, RAD, riseAt, strap } from './head.ts';
import { type Look, type Parts, sides } from './look.ts';
import { along, contrast, lerp, type Point, type Sculpt, shade, smoothstep } from './shapes.ts';

/** Where something is worn. In My player there is room for one thing in each. A player's file may have any mix. */
export const WORN_PLACES = ['hat', 'eyes', 'face', 'neck', 'hands', 'back'] as const;
export type WornPlace = (typeof WORN_PLACES)[number];

export interface ExtraPart {
  label: string;
  worn: WornPlace;
  build?(parts: Parts, look: Look): void;
  /** Presses the hair in where this sits, so it fits every hair style. */
  hair?: HairLimit;
  /** Drawn over the finished face. */
  paint?: FacePaint;
  /** How many times bigger this makes the hands, so they rest on the ground and not in it. */
  hands?: number;
}

/** How much bigger gloves make a hand. */
const GLOVE = 1.36;
const CAP: Level = { front: 0.47, back: 0.2 };
const BEANIE: Level = { front: 0.5, back: 0.06 };
const HEADBAND: Level = { front: 0.56, back: 0.2 };
const GOGGLES: Level = { front: -0.02, back: 0.06 };
const RAISED: Level = { front: 0.68, back: 0.16 };
const FLOWERS: Level = { front: 0.6, back: 0.3 };
const CROWN: Level = { front: 0.7, back: 0.5 };

/** Room for a thin band over the top of the head, from ear to ear. */
const underBand: HairLimit = (p) => {
  const r = p.length();
  const limit = 1.12 + Math.max(0, Math.abs(p.z) - 0.25) * 3;
  if (r > limit) p.multiplyScalar(limit / r);
};

/** A star with rounded points: how far out it is at `t` from 0 to 1 round it, from `inner` to 1. The first point is at the top. */
const starAt = (t: number, inner: number, points = 5) => lerp(inner, 1, (0.5 + 0.5 * Math.cos(t * points * Math.PI * 2)) ** 1.4);

/** Flat on the head, facing outwards: petals round a middle. */
function flower(head: Sculpt, [turn, rise]: readonly [number, number], lift: number, size: number, petals: Color, middle: Color) {
  const [center, out] = [new Vector3(...headPoint(turn, rise, lift)), new Vector3()];
  const [right, up] = [new Vector3(), new Vector3()];
  const outwards = center.clone().normalize();
  right.set(0, 1, 0).cross(outwards).normalize();
  up.crossVectors(outwards, right);
  const place = (a: number, r: number, high: number) => out.copy(center).addScaledVector(right, Math.sin(a) * r).addScaledVector(up, Math.cos(a) * r).addScaledVector(outwards, high);
  const dark = shade(petals, -0.22);
  head.add((_, v) => (v < 0.45 ? dark : petals), (u, v, at) => {
    const a = (1 - u) * Math.PI * 2;
    const petal = 0.66 + 0.34 * Math.abs(Math.cos(a * 2.5));
    at.copy(place(a, size * petal * Math.sin(Math.min(1, v) * Math.PI * 0.5), size * 0.5 * Math.sin(Math.min(1, v * 1.02) * Math.PI) + 0.02));
  }, { around: 20, along: 3 });
  head.ball(middle, place(0, 0, size * 0.24).toArray(), [size * 0.3, size * 0.3, size * 0.3], { around: 7, along: 4 });
}

/** An egg-shaped path around both eyes, dipping over the nose. */
const goggleRim = (t: number) => {
  const a = t * Math.PI * 2;
  const s = Math.sin(a);
  const c = Math.cos(a);
  const nose = c < 0 ? 7 * smoothstep(0.45, 0, Math.abs(s)) : 0;
  return [Math.sign(s) * Math.abs(s) ** 0.6 * 39, -3 + Math.sign(c) * Math.abs(c) ** 0.6 * 17.5 + nose] as const;
};

/** Every extra, by the name saved in a player's file. Add one here and it shows up in the tool. */
export const extraParts: Record<string, ExtraPart> = {
  // Worn backwards, so the peak never hides the face, and askew, so the peak shows from the front.
  cap: {
    label: 'Cap',
    worn: 'hat',
    hair: pressedBy(CAP, 0.1, 1.02, true),
    build({ head }, { accent, trim, shirt, hair }) {
      const under = shade(accent, -0.35);
      const piping = contrast(accent, trim, shirt);
      const crown = (turn: number, v: number, lift: number, out: Vector3) =>
        onHead(turn, lerp(90, riseAt(CAP, turn), v), along([0.31, 0.33, 0.33, 0.29, 0.21, 0.13], v) + lift, out);
      head.add(accent, (u, v, out) => crown(u * 360, v, 0, out), { around: 28, along: 9 });
      strap(head, under, { front: CAP.front + 0.02, back: CAP.back + 0.02 }, 0.045, 0.18);
      for (let seam = 0; seam < 6; seam++) {
        head.add(under, (u, v, out) => crown(30 + seam * 60 + (u - 0.5) * 5 / Math.max(0.15, v), lerp(0.03, 0.95, v), 0.008, out),
          { around: 1, along: 7 });
      }
      head.ball(piping, headPoint(0, 90, 0.31), [0.14, 0.08, 0.14], { around: 8, along: 4 });

      const askew = new Euler(0, -0.6, 0);
      head.warped((p) => {
        p.y += 0.2 - 0.24 * p.x * p.x - 0.3 * (p.z + 1);
        p.applyEuler(askew);
      }).ball((_, v) => (v > 0.5 ? under : accent), [0, 0, -1.3], [0.84, 0.07, 0.86], { square: 0.8, around: 20, along: 6 });

      // The gap above the strap, which is what says "backwards cap" from the front.
      const gap = (t: number) => {
        const a = t * Math.PI * 2;
        return [Math.sin(a) * 25, 42 + Math.max(-0.25, Math.cos(a)) * 19] as const;
      };
      head.add(hair, (u, v, out) => {
        const [turn, rise] = gap(1 - u);
        onHead(turn * v, lerp(45, rise, v), 0.345, out);
      }, { around: 16, along: 2 });
      loopOnHead(head, piping, gap, 0.035, 0.34, 22);
    },
  },
  beanie: {
    label: 'Bobble hat',
    worn: 'hat',
    hair: pressedBy(BEANIE, 0.14, 1.02, true),
    build({ head }, { accent, trim, shorts }) {
      const fold = contrast(accent, trim, shorts);
      // Knitted, in stripes that are wide enough to see from the pitch.
      head.add((_, v) => (v > 0.34 && v < 0.62 ? fold : accent), (u, v, out) => {
        const rib = 0.014 * Math.sin(u * Math.PI * 36) * smoothstep(0.1, 0.4, v);
        onHead(u * 360, lerp(90, riseAt(BEANIE, u * 360), v), along([0.34, 0.33, 0.27, 0.23, 0.2], v) + rib, out);
      }, { around: 36, along: 12 });
      strap(head, fold, BEANIE, 0.15, 0.27);
      for (const [x, y, z, r] of [[0, 1.6, -0.06, 0.32], [0.17, 1.68, 0.06, 0.2], [-0.18, 1.62, 0.04, 0.2], [0.02, 1.76, -0.16, 0.2], [0, 1.52, 0.18, 0.18]] as const) {
        head.ball(fold, [x, y, z], [r, r, r], { around: 9, along: 6 });
      }
    },
  },
  headband: {
    label: 'Headband',
    worn: 'hat',
    hair: pressedBy(HEADBAND, 0.15, 1.03),
    build({ head }, { accent }) {
      strap(head, accent, HEADBAND, 0.125, 0.16);
      const [x, y, z] = headPoint(180, riseAt(HEADBAND, 180), 0.12);
      head.ball(accent, [x, y, z], [0.12, 0.1, 0.08], { around: 8, along: 6 });
      for (const [, sign] of sides) {
        head.rod(accent, [[x, y, z], [sign * 0.16, y - 0.12, z - 0.2], [sign * 0.26, y - 0.42, z - 0.22]],
          [0.06, 0.1, 0.09], { flat: 0.3, across: [1, 0, 0], along: 6 });
      }
    },
  },
  goggles: {
    label: 'Goggles',
    worn: 'eyes',
    hair: pressedBy(GOGGLES, 0.11, 1.03),
    build({ head }, { accent }) {
      const frame = shade(accent, -0.15);
      strap(head, frame, GOGGLES, 0.09, 0.13, 38);
      loopOnHead(head, frame, goggleRim, 0.075, 0.06, 30);
    },
    paint(ctx) {
      const { lens } = cfg('characters.look');
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) ctx.lineTo(...goggleRim(i / 60));
      ctx.clip();
      // Multiplied, so the dark of her eyes stays dark behind the glass.
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = lens;
      ctx.fillRect(-60, -40, 120, 80);
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `#${shade(new Color(lens), -0.3).getHexString()}`;
      for (const [width, alpha] of [[10, 0.25], [6, 0.4]] as const) {
        ctx.globalAlpha = alpha;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-3, 8.5);
      ctx.lineTo(3.5, -2);
      ctx.stroke();
      ctx.restore();
    },
  },
  'goggles-up': {
    label: 'Goggles up',
    worn: 'hat',
    hair(p) {
      pressedBy(RAISED, 0.12, 1.08)(p);
      // Flat behind the lens as well, by direction, or spikes grow up through it.
      const r = p.length();
      const turn = Math.atan2(p.x, p.z) / RAD;
      const rise = Math.asin(p.y / r) / RAD;
      const limit = 1.1 + 1.5 * Math.max(0, Math.hypot(turn / 42, (rise - 43) / 20) - 1);
      if (r > limit) p.multiplyScalar(limit / r);
    },
    build({ head }, { accent, shirt, trim }) {
      const frame = contrast(shade(accent, -0.25), trim, shirt);
      const lens = new Color(cfg('characters.look.lens'));
      strap(head, shade(accent, -0.25), RAISED, 0.09, 0.22, 36);
      const rim = (t: number) => {
        const [turn, rise] = goggleRim(t);
        return [turn * 0.95, rise * 0.85 + 43] as const;
      };
      head.add((u, v) => shade(lens, 0.75 * smoothstep(0.1, 0.04, Math.abs(u - 0.62)) * smoothstep(0.1, 0.4, v) - 0.25 * smoothstep(0.7, 1, v)),
        (u, v, out) => {
          const [turn, rise] = rim(1 - u);
          onHead(turn * v, lerp(43, rise, v), 0.27, out);
        }, { around: 24, along: 2 });
      loopOnHead(head, frame, rim, 0.08, 0.25, 28);
    },
  },
  glasses: {
    label: 'Glasses',
    worn: 'eyes',
    build({ head }) {
      const frame = new Color(cfg('characters.look.glasses'));
      for (const [, sign] of sides) {
        loopOnHead(head, frame, (t) => [
          sign * 21 + Math.sin(t * Math.PI * 2) * 15.5, -3 + Math.cos(t * Math.PI * 2) * 18.5,
        ], 0.034, 0.08, 22);
        head.rod(frame, [headPoint(sign * 36, 1, 0.09), headPoint(sign * 62, 1, 0.09), headPoint(sign * 92, 2, 0.07)],
          [0.035, 0.035, 0.035], { around: 6 });
      }
      head.rod(frame, [headPoint(-7, 0, 0.09), headPoint(0, 3, 0.11), headPoint(7, 0, 0.09)], [0.035, 0.035, 0.035], { around: 6, along: 4 });
    },
  },
  headphones: {
    label: 'Headphones',
    worn: 'hat',
    hair: underBand,
    build({ head }, { accent, trim }) {
      const shell = new Color(cfg('characters.look.headphones'));
      const over = Array.from({ length: 9 }, (_, i): Point => {
        const a = (i / 8) * Math.PI;
        return [Math.cos(a) * 1.15, Math.sin(a) * 1.24, 0];
      });
      head.rod(shell, over, [0.08, 0.11, 0.12, 0.11, 0.08], { flat: 0.55, across: [0, 0, 1], along: 16 });
      for (const [, sign] of sides) {
        head.ball(shell, [sign * 1.08, -0.06, 0], [0.17, 0.34, 0.31], { square: 0.85, around: 12, along: 6 });
        head.ball(accent, [sign * 1.2, -0.06, 0], [0.12, 0.25, 0.23], { square: 0.85, around: 12, along: 5 });
        head.ball(trim, [sign * 1.3, -0.06, 0], [0.05, 0.1, 0.095], { around: 8, along: 4 });
      }
    },
  },
  'bunny-ears': {
    label: 'Bunny ears',
    worn: 'hat',
    hair: underBand,
    build({ head }) {
      const { fur, inside } = cfg('characters.look.bunny');
      const [soft, pink] = [new Color(fur), new Color(inside)];
      const over = Array.from({ length: 9 }, (_, i): Point => {
        const a = (i / 8) * Math.PI;
        return [Math.cos(a) * 1.16, Math.sin(a) * 1.24, 0];
      });
      head.rod(soft, over, [0.05, 0.08, 0.08, 0.08, 0.05], { flat: 0.6, across: [0, 0, 1], along: 16 });
      // One stands up and the other flops over.
      const ears: readonly (readonly Point[])[] = [
        [[0.4, 1.12, 0], [0.56, 1.62, -0.04], [0.66, 2.16, -0.08], [0.66, 2.6, -0.06]],
        [[-0.4, 1.12, 0], [-0.62, 1.66, -0.04], [-0.98, 2.06, 0.02], [-1.42, 1.9, 0.18]],
      ];
      for (const way of ears) {
        head.rod(soft, way, [0.17, 0.27, 0.29, 0.13], { flat: 0.42, across: [1, 0, 0], round: true, around: 9, along: 10 });
        const [root, low, high, tip] = way as readonly [Point, Point, Point, Point];
        const between = (from: Point, to: Point, share: number): Point => [lerp(from[0], to[0], share), lerp(from[1], to[1], share), lerp(from[2], to[2], share) + 0.085];
// Not over the fold of the one that flops.
        const front = [between(root, low, 0.35), between(low, low, 0), ...(way === ears[0] ? [between(high, high, 0), between(high, tip, 0.45)] : [between(low, high, 0.6), between(low, high, 0.9)])];
        head.rod(pink, front, [0.08, 0.16, 0.16, 0.05], { flat: 0.4, across: [1, 0, 0], round: true, around: 7, along: 8 });
      }
    },
  },
  'big-bow': {
    label: 'Big bow',
    worn: 'hat',
    hair: underBand,
    build({ head }, { accent, trim, hair }) {
      const silk = contrast(hair, accent, trim);
      const fold = shade(silk, -0.3);
      const knot: Point = [-0.36, 1.24, 0.26];
      const [x, y, z] = knot;
      const over = Array.from({ length: 7 }, (_, i): Point => {
        const a = (i / 6) * Math.PI;
        return [Math.cos(a) * 1.14, Math.sin(a) * 1.22, 0];
      });
      head.rod(fold, over, [0.05, 0.07, 0.07, 0.05], { flat: 0.6, across: [0, 0, 1], along: 12 });
      for (const [, sign] of sides) {
        head.rod((_, v) => (v < 0.3 ? fold : silk), [[x, y, z], [x + sign * 0.34, y + 0.22, z], [x + sign * 0.76, y + 0.2 - sign * 0.06, z - 0.04]],
          [0.08, 0.3, 0.42, 0.3], { flat: 0.42, across: [0, 1, 0], round: true, around: 10, along: 9 });
        head.rod(silk, [[x, y, z], [x + sign * 0.2, y - 0.16, z + 0.16], [x + sign * 0.36, y - 0.42, z + 0.2]], [0.07, 0.13, 0.15], { flat: 0.3, across: [1, 0, 0], along: 5 });
      }
      head.ball(fold, [x, y + 0.02, z + 0.04], [0.15, 0.17, 0.15], { square: 0.8, around: 9, along: 6 });
    },
  },
  'flower-crown': {
    label: 'Flower crown',
    worn: 'hat',
    hair: pressedBy(FLOWERS, 0.13, 1.06),
    build({ head }) {
      const { petals, middle, leaves } = cfg('characters.look.flowers');
      const green = new Color(leaves);
      strap(head, green, FLOWERS, 0.05, 0.17);
      for (let i = 0; i < 12; i++) {
        const turn = i * 30 + 6;
        const rise = riseAt(FLOWERS, turn);
        flower(head, [turn, rise + (i % 2 ? 3 : -2)], 0.18, i % 2 ? 0.21 : 0.27, new Color(petals[i % petals.length]), new Color(middle));
        const [x, y, z] = headPoint(turn + 15, riseAt(FLOWERS, turn + 15) + (i % 2 ? 6 : -6), 0.2);
        head.ball(green, [x, y, z], [0.1, 0.05, 0.1], { around: 6, along: 3, turn: [0.5, (turn + 15) * RAD, 0] });
      }
    },
  },
  crown: {
    label: 'Gold crown',
    worn: 'hat',
    hair: pressedBy(CROWN, 0.16, 1.04, true),
    build({ head }) {
      const { gold, gems } = cfg('characters.look.crown');
      const [bright, deep] = [new Color(gold), shade(new Color(gold), -0.35)];
      const POINTS = 6;
      const base = new Vector3();
      const wall = (turn: number, v: number, lift: number, out: Vector3) => {
        onHead(turn, riseAt(CROWN, turn, -0.1), lift, base);
        const peak = Math.abs(((turn / 360) * POINTS + 0.5) % 1 - 0.5) * 2;
        const high = 0.26 + 0.42 * (1 - peak) ** 0.8;
        // It leans outwards a little, as a crown does.
        const lean = 1 + 0.14 * (1 - v);
        return out.set(base.x * lean, base.y + high * (1 - v), base.z * lean);
      };
      head.add((_, v) => (v > 0.72 ? deep : bright), (u, v, out) => wall(u * 360, v, 0.2, out), { around: 48, along: 4 });
      // The camera looks down into it.
      head.add(deep, (u, v, out) => wall((1 - u) * 360, v, 0.14, out), { around: 48, along: 2 });
      for (let i = 0; i < POINTS; i++) {
        const turn = (i * 360) / POINTS;
        const tip = wall(turn, 0, 0.17, new Vector3());
        head.ball(bright, tip.toArray(), [0.095, 0.095, 0.095], { around: 8, along: 5 });
        const gem = wall(turn, 0.72, 0.21, new Vector3());
        head.ball(new Color(gems[i % gems.length]), gem.toArray(), [0.1, 0.1, 0.1], { around: 7, along: 4 });
      }
    },
  },
  'star-glasses': {
    label: 'Star glasses',
    worn: 'eyes',
    build({ head }) {
      const frame = new Color(cfg('characters.look.starGlasses'));
      for (const [, sign] of sides) {
        loopOnHead(head, frame, (t) => {
          const far = starAt(t, 0.66);
          return [sign * 22 + Math.sin(t * Math.PI * 2) * 23 * far, -3 + Math.cos(t * Math.PI * 2) * 25 * far];
        }, 0.045, 0.1, 40);
        head.rod(frame, [headPoint(sign * 42, 4, 0.11), headPoint(sign * 64, 2, 0.1), headPoint(sign * 92, 2, 0.07)], [0.04, 0.04, 0.04], { around: 6 });
      }
      head.rod(frame, [headPoint(-5, 2, 0.11), headPoint(0, 4, 0.13), headPoint(5, 2, 0.11)], [0.04, 0.04, 0.04], { around: 6, along: 4 });
    },
  },
  gloves: {
    label: 'Gloves',
    worn: 'hands',
    hands: GLOVE,
    build(parts, { gloves, accent, girth }) {
      const wrist = -cfg('characters.proportions.forearm');
      for (const [side, sign] of sides) {
        const elbow = parts[`${side}Elbow`];
        sculptHand(elbow, gloves, sign, GLOVE * lerp(1, girth, 0.6));
        elbow.lathe(accent, [0, wrist, 0], [
          [0.034, 0.03 * girth], [0.036, 0.043 * girth], [0.016, 0.043 * girth], [-0.004, 0.041 * girth], [-0.006, 0.03 * girth],
        ], { along: 5 });
      }
    },
  },
  wristbands: {
    label: 'Wristbands',
    worn: 'hands',
    build(parts, { accent, girth }) {
      const wrist = -cfg('characters.proportions.forearm');
      for (const [side] of sides) {
        parts[`${side}Elbow`].lathe(accent, [0, wrist, 0], [
          [0.056, 0.03 * girth], [0.054, 0.04 * girth], [0.036, 0.043 * girth], [0.018, 0.04 * girth], [0.016, 0.028 * girth],
        ], { along: 5 });
      }
    },
  },
  sleeve: {
    label: 'Long sleeve',
    worn: 'hands',
    build(parts, { accent, trim, skin, girth }) {
      const { upperArm, forearm } = cfg('characters.proportions');
      const color = contrast(skin, accent, trim);
      parts.leftShoulder.lathe(color, [0, 0, 0], [[-0.07, 0.04 * girth], [-0.08, 0.046 * girth], [-upperArm, 0.0395 * girth]], { along: 3 });
      parts.leftElbow.ball(color, [0, 0, 0], [0.0405 * girth, 0.0405 * girth, 0.0405 * girth], { around: 10, along: 5 });
      parts.leftElbow.lathe(color, [0, 0, 0], [[0, 0.0395 * girth], [-forearm / 2, 0.0405 * girth], [-forearm + 0.004, 0.034 * girth]], { along: 5 });
      parts.leftElbow.lathe(contrast(color, trim, accent), [0, -forearm, 0], [[0.03, 0.034 * girth], [0.028, 0.041 * girth], [0.006, 0.039 * girth], [0.004, 0.028 * girth]], { along: 4 });
    },
  },
  snood: {
    label: 'Snood',
    worn: 'neck',
    build({ spine }, { shirt, trim, shorts, build }) {
      const wool = contrast(shirt, trim, shorts);
      const wide = lerp(1, build, 0.5);
      // Two soft rolls round the neck, up to the chin.
      for (const [y, r, thick] of [[0.247, 0.088, 0.024], [0.277, 0.083, 0.022]] as const) {
        spine.lathe(wool, [0, y, 0.004], [
          [thick, r * wide * 0.72], [thick * 0.8, r * wide * 0.96], [0, r * wide * 1.1], [-thick * 0.8, r * wide * 0.98], [-thick, r * wide * 0.7],
        ], { around: 16, along: 6 });
      }
    },
  },
  whistle: {
    label: 'Whistle',
    worn: 'neck',
    build({ spine }, { trim, build }) {
      const wide = lerp(1, build, 0.5);
      const metal = new Color(cfg('characters.look.whistle'));
      const chest = 0.098 * wide;
      for (const [, sign] of sides) {
        spine.rod(trim, [[sign * 0.045, 0.252, -0.03], [sign * 0.062 * wide, 0.235, 0.05 * wide], [sign * 0.035, 0.18, chest], [0, 0.125, chest + 0.008]],
          [0.007, 0.007, 0.007, 0.007], { around: 6, along: 10 });
      }
      spine.ball(metal, [0.004, 0.1, chest + 0.014], [0.026, 0.024, 0.017], { around: 12, along: 8 });
      spine.ball(metal, [-0.024, 0.112, chest + 0.014], [0.026, 0.01, 0.012], { square: 0.7, around: 8, along: 5 });
    },
  },
  cape: {
    label: 'Cape',
    worn: 'back',
    build({ spine }, { shirt, trim, shorts, build }) {
      const cloth = contrast(shirt, trim, shorts);
      const lining = shade(cloth, -0.42);
      const wide = lerp(1, build, 0.7);
      const hang = (u: number, v: number, out: Vector3, inside: number) => {
        const across = u * 2 - 1;
        const down = Math.max(0, v);
        const half = lerp(0.13, 0.225, down ** 0.7) * wide;
        // Round the shoulders at the top, in folds and away from the legs at the bottom.
        const away = 0.104 * wide + 0.012 * Math.sin(Math.min(1, down * 2) * Math.PI) + 0.1 * down ** 1.7 - 0.075 * across * across * (1 - down * 0.35) + 0.017 * down * Math.cos(across * 9.4);
        return out.set(across * half, lerp(0.262 - 0.02 * across * across, -0.2 + 0.018 * Math.cos(across * 9.4) + 0.03 * across * across, v), -away + inside);
      };
      const hem = contrast(cloth, shirt, trim);
      spine.add((_, v) => (v > 0.86 && v < 0.95 ? hem : cloth), (u, v, out) => hang(1 - u, v, out, 0), { around: 22, along: 20 });
      spine.add(lining, (u, v, out) => hang(u, v, out, 0.009), { around: 22, along: 9 });
      for (const [, sign] of sides) {
        spine.rod(cloth, [[sign * 0.108 * wide, 0.236, -0.03], [sign * 0.095 * wide, 0.242, 0.03 * wide], [sign * 0.045, 0.226, 0.075 * wide]], [0.022, 0.02, 0.014], { flat: 0.6, along: 6 });
        spine.ball(new Color(cfg('characters.look.crown.gold')), [sign * 0.043, 0.224, 0.08 * wide], [0.017, 0.017, 0.012], { around: 8, along: 5 });
      }
    },
  },
  wings: {
    label: 'Butterfly wings',
    worn: 'back',
    build({ spine }, { build }) {
      const { edge, inner, outer, spots } = cfg('characters.look.wings');
      const [rim, near, far, dot] = [new Color(edge), new Color(inner), new Color(outer), new Color(spots)];
      const back = -0.095 * lerp(1, build, 0.7);
      for (const [, sign] of sides) {
        for (const [reach, lean, up] of [[0.33, 0.42, 0.17], [0.235, -0.5, 0.13]] as const) {
          const at = (out1: number, side: number, out: Vector3) => {
            const a = lean + side * 0.6 * Math.sin(Math.min(1, out1) * Math.PI * 0.62);
            // Folded back a little, like an open book.
            return out.set(sign * Math.cos(a) * reach * out1, up + Math.sin(a) * reach * out1 * 1.05, back - 0.02 - Math.cos(a) * out1 * reach * 0.42);
          };
          const paint = (u: number, v: number) => {
            const side = Math.abs(u * 2 - 1);
            if (v > 0.86 || side > 0.84) return rim;
            if (v > 0.62 && v < 0.78 && side > 0.25 && side < 0.6) return dot;
            return near.clone().lerp(far, smoothstep(0.15, 0.75, v));
          };
          for (const [face, thick] of [[1, 0.006], [-1, -0.006]] as const) {
            spine.add(paint, (u, v, out) => {
              at(v * (1 - 0.1 * (u * 2 - 1) ** 2), (u * 2 - 1) * sign * -face, out);
              out.z -= thick;
            }, { around: 14, along: 9, exact: true });
          }
        }
      }
      spine.ball(rim, [0, 0.165, back - 0.012], [0.018, 0.07, 0.018], { around: 7, along: 6 });
    },
  },
  freckles: {
    label: 'Freckles',
    worn: 'face',
    paint(ctx, { skin }) {
      const spot = `#${shade(skin, -0.4).getHexString()}`;
      ctx.globalAlpha = 0.75;
      for (const side of [1, -1]) {
        for (const [x, y, r] of [[22, -27.5, 1.6], [28.5, -24.5, 1.9], [34, -28.5, 1.8], [38.5, -22.5, 1.8], [44, -26.5, 1.6], [28.5, -31.5, 1.4]] as const) oval(ctx, spot, side * x, y, r, r);
      }
      ctx.globalAlpha = 1;
    },
  },
  plaster: {
    label: 'Plaster',
    worn: 'face',
    paint(ctx, { skin, accent, trim }) {
      const cloth = contrast(skin, accent, trim);
      ctx.save();
      ctx.translate(-36, -21);
      ctx.rotate(-0.35);
      for (const [grow, ink] of [[1.3, shade(cloth, -0.62)], [0, cloth]] as const) {
        ctx.fillStyle = `#${ink.getHexString()}`;
        ctx.beginPath();
        ctx.roundRect(-10.5 - grow, -4.5 - grow, 21 + grow * 2, 9 + grow * 2, 4.5 + grow);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.5, -3, 7, 6);
      ctx.restore();
    },
  },
  'stripe-paint': {
    label: 'Face stripes',
    worn: 'face',
    paint(ctx, { skin, accent, trim }) {
      ctx.strokeStyle = `#${contrast(skin, accent, trim).getHexString()}`;
      ctx.lineCap = 'round';
      ctx.lineWidth = 4.6;
      for (const side of [1, -1]) {
        for (const [y, reach] of [[-20.5, 48], [-27.5, 45]] as const) {
          ctx.beginPath();
          ctx.moveTo(side * 32, y - 0.8);
          ctx.lineTo(side * reach, y + 1.2);
          ctx.stroke();
        }
      }
    },
  },
  'cat-face': {
    label: 'Cat face',
    worn: 'face',
    paint(ctx, { skin }) {
      const dark = new Color(cfg('characters.look.whiskers'));
      const line = `#${contrast(skin, dark, new Color('#ffffff')).getHexString()}`;
      ctx.strokeStyle = line;
      ctx.lineCap = 'round';
      ctx.lineWidth = 2.1;
      for (const side of [1, -1]) {
        for (const [y, reach, end] of [[-19, 54, -14], [-25, 57, -25], [-31, 54, -36]] as const) {
          ctx.beginPath();
          ctx.moveTo(side * 29, y);
          ctx.quadraticCurveTo(side * 42, y, side * reach, end);
          ctx.stroke();
        }
      }
      const nose = cfg('characters.look.catNose');
      ctx.fillStyle = nose;
      ctx.strokeStyle = nose;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-5, -12.5);
      ctx.lineTo(5, -12.5);
      ctx.lineTo(0, -18);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    },
  },
  'rainbow-cheeks': {
    label: 'Rainbow cheeks',
    worn: 'face',
    paint(ctx) {
      const { rainbow } = cfg('characters.look');
      ctx.lineCap = 'butt';
      ctx.lineWidth = 3.1;
      for (const side of [1, -1]) {
        rainbow.forEach((color, i) => {
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.arc(side * 38, -30, 17 - i * 2.8, 0, Math.PI);
          ctx.stroke();
        });
        for (const at of [-11.5, 11.5]) oval(ctx, '#ffffff', side * 38 + at, -30.5, 6.6, 4);
      }
    },
  },
  'star-paint': {
    label: 'Star face paint',
    worn: 'face',
    paint(ctx) {
      const { star } = cfg('characters.look');
      const draw = (size: number, fill: string) => {
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? size * 0.48 : size;
          const a = Math.PI / 2 + (i * Math.PI) / 5 + 0.2;
          ctx.lineTo(-37 + Math.cos(a) * r, -21 + Math.sin(a) * r * 0.85);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
      };
      draw(10.5, '#ffffff');
      draw(8, star);
      oval(ctx, star, 34, -22, 2.6, 2.2);
      oval(ctx, star, 41, -18, 2, 1.7);
    },
  },
};

/** With `id` on as well, instead of whatever is worn in the same place. */
export const wear = (worn: readonly string[], id: string): string[] => [...withoutAny(worn, extraParts[id] ? [extraParts[id].worn] : []), ...(extraParts[id] ? [id] : [])];

/** Nothing any more in any of these places. */
export const withoutAny = (worn: readonly string[], places: readonly WornPlace[]): string[] =>
  worn.filter((id) => !places.some((place) => extraParts[id]?.worn === place));

/** The extras a player wears. Names nobody knows any more are left off. */
export const wornBy = (ids: readonly string[]): ExtraPart[] =>
  Object.keys(extraParts).filter((id) => ids.includes(id)).flatMap((id) => extraParts[id] ?? []);
