import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Euler, Vector3 } from 'three';

export type Point = readonly [x: number, y: number, z: number];
/** One colour, or a colour that changes around (u) and along (v) the shape. */
export type Paint = Color | ((u: number, v: number) => Color);
/** Writes the point at u, v into `out`. */
export type Surface = (u: number, v: number, out: Vector3) => void;

interface Detail {
  around?: number;
  along?: number;
  /** It has all its pieces on Low too, because something small is lost with fewer: a painted edge, or the toe of a shoe. */
  exact?: boolean;
  /** Pushes the surface out along its normal, for things that sit on top of it. */
  lift?: number;
  /** Where u, v from 0 to 1 land in the player's texture. */
  uv?: (u: number, v: number) => readonly [number, number];
  /** Which parts of u and v to draw. */
  span?: { u?: readonly [number, number]; v?: readonly [number, number] };
}

interface RodDetail extends Detail {
  /** How thick the rod is compared with how wide it is. */
  flat?: number;
  /** The direction it is widest in. Worked out from `from` when left out. */
  across?: Point;
  /** Domed ends rather than ends that stop at their own radius. */
  round?: boolean;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function smoothstep(from: number, to: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Runs smoothly through evenly spaced values. t is 0 to 1. */
export function along(values: readonly number[], t: number): number {
  const at = Math.min(1, Math.max(0, t)) * (values.length - 1);
  const i = Math.min(values.length - 2, Math.floor(at));
  const get = (n: number) => values[Math.min(values.length - 1, Math.max(0, n))] ?? 0;
  const f = at - i;
  const [p, a, b, n] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
  return a + 0.5 * f * (b - p + f * (2 * p - 5 * a + 4 * b - n + f * (3 * (a - b) + n - p)));
}

/** Rounds a circle towards a square. 1 is a circle, near 0 is a box. */
const squarish = (x: number, power: number) => Math.sign(x) * Math.abs(x) ** power;

/**
 * Collects the shapes that hang on one joint into a single mesh, so a whole player is one draw per
 * joint. Every shape is a smooth grid with u running to the right and v running down as you look at
 * it from outside. Swapping that direction turns the shape inside out.
 */
export class Sculpt {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private uvs: number[] = [];
  private indices: number[] = [];

  /**
   * `plain` is a texture coordinate that is white, for shapes that have a colour of their own. Below 1, `fine` makes round things of
   * fewer pieces.
   */
  constructor(private readonly plain: readonly [number, number], private readonly fine = 1, private readonly warp?: (p: Vector3) => void) {}

  /** The same mesh, with every point nudged by `warp` on the way in. */
  warped(warp: (p: Vector3) => void): Sculpt {
    const child = new Sculpt(this.plain, this.fine, warp);
    child.positions = this.positions;
    child.normals = this.normals;
    child.colors = this.colors;
    child.uvs = this.uvs;
    child.indices = this.indices;
    return child;
  }

  add(paint: Paint, surface: Surface, detail: Detail = {}): void {
    const { lift = 0, uv, span, exact } = detail;
    // What is painted on or lies on something else keeps all of its pieces, or whatever is under it would come through.
    const fewer = (pieces: number, least: number) => (uv || lift || span || exact ? pieces : Math.max(Math.min(pieces, least), Math.round(pieces * this.fine)));
    const around = fewer(detail.around ?? 12, 5);
    const rows = fewer(detail.along ?? 6, 4);
    const [u0, u1] = span?.u ?? [0, 1];
    const [v0, v1] = span?.v ?? [0, 1];
    const point = (u: number, v: number, out: Vector3) => {
      surface(u, v, out);
      this.warp?.(out);
    };
    const step = 1e-3;
    const p = new Vector3();
    const du = new Vector3();
    const dv = new Vector3();
    const middle = new Vector3();
    const first = this.positions.length / 3;

    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= around; i++) {
        const u = lerp(u0, u1, i / around);
        const v = lerp(v0, v1, j / rows);
        // A shape closes to a single point at its ends, where it has no slope to measure.
        const inside = Math.min(1 - 4 * step, Math.max(4 * step, v));
        point(u, v, p);
        if (inside === v) middle.copy(p);
        else point(u, inside, middle);
        point(u + step, inside, du);
        point(u, inside + step, dv);
        dv.sub(middle).cross(du.sub(middle)).normalize();
        p.addScaledVector(dv, lift);
        const color = typeof paint === 'function' ? paint(u, v) : paint;
        this.positions.push(p.x, p.y, p.z);
        this.normals.push(dv.x, dv.y, dv.z);
        this.colors.push(color.r, color.g, color.b);
        this.uvs.push(...(uv ? uv(i / around, j / rows) : this.plain));
      }
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < around; i++) {
        const a = first + j * (around + 1) + i;
        const c = a + around + 1;
        this.indices.push(a, c, a + 1, a + 1, c, c + 1);
      }
    }
  }

  /** An egg. `square` below 1 makes it boxier; `turn` is in radians. */
  ball(
    paint: Paint, [x, y, z]: Point, [rx, ry, rz]: Point,
    { square = 1, turn, ...detail }: Detail & { square?: number; turn?: Point } = {},
  ): void {
    const euler = turn && new Euler(...turn);
    this.add(paint, (u, v, out) => {
      const a = u * Math.PI * 2;
      const b = v * Math.PI;
      const ring = squarish(Math.sin(b), square);
      out.set(rx * ring * squarish(Math.sin(a), square), ry * squarish(Math.cos(b), square),
        rz * ring * squarish(Math.cos(a), square));
      if (euler) out.applyEuler(euler);
      out.x += x;
      out.y += y;
      out.z += z;
    }, { around: 10, along: 6, ...detail });
  }

  /** A turned shape standing up at `center`: each step is [height, radius], from the top down. */
  lathe(
    paint: Paint, [x, y, z]: Point, steps: readonly (readonly [height: number, radius: number])[],
    { depth = 1, ...detail }: Detail & { depth?: number } = {},
  ): void {
    const heights = steps.map((step) => step[0]);
    const radii = steps.map((step) => step[1]);
    this.add(paint, (u, v, out) => {
      const a = u * Math.PI * 2;
      const r = Math.max(0, along(radii, v));
      out.set(x + r * Math.sin(a), y + along(heights, v), z + r * Math.cos(a) * depth);
    }, { around: 12, along: steps.length + 1, ...detail });
  }

  /** A bendy rod through `points`, with radii spread evenly along it. */
  rod(paint: Paint, points: readonly Point[], radii: readonly number[], detail: RodDetail = {}): void {
    const { flat = 1, across, round = false, ...rest } = detail;
    const curve = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
    const wide = across ? new Vector3(...across) : defaultAcross(curve);
    const c = new Vector3();
    const t = new Vector3();
    const n = new Vector3();
    const b = new Vector3();
    this.add(paint, (u, v, out) => {
      const at = Math.min(1, Math.max(0, v));
      const s = round ? (1 - Math.cos(at * Math.PI)) / 2 : at;
      curve.getPoint(s, c);
      curve.getTangent(s, t);
      n.copy(wide).addScaledVector(t, -wide.dot(t)).normalize();
      b.crossVectors(n, t);
      const dome = round ? Math.sin(at * Math.PI) ** 0.5 : 1;
      const r = Math.max(0, along(radii, s)) * dome;
      const a = u * Math.PI * 2;
      out.copy(c).addScaledVector(n, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r * flat);
    }, { around: 7, along: 7, ...rest });
  }

  /** The finished mesh, or nothing when no shape was added. */
  build(scale: number, [x, y, z]: Point = [0, 0, 0]): BufferGeometry | undefined {
    if (!this.indices.length) return undefined;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(this.uvs), 2));
    geometry.setIndex(this.indices);
    return geometry.translate(x, y, z).scale(scale, scale, scale);
  }
}

/** Lies flat against whatever is at the origin, which for hair is the head. */
function defaultAcross(curve: CatmullRomCurve3): Vector3 {
  const chord = curve.getPoint(1).sub(curve.getPoint(0)).normalize();
  const across = chord.clone().cross(curve.getPoint(0.4).normalize());
  if (across.length() < 0.25) across.crossVectors(chord, new Vector3(0, 0, 1));
  if (across.length() < 0.25) across.set(1, 0, 0);
  return across.normalize();
}

/** Lighter (up to 1) or darker (down to -1), keeping it colourful. */
export function shade(color: Color, amount: number, turnHue = 0): Color {
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  const l = amount > 0 ? lerp(hsl.l, 1, amount) : hsl.l * (1 + amount);
  return new Color().setHSL((hsl.h + turnHue + 1) % 1, hsl.s, l);
}

/** The first choice that shows up against `on`. */
export function contrast(back: Color, ...colors: Color[]): Color {
  const apart = (c: Color) => Math.abs(c.r - back.r) + Math.abs(c.g - back.g) + Math.abs(c.b - back.b);
  return colors.find((color) => apart(color) > 0.35) ?? shade(back, -0.4);
}
