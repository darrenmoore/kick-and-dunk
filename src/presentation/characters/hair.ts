import { type Color, Vector3 } from 'three';
import { type HairLimit, headPoint, onHead } from './head.ts';
import type { Look } from './look.ts';
import { along, contrast, lerp, type Paint, type Point, type Sculpt, shade, smoothstep } from './shapes.ts';

export interface HairStyle {
  label: string;
  /** Draws the hair in head radii about the middle of the head. Hats and bands press it in by themselves. */
  build(brush: HairBrush): void;
}

/** How far down hair grows, as the rise in degrees at 0, 30, 60, 90, 120, 150 and 180 from the nose. */
type Hairline = readonly number[];
const HAIRLINE: Hairline = [36, 33, 20, -4, -38, -54, -58];

interface LooseBrush {
  sculpt: Sculpt;
  color: Color;
  dark: Color;
  light: Color;
  /** Hair ties and beads. */
  tie: Color;
  /** Hair lying on the head. Every style starts here, so no scalp shows. */
  scalp(options?: { lift?: number; hairline?: Hairline; color?: Color; strands?: number }): void;
  /** A tapering lock of hair, dark at the root and light at the tip. */
  lock(points: readonly Point[], radii: readonly number[], options?: { flat?: number; round?: boolean; detail?: number }): void;
  ball(at: Point, radius: number): void;
  /** One of the fat links of a plait. */
  link(at: Point, size: Point, turn: Point): void;
  /** A chunky hair tie. `turn` tips it to face along the hair it holds. */
  band(at: Point, size: number, turn: Point): void;
  /** Locks swept from a parting down past the ears, leaving the face clear. */
  fringe(parting?: number): void;
}

interface HairBrush extends LooseBrush {
  /** The same brush for tails, which hang out of a hat rather than being pressed under it. */
  loose: LooseBrush;
  /** A ball that stays round under a hat or a band. Pressed point by point, it crumples into sharp folds. */
  curl(at: Point, radius: number): void;
}

/** `press` is how the hats and bands being worn push in on the hair. */
export function createBrush(head: Sculpt, press: HairLimit, look: Look): HairBrush {
  const loose = brushOn(head, look);
  return {
    ...brushOn(head.warped(press), look),
    curl: (at, radius) => loose.ball(...tuckedBall(at, radius, press)),
    loose,
  };
}

/** Moves a whole ball in towards the head, shrinking it a little, until it fits under what is worn. */
function tuckedBall(at: Point, radius: number, press: HairLimit): [at: Point, radius: number] {
  const center = new Vector3(...at);
  const p = new Vector3();
  let size = radius;
  for (let step = 0; step < 8; step++) {
    let over = 0;
    for (const [x, y, z] of BALL_POINTS) {
      const far = p.set(x, y, z).multiplyScalar(size).add(center).length();
      press(p);
      over = Math.max(over, far - p.length() - SLACK);
    }
    if (over <= 0) break;
    size = Math.max(radius * 0.6, size - over * 0.4);
    center.setLength(Math.max(0, center.length() - over * 0.6));
  }
  return [center.toArray(), size];
}

interface Tones { color: Color; dark: Color; light: Color }
const tonesOf = (color: Color): Tones => ({ color, dark: shade(color, -0.25, -0.01), light: shade(color, 0.28, 0.03) });

/** How fast hair of many colours goes through them along x, y and z, so that each style shows most of them from every side. */
const MIX_SPEED: Point = [0.36, -0.3, 0.16];

/** The colours of hair at a point. Hair of many colours goes there and back through them, so that nowhere the last one meets the first. */
function tonesAt({ hair, hairMix }: Look): (at: Point) => Tones {
  const one = tonesOf(hair);
  const all = hairMix.map(tonesOf);
  if (all.length < 2) return () => one;
  const last = all.length - 1;
  return ([x, y, z]) => {
    const [alongX, alongY, alongZ] = MIX_SPEED;
    const far = Math.abs(0.5 + x * alongX + y * alongY + z * alongZ) % 2;
    const at = (far > 1 ? 2 - far : far) * last;
    const i = Math.min(last - 1, Math.floor(at));
    const [from, to] = [all[i] ?? one, all[i + 1] ?? one];
    const between = (tone: keyof Tones) => from[tone].clone().lerp(to[tone], smoothstep(0.2, 0.8, at - i));
    return { color: between('color'), dark: between('dark'), light: between('light') };
  };
}

function brushOn(sculpt: Sculpt, look: Look): LooseBrush {
  const { color, dark, light } = tonesOf(look.hair);
  const tones = tonesAt(look);
  const tie = contrast(color, look.accent, look.trim);
  /** Dark at the root and light at the tip. */
  const rooted = (points: readonly Point[]): Paint => (_, v) => {
    const at = Math.min(1, Math.max(0, v)) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(at));
    const [from = [0, 0, 0], to = from] = [points[i], points[i + 1]];
    const here = tones([lerp(from[0], to[0], at - i), lerp(from[1], to[1], at - i), lerp(from[2], to[2], at - i)]);
    return v < 0.5 ? here.dark.clone().lerp(here.color, smoothstep(0, 0.35, v)) : here.color.clone().lerp(here.light, smoothstep(0.55, 1, v));
  };
  const rounded = (center: Point, [bright, plain, deep]: Point): Paint => {
    const here = tones(center);
    return (_, v) => here.light.clone().lerp(here.color, smoothstep(bright, plain, v)).lerp(here.dark, smoothstep(deep, 1, v));
  };

  const brush: LooseBrush = {
    sculpt, color, dark, light, tie,
    scalp({ lift = 0.13, hairline = HAIRLINE, color: only, strands = 0.012 } = {}) {
      const shine: Paint = (u, v) => {
        const at = v + 0.07 * Math.sin(u * Math.PI * 14);
        const here = tones(headPoint(u * 360, lerp(90, -20, v)));
        return here.color.clone().lerp(here.light, 0.55 * smoothstep(0.28, 0.4, at) * smoothstep(0.6, 0.45, at))
          .lerp(here.dark, smoothstep(0.7, 1, at) * 0.7);
      };
      sculpt.add(only ?? shine, (u, v, out) => {
        const turn = u * 360;
        const away = Math.abs(((turn + 180) % 360) - 180);
        const thickness = lerp(-0.05, lift, smoothstep(1, 0.88, v)) + strands * Math.sin((turn * Math.PI) / 15) * smoothstep(0.1, 0.5, v);
        onHead(turn, lerp(90, along(hairline, away / 180), v), thickness, out);
      }, { around: 28, along: 8 });
    },
    lock(points, radii, { flat = 0.5, round = false, detail = 7 } = {}) {
      sculpt.rod(rooted(points), points, radii, { flat, round, around: 7, along: detail });
    },
    ball(at, radius) {
      sculpt.ball(rounded(at, [0.1, 0.4, 0.6]),
        at, [radius, radius, radius], { around: 9, along: 6 });
    },
    link(at, size, turn) {
      sculpt.ball(rounded(at, [0, 0.35, 0.55]), at, size, { turn, around: 10, along: 6 });
    },
    band(at, size, turn) {
      sculpt.ball(tie, at, [size, size * 0.55, size], { square: 0.8, turn, around: 12, along: 6 });
    },
    fringe(parting = 14) {
      for (const [end, rise, width] of [[-36, 22, 0.22], [-62, -2, 0.23], [40, 25, 0.21], [64, -4, 0.23]] as const) {
        const middle = lerp(parting, end, 0.62);
        brush.lock([
          headPoint(parting, 62, 0.09), headPoint(middle, 46, 0.16), headPoint(end, rise + 14, 0.13), headPoint(end * 1.06, rise - 8, 0.06),
        ], [0.14, width, width * 0.85, 0.02], { flat: 0.45 });
      }
      for (const sign of [1, -1]) {
        brush.lock([
          headPoint(sign * 74, 40, 0.06), headPoint(sign * 80, 8, 0.17), headPoint(sign * 76, -22, 0.17), headPoint(sign * 64, -46, 0.16),
        ], [0.12, 0.2, 0.17, 0.01], { flat: 0.5 });
      }
    },
  };
  return brush;
}

const mirrored = (points: readonly Point[], sign: number): Point[] => points.map(([x, y, z]) => [x * sign, y, z]);

/** A thick spike from one direction on the head to another, bending over as it goes. Turn and rise in degrees. */
function spike(
  brush: HairBrush, [turn, rise]: readonly [number, number], [tipTurn, tipRise]: readonly [number, number], length: number, width: number,
) {
  const root = headPoint(turn, rise, -0.12);
  const tip = headPoint(tipTurn, tipRise, length);
  const out = headPoint(turn, rise, 0);
  const bend = (i: 0 | 1 | 2) => (root[i] + tip[i]) / 2 + out[i] * length * 0.24;
  brush.lock([root, [bend(0), bend(1), bend(2)], tip], [width, width * 0.8, 0.01], { flat: 0.7, detail: 6 });
}

/** Every hair style, by the name saved in a player's file. Add one here and it shows up in the tool. */
export const hairStyles: Record<string, HairStyle> = {
  ponytail: {
    label: 'Ponytail',
    build(brush) {
      brush.scalp();
      brush.fringe();
      // Swept to one side, so it shows from the front as well.
      brush.loose.band([-0.33, 0.98, -0.84], 0.31, [-0.7, 0, 0.5]);
      brush.loose.lock([[-0.24, 0.8, -0.74], [-0.55, 1.36, -1.15], [-1.1, 1.32, -1.75], [-1.5, 0.5, -2.1], [-1.5, -0.4, -2.1], [-1.95, -0.95, -2.3]],
        [0.16, 0.38, 0.54, 0.5, 0.33, 0.01], { flat: 0.8, detail: 13 });
      brush.loose.lock([[-0.22, 0.8, -0.76], [-0.3, 1.16, -1.35], [-0.65, 0.7, -1.85], [-0.85, -0.2, -1.8], [-0.7, -0.85, -1.95]],
        [0.14, 0.34, 0.42, 0.3, 0.01], { flat: 0.75, detail: 10 });
      brush.loose.lock([[-0.26, 0.82, -0.72], [-0.85, 1.55, -1.05], [-1.6, 1.3, -1.35], [-1.95, 0.6, -1.5], [-2.35, 0.2, -1.55]],
        [0.12, 0.28, 0.34, 0.25, 0.01], { flat: 0.75, detail: 10 });
    },
  },
  pigtails: {
    label: 'Pigtails',
    build(brush) {
      brush.scalp();
      brush.fringe(0);
      for (const sign of [1, -1]) {
        brush.loose.band([sign * 0.9, 0.66, -0.32], 0.25, [0, 0, sign * -0.95]);
        brush.loose.lock(mirrored([[0.84, 0.6, -0.3], [1.4, 1.08, -0.38], [1.95, 0.7, -0.45], [1.92, -0.15, -0.5], [2.3, -0.65, -0.45]], sign),
          [0.15, 0.4, 0.46, 0.33, 0.01], { flat: 0.8, detail: 12 });
        brush.loose.lock(mirrored([[0.84, 0.6, -0.32], [1.35, 0.78, -0.55], [1.55, 0.1, -0.72], [1.5, -0.65, -0.6]], sign),
          [0.12, 0.3, 0.27, 0.01], { flat: 0.8, detail: 8 });
      }
    },
  },
  spiky: {
    label: 'Spiky',
    build(brush) {
      brush.scalp();
      for (const [root, tip, length, width] of [
        [[-34, 48], [-62, 62], 0.62, 0.32], [[-4, 50], [-28, 74], 0.82, 0.34], [[26, 48], [14, 72], 0.7, 0.32], [[50, 40], [54, 60], 0.52, 0.28],
        [[-70, 48], [-92, 46], 0.6, 0.32], [[84, 48], [98, 48], 0.62, 0.32], [[60, 74], [110, 82], 0.92, 0.36], [[-100, 74], [-135, 70], 0.86, 0.36],
        [[128, 52], [150, 20], 0.95, 0.38], [[180, 66], [176, 26], 1.05, 0.42], [[-130, 48], [-148, 14], 0.92, 0.38],
        [[104, 20], [122, -12], 0.62, 0.32], [[160, 18], [166, -22], 0.8, 0.38], [[-158, 14], [-168, -26], 0.76, 0.38], [[-104, 20], [-120, -14], 0.6, 0.32],
        [[136, -10], [146, -52], 0.42, 0.3], [[-136, -12], [-144, -52], 0.42, 0.3],
      ] as const) spike(brush, root, tip, length, width);
    },
  },
  dreads: {
    label: 'Dreads',
    build(brush) {
      brush.scalp({ strands: 0.03 });
      for (let i = 0; i < 14; i++) {
        const turn = 62 + (i / 13) * 236;
        const back = Math.sin(((turn - 62) / 236) * Math.PI);
        const drop = i % 2 ? 0.16 : 0;
        const [x, , z] = headPoint(turn, 0);
        const reach = 1.18 + back * 0.24 + drop * 0.4;
        brush.lock([
          headPoint(turn, 66, 0.02), headPoint(turn, 38, 0.24), [x * reach, 0, z * reach - 0.05],
          [x * (reach + 0.12), -0.5 - back * 0.25 + drop, z * (reach + 0.12) - 0.1],
        ], [0.12, 0.155, 0.15, 0.125], { flat: 1, round: true, detail: 8 });
        brush.sculpt.ball(brush.tie, [x * (reach + 0.1), -0.36 - back * 0.25 + drop, z * (reach + 0.1) - 0.09],
          [0.165, 0.065, 0.165], { around: 6, along: 3 });
      }
      for (const turn of [-52, -26, 4, 32, 56]) {
        brush.lock([headPoint(turn, 46, 0), headPoint(turn, 66, 0.22), headPoint(turn, 90, 0.24)], [0.1, 0.13, 0.12], { flat: 1, round: true, detail: 6 });
      }
    },
  },
  short: {
    label: 'Short',
    build(brush) {
      brush.scalp({ lift: 0.15, hairline: [38, 34, 20, -4, -34, -48, -52] });
      for (const [turn, end, width] of [[-42, -58, 0.2], [-20, -34, 0.24], [6, -8, 0.25], [30, 22, 0.23], [50, 54, 0.18]] as const) {
        brush.lock([headPoint(turn + 14, 66, 0.06), headPoint(turn + 6, 50, 0.2), headPoint(end, 28, 0.1)], [0.2, width, 0.02], { flat: 0.6, detail: 6 });
      }
      for (const [root, tip, length, width] of [
        [[70, 74], [104, 58], 0.4, 0.36], [[110, 56], [124, 22], 0.36, 0.34], [[-110, 56], [-126, 20], 0.36, 0.34], [[178, 56], [170, 14], 0.42, 0.4],
        [[146, 12], [150, -36], 0.3, 0.34], [[-148, 12], [-156, -38], 0.3, 0.34],
      ] as const) spike(brush, root, tip, length, width);
    },
  },
  long: {
    label: 'Long',
    build(brush) {
      brush.scalp();
      brush.fringe(18);
      for (let i = 0; i < 9; i++) {
        const turn = 80 + i * 25;
        const back = Math.sin((i / 8) * Math.PI);
        const [x, , z] = headPoint(turn, 0);
        brush.lock([
          headPoint(turn, 52, 0), [x * 1.13, 0.1, z * 1.13], [x * 1.12, -0.5, z * 1.16 - 0.08], [x * 1.22, -1 - back * 0.12, z * 1.25 - 0.2],
        ], [0.24, 0.32, 0.33, 0.04], { flat: 0.5, detail: 10 });
      }
    },
  },
  bun: {
    label: 'Bun',
    build(brush) {
      brush.scalp();
      brush.fringe(-14);
      brush.sculpt.ball(brush.tie, [0, 0.98, -0.32], [0.36, 0.13, 0.36], { turn: [-0.3, 0, 0] });
      brush.ball([0, 1.32, -0.42], 0.43);
      brush.lock([[0.3, 1.1, -0.2], [0.2, 1.52, -0.05], [-0.25, 1.62, -0.35], [-0.42, 1.2, -0.6]], [0.05, 0.15, 0.14, 0.02], { flat: 0.6 });
    },
  },
  curly: {
    label: 'Curly',
    build(brush) {
      brush.scalp();
      for (const [i, [x, y, z]] of sunflower(38).entries()) {
        // Leaves the face and neck clear.
        if (y < -0.62 || (z > 0.2 && y < 0.6 && Math.abs(x) < 0.93)) continue;
        brush.curl([x * 1.14, y * 1.14 + 0.06, z * 1.1 - 0.08], 0.36 + (i % 3) * 0.06);
      }
    },
  },
  mohawk: {
    label: 'Mohawk',
    build(brush) {
      brush.scalp({ lift: 0.035, strands: 0, color: brush.dark });
      for (let i = 0; i < 9; i++) {
        const over = 34 + i * 20;
        const at = (lift: number, lean: number): Point => {
          const rise = over + lean;
          return rise <= 90 ? headPoint(0, rise, lift) : headPoint(180, 180 - rise, lift);
        };
        const tall = 0.6 + 0.35 * Math.sin((i / 8) * Math.PI);
        brush.lock([at(-0.1, 0), at(tall * 0.55, 4), at(tall, 14)], [0.27, 0.25, 0.02], { flat: 0.75, detail: 7 });
      }
    },
  },
  'two-buns': {
    label: 'Two buns',
    build(brush) {
      brush.scalp();
      brush.fringe(0);
      for (const sign of [1, -1]) {
        // Far enough back to stay clear of headphones.
        brush.sculpt.ball(brush.tie, [sign * 0.58, 0.8, -0.44], [0.33, 0.13, 0.33], { turn: [-0.35, 0, sign * -0.62] });
        brush.ball([sign * 0.76, 1.03, -0.55], 0.41);
        brush.lock(mirrored([[0.5, 0.98, -0.32], [0.72, 1.34, -0.4], [1.06, 1.3, -0.62], [1.12, 0.94, -0.78]], sign), [0.05, 0.15, 0.14, 0.02], { flat: 0.6 });
      }
    },
  },
  plait: {
    label: 'Plait',
    build(brush) {
      brush.scalp();
      brush.fringe(-10);
      // Over one shoulder, so it shows from the front as well.
      const way = [[-0.12, 0.42, -1.02], [-0.44, 0.1, -1.28], [-0.82, -0.26, -1.34], [-1.17, -0.62, -1.22], [-1.42, -0.98, -1.02], [-1.55, -1.32, -0.8]] as const;
      way.forEach(([x, y, z], i) => {
        const size = 0.37 - i * 0.032;
        const lean = i % 2 ? 0.55 : -0.2;
        brush.loose.link([x, y, z], [size * 1.06, size * 0.78, size * 0.86], [0.2, 0, lean]);
      });
      brush.loose.band([-1.6, -1.52, -0.68], 0.2, [0.4, 0, -0.35]);
      brush.loose.lock([[-1.58, -1.46, -0.72], [-1.68, -1.78, -0.52], [-1.88, -2.02, -0.4]], [0.12, 0.23, 0.01], { flat: 0.8 });
    },
  },
  'space-buns': {
    label: 'Space buns',
    build(brush) {
      brush.scalp();
      brush.fringe(0);
      for (const sign of [1, -1]) {
        // Twisted round and round, high up and wide apart, and far enough back to stay clear of headphones. A lock is left out on each side.
        brush.sculpt.ball(brush.tie, [sign * 0.62, 0.8, -0.46], [0.39, 0.14, 0.39], { turn: [-0.4, 0, sign * -0.66] });
        for (const [x, y, z, size] of [[0.72, 0.97, -0.63, 0.4], [0.85, 1.19, -0.75, 0.33], [0.95, 1.37, -0.84, 0.22]] as const) brush.curl([sign * x, y, z], size);
        brush.lock(mirrored([[0.86, 0.34, 0.42], [1.14, -0.1, 0.5], [1.1, -0.62, 0.52], [1.28, -1.02, 0.5]], sign), [0.12, 0.17, 0.13, 0.01], { flat: 0.7, detail: 8 });
      }
    },
  },
  'long-plait': {
    label: 'Long plait',
    build(brush) {
      brush.scalp();
      brush.fringe(-8);
      // From high up, and all the way down her back.
      brush.loose.band([0, 1.1, -0.66], 0.32, [-0.75, 0, 0]);
      const way = [[0, 1.2, -1.02], [0.04, 0.92, -1.4], [0.1, 0.5, -1.62], [0.16, 0.06, -1.7], [0.2, -0.38, -1.7], [0.22, -0.82, -1.68], [0.24, -1.24, -1.68], [0.26, -1.62, -1.72]] as const;
      way.forEach(([x, y, z], i) => {
        const size = 0.4 - i * 0.02;
        brush.loose.link([x + (i % 2 ? 0.07 : -0.07), y, z], [size * 1.06, size * 0.8, size * 0.88], [i < 2 ? 1 : 0.1, 0, i % 2 ? 0.4 : -0.4]);
      });
      brush.loose.band([0.27, -1.92, -1.74], 0.2, [0.1, 0, 0]);
      brush.loose.lock([[0.27, -1.88, -1.74], [0.3, -2.2, -1.8], [0.42, -2.46, -1.92]], [0.12, 0.25, 0.01], { flat: 0.8 });
    },
  },
  swoop: {
    label: 'Swoop',
    build(brush) {
      brush.scalp({ lift: 0.15, hairline: [40, 34, 20, -4, -34, -48, -52] });
      // Blown across from one side, over the brow and past the ear.
      for (const [from, rise, tip, end, width] of [
        [46, 60, -66, 6, 0.3], [40, 74, -78, 24, 0.34], [52, 46, -44, 16, 0.27], [30, 86, -96, 42, 0.36],
      ] as const) {
        const over = (share: number) => from + (tip - from) * share;
        brush.lock([
          headPoint(from, rise, 0.02), headPoint(over(0.36), rise * 0.92, 0.3), headPoint(over(0.7), lerp(rise, end, 0.55), 0.34), headPoint(tip * 1.12, end - 4, 0.42),
        ], [0.18, width, width * 0.92, 0.01], { flat: 0.5, detail: 10 });
      }
      for (const [root, tip, length, width] of [
        [[62, 44], [80, 12], 0.24, 0.3], [[100, 56], [118, 20], 0.36, 0.36], [[-112, 58], [-136, 30], 0.56, 0.38], [[178, 60], [-164, 24], 0.56, 0.42],
        [[142, 34], [150, -10], 0.36, 0.38], [[-150, 20], [-160, -30], 0.42, 0.38], [[126, 0], [132, -46], 0.24, 0.3], [[-118, 4], [-128, -40], 0.3, 0.32],
      ] as const) spike(brush, root, tip, length, width);
    },
  },
  'flat-top': {
    label: 'Flat top',
    build(brush) {
      brush.scalp({ lift: 0.07, strands: 0, color: brush.dark });
      // Small curls cut off level, a little higher at the front. One smooth block looks like a top hat.
      const curl = (x: number, y: number, z: number, size: number) => brush.curl([x, y + 0.12 * z, z - 0.04], size);
      for (const [y, out, many, size] of [[0.7, 0.68, 11, 0.25], [0.98, 0.76, 12, 0.24], [1.2, 0.72, 12, 0.22]] as const) {
        for (let i = 0; i < many; i++) {
          const a = ((i + (y > 0.9 && y < 1.1 ? 0.5 : 0)) / many) * Math.PI * 2;
          // Between round and square, seen from above.
          const reach = out / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) ** 0.55;
          curl(Math.sin(a) * reach, y, Math.cos(a) * reach, size);
        }
      }
      for (const [x, z] of [[0, 0], [0.4, 0.1], [-0.4, 0.12], [0.05, 0.42], [0.02, -0.42], [0.38, -0.36], [-0.38, -0.34]] as const) curl(x, 1.2, z, 0.25);
    },
  },
  mane: {
    label: 'Big curls',
    build(brush) {
      brush.scalp();
      for (const [i, [x, y, z]] of sunflower(46).entries()) {
        // Leaves the face, and room for the shoulders.
        if (y < -0.78 || (z > 0.12 && y < 0.5 && Math.abs(x) < 0.95)) continue;
        const big = 1.36 + 0.12 * Math.sin(i * 2.4);
        brush.curl([x * big, y * big * 0.94 + 0.1, z * big * 0.94 - 0.16], 0.42 + (i % 3) * 0.07);
      }
      for (const sign of [1, -1]) brush.curl([sign * 1.16, -0.42, 0.1], 0.34);
    },
  },
  'comet-tail': {
    label: 'Comet tail',
    build(brush) {
      brush.scalp();
      // Everything is swept up and back into one long tail, with a stripe of the team's colour down it.
      for (const turn of [-58, -30, 0, 28, 56]) {
        brush.lock([headPoint(turn, 40, 0.02), headPoint(turn * 0.8, 62, 0.24), headPoint(turn * 0.4, 88, 0.3), headPoint(180, 56, 0.2)],
          [0.16, 0.28, 0.3, 0.12], { flat: 0.55, detail: 8 });
      }
      brush.lock([headPoint(24, 56, 0.08), headPoint(44, 36, 0.2), headPoint(58, 4, 0.2), headPoint(52, -26, 0.26)], [0.12, 0.22, 0.17, 0.01], { flat: 0.45 });
      brush.loose.band([0.12, 1.02, -0.86], 0.33, [-0.75, 0, -0.1]);
      brush.loose.lock([[0.08, 0.84, -0.74], [0.34, 1.62, -1.2], [0.92, 1.95, -1.8], [1.62, 1.6, -2.3], [2.3, 1.72, -2.7]], [0.16, 0.4, 0.52, 0.4, 0.01], { flat: 0.8, detail: 12 });
      brush.loose.lock([[0.08, 0.84, -0.76], [0.3, 1.2, -1.45], [0.86, 1.1, -2], [1.4, 0.5, -2.3], [2.05, 0.35, -2.5]], [0.14, 0.36, 0.44, 0.3, 0.01], { flat: 0.8, detail: 12 });
      brush.loose.sculpt.rod(brush.tie, [[0.16, 0.96, -0.72], [0.5, 1.72, -1.02], [1.16, 1.86, -1.5], [1.8, 1.32, -2], [2.5, 1.12, -2.4]],
        [0.1, 0.2, 0.27, 0.22, 0.01], { flat: 0.8, along: 12 });
    },
  },
};

/** Bands and hats are this much thicker than the room they press for themselves, so a ball may poke in this far. */
const SLACK = 0.07;
const BALL_POINTS = sunflower(24);

export const DEFAULT_HAIR = 'short';

export function hairStyle(id: string): HairStyle {
  const style = Object.hasOwn(hairStyles, id) ? hairStyles[id] : hairStyles[DEFAULT_HAIR];
  if (!style) throw new Error(`The default hair style "${DEFAULT_HAIR}" is missing`);
  return style;
}

/** Directions spread evenly over a ball, like the seeds of a sunflower. */
function sunflower(count: number): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(1 - y * y);
    const a = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
}
