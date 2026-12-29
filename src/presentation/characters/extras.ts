import { Color, Euler, type Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import type { FacePaint } from './artwork.ts';
import { sculptHand } from './body.ts';
import { oval } from './faces.ts';
import { type HairLimit, headPoint, type Level, loopOnHead, onHead, pressedBy, RAD, riseAt, strap } from './head.ts';
import { type Look, type Parts, sides } from './look.ts';
import { along, contrast, lerp, type Point, shade, smoothstep } from './shapes.ts';

export interface ExtraPart {
  label: string;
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
    hair(p) {
      const r = p.length();
      const limit = 1.12 + Math.max(0, Math.abs(p.z) - 0.25) * 3;
      if (r > limit) p.multiplyScalar(limit / r);
    },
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
  gloves: {
    label: 'Gloves',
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
  freckles: {
    label: 'Freckles',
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
  'star-paint': {
    label: 'Star face paint',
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

/** The extras a player wears. Names nobody knows any more are left off. */
export const wornBy = (ids: readonly string[]): ExtraPart[] =>
  Object.keys(extraParts).filter((id) => ids.includes(id)).flatMap((id) => extraParts[id] ?? []);
