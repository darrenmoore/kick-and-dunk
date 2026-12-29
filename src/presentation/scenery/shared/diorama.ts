import { type BufferGeometry, Color, BufferGeometry as Geometry, Float32BufferAttribute, Group, Matrix4, Vector3 } from 'three';
import type { Arena } from '../../../content/arena.ts';
import { farSide } from './backdrop.ts';

/** How high above its streets a city is seen from, in metres of that city. */
export const EYE = 70;
/** Where its horizon lies, as a share of what shows above the foot of the fence. */
const HORIZON = 0.69;
/** How much of it shows from left to right: lower shows more. */
const NARROW = 2.08;
/** Metres behind the fence of what is furthest off. Just in front of the cloth that the sky hangs on. */
const DEEPEST = 5;
/** Nearer to us than this many metres of the city, nothing may stand. */
const NEAREST = 60;
/** Room between the fence and the nearest things in the city. */
const ROOM = 0.75;

/** How high the picture reaches at the fence. */
function topOfPicture({ camera }: Arena, reach: number): number {
  const up = Math.atan2(camera.height, camera.distance) - (camera.fieldOfView * Math.PI) / 360;
  return camera.height - reach * Math.tan(up);
}

/** Turns places in the city into metres beside the fence, as seen from the game camera. */
export function lensOf(arena: Arena) {
  const top = topOfPicture(arena, arena.camera.distance - farSide(arena));
  return { horizon: top * HORIZON, zoom: top * NARROW };
}

/**
 * A whole city squeezed into the few metres between the fence and the sky. What you put in the group is in the city's own
 * metres: x from the middle, y above its streets, and z away from us, so -500 is half a kilometre off. From the game camera
 * it looks exactly as if you stood EYE metres above those streets. As it is not a flat cloth, near things slide past far
 * ones when the camera moves.
 *
 * It is done with a matrix that divides by the distance, as a camera's does, so any Mesh works in it, with two rules:
 * `frustumCulled` has to be false, and the material may not need a light.
 */
export function diorama(arena: Arena): Group {
  const { height, distance } = arena.camera;
  const fence = farSide(arena);
  const reach = distance - fence;
  const { horizon, zoom } = lensOf(arena);
  // How much further off than the fence things stand is 1 / (far + near / metres away).
  const far = reach / (reach + DEEPEST);
  const near = NEAREST * (reach / (reach + ROOM) - far);
  const group = new Group();
  group.matrixAutoUpdate = false;
  group.matrix = new Matrix4().set(
    zoom, 0, 0, 0,
    0, zoom, -(height * far + horizon - height), height * near,
    0, 0, reach - distance * far, distance * near,
    0, 0, -far, near,
  ).multiply(new Matrix4().makeTranslation(0, -EYE, 0));
  return group;
}

/** What a face of a building is made of: rows of windows of some kind (0 and up), or one of these. */
export const FACE = { plain: -1, lamp: -2, crown: -3, water: -4, street: -5, roof: -6, alive: -7 } as const;

export type Spot = readonly [x: number, y: number, z: number];

/** Whether three points turn their back on us, and a little more than just so because the camera moves about. */
function facesAway(at: ArrayLike<number>, i: number): boolean {
  const point = (n: number) => at[i + n] ?? 0;
  const [ax, ay, az] = [point(0), point(1), point(2)];
  const [bx, by, bz, cx, cy, cz] = [point(3) - ax, point(4) - ay, point(5) - az, point(6) - ax, point(7) - ay, point(8) - az];
  const [x, y, z] = [by * cz - bz * cy, bz * cx - bx * cz, bx * cy - by * cx];
  return -ax * x + (EYE - ay) * y - az * z < -0.15 * Math.hypot(x, y, z) * Math.hypot(ax, EYE - ay, az);
}

/** The corners of something round that faces us. */
export const round = (x: number, y: number, z: number, wide: number, corners: number, tall = wide): Spot[] =>
  Array.from({ length: corners }, (_, i) => [x + Math.cos((i / corners) * Math.PI * 2) * wide, y + Math.sin((i / corners) * Math.PI * 2) * tall, z]);

/** Collects the faces of a city, for one draw. */
export class Faces {
  private readonly position: number[] = [];
  private readonly color: number[] = [];
  private readonly pane: number[] = [];
  /** Lamps that shine: a soft light is laid over each of them, in a second draw. */
  readonly glows: { at: Spot; size: number; ink: Color }[] = [];

  /** Corners from the bottom left, anticlockwise as we see it. `cells` counts windows across and up. */
  quad(corners: readonly [Spot, Spot, Spot, Spot], ink: Color, kind: number = FACE.plain, cells: readonly [u: number, v: number, wide: number, tall: number] = [0, 0, 1, 1]): void {
    const [u, v, wide, tall] = cells;
    for (const i of [0, 1, 2, 0, 2, 3] as const) {
      this.position.push(...corners[i]);
      this.color.push(ink.r, ink.g, ink.b);
      this.pane.push(u + (i === 1 || i === 2 ? wide : 0), v + (i > 1 ? tall : 0), kind);
    }
  }

  /** Any other shape in one colour, lit from above and a little from the left. */
  shape(geometry: BufferGeometry, ink: Color | string, kind: number = FACE.plain): void {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const at = flat.getAttribute('position');
    const normal = flat.getAttribute('normal');
    const { r, g, b } = new Color(ink);
    for (let i = 0; i < at.count; i++) {
      if (i % 3 === 0 && facesAway(at.array, i * 3)) {
        i += 2;
        continue;
      }
      const light = kind === FACE.plain ? 0.72 + 0.3 * normal.getY(i) - 0.22 * normal.getX(i) : 1;
      this.position.push(at.getX(i), at.getY(i), at.getZ(i));
      this.color.push(r * light, g * light, b * light);
      this.pane.push(0, 0, kind);
    }
    flat.dispose();
    geometry.dispose();
  }

  /** Any flat outline, anticlockwise as we see it. With `rim` its colour runs from `ink` in the middle to `rim` at the edge. */
  fan(middle: Spot, edge: readonly Spot[], ink: Color, rim: Color = ink, kind: number = FACE.plain): void {
    edge.forEach((spot, i) => {
      const next = edge[(i + 1) % edge.length] ?? spot;
      for (const [at, { r, g, b }] of [[middle, ink], [spot, rim], [next, rim]] as const) {
        this.position.push(...at);
        this.color.push(r, g, b);
        this.pane.push(0.5, 0.5, kind);
      }
    });
  }

  /**
   * Part of somebody small who is alive. All parts of one body have the same `beat`, so that they jump together at a goal.
   * `sways` says for each corner how many metres it waves from side to side, or, below 0, how high it bounces.
   */
  limb(corners: readonly Spot[], ink: Color, beat: number, sways: readonly number[] = []): void {
    for (let i = 1; i < corners.length - 1; i++) {
      for (const n of [0, i, i + 1]) {
        const at = corners[n];
        if (!at) continue;
        this.position.push(...at);
        this.color.push(ink.r, ink.g, ink.b);
        this.pane.push(beat, sways[n] ?? 0, FACE.alive);
      }
    }
  }

  /** A thin line that always shows its broad side to us. */
  line(a: Vector3, b: Vector3, thick: number, ink: Color, kind: number = FACE.plain): void {
    const across = new Vector3(a.y - b.y, b.x - a.x, 0).setLength(thick / 2);
    const spot = (at: Vector3, way: number): Spot => [at.x + across.x * way, at.y + across.y * way, at.z];
    this.quad([spot(a, -1), spot(b, -1), spot(b, 1), spot(a, 1)], ink, kind);
  }

  /** A round lamp, white in the middle. `shine` is how far its light reaches, in times its size. */
  lamp(x: number, y: number, z: number, size: number, ink: Color, shine = 0, kind: number = FACE.lamp): void {
    this.fan([x, y, z], round(x, y, z, size, size > 1.2 ? 10 : 6), new Color('#fffdf0'), ink, kind);
    if (shine) this.glows.push({ at: [x, y, z + 0.5], size: size * shine, ink });
  }

  /** Lamplight that lies on a roof and fades into it. */
  pool(x: number, y: number, z: number, size: number, ink: Color, roof: Color): void {
    const edge = Array.from({ length: 12 }, (_, i): Spot => [x + Math.cos((i / 6) * Math.PI) * size, y, z - Math.sin((i / 6) * Math.PI) * size]);
    this.fan([x, y, z], edge, ink, roof, FACE.roof);
  }

  build(): BufferGeometry {
    return new Geometry()
      .setAttribute('position', new Float32BufferAttribute(this.position, 3))
      .setAttribute('color', new Float32BufferAttribute(this.color, 3))
      .setAttribute('pane', new Float32BufferAttribute(this.pane, 3));
  }
}
