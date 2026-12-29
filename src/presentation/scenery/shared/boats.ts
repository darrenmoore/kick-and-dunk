import {
  BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry,
  SphereGeometry,
} from 'three';
import { joined, mix, repeatable } from './build.ts';

/**
 * One colour, and no texture places, so that all of a boat can be joined. Unlike `painted()`, the triangles go on sharing their
 * corners: a third of the work for the graphics card, which counts in a place with this many small round things.
 */
export function wood(geometry: BufferGeometry, ink: Color | string): BufferGeometry {
  const { r, g, b } = new Color(ink);
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  return shared(geometry.deleteAttribute('uv'));
}

/** Shapes can only be joined when all of them say which corners they share, even if that is none. */
export function shared(geometry: BufferGeometry): BufferGeometry {
  return geometry.index ? geometry : geometry.setIndex(Array.from({ length: geometry.getAttribute('position').count }, (_, i) => i));
}

interface HullShape {
  long: number;
  wide: number;
  deep: number;
  /** How high the front and the back come up above the middle. */
  bow: number;
  stern: number;
}

const PIECES = 12;

/** Half as wide as the boat at `t`, from 0 at the back to 1 at the front. */
const narrow = (t: number) => Math.max(0.04, Math.sin(Math.min(1, t * 1.25 + 0.17) * Math.PI) ** 0.55);

/** The height of the edge of the boat at `t`. */
export function gunwale({ deep, bow, stern }: HullShape, t: number): number {
  return deep + (t > 0.55 ? bow * ((t - 0.55) / 0.45) ** 2.4 : 0) + (t < 0.3 ? stern * ((0.3 - t) / 0.3) ** 2 : 0);
}

/** A slim wooden boat along X, its front at +X, floating on y = 0. */
export function hull(shape: HullShape, ink: string, stripe: string): BufferGeometry {
  const { long, wide, deep } = shape;
  const position: number[] = [];
  const color: number[] = [];
  const inside = mix(ink, '#140a1c', 0.55);
  // From the water up the side, over the edge, and down to the floor. Each: share of the width, height, colour.
  const rows = (t: number) => {
    const top = gunwale(shape, t);
    const bottom = top - deep * 1.05;
    const half = (wide / 2) * narrow(t);
    return [
      [half * 0.55, bottom], [half * 0.9, bottom + deep * 0.55], [half, top], [half * 0.8, top + 0.012], [half * 0.7, top - deep * 0.55], [0, top - deep * 0.62],
    ] as const;
  };
  const inks = [new Color(ink), new Color(stripe), mix(ink, '#ffe0a0', 0.5), inside, inside];
  for (let i = 0; i < PIECES; i++) {
    const [t0, t1] = [i / PIECES, (i + 1) / PIECES];
    const [a, b] = [rows(t0), rows(t1)];
    for (let j = 0; j < 5; j++) {
      const [a0, a1, b0, b1] = [a[j], a[j + 1], b[j], b[j + 1]];
      if (!a0 || !a1 || !b0 || !b1) continue;
      for (const way of [1, -1]) {
        const at = ([z, y]: readonly [number, number], t: number) => [(t - 0.5) * long, y, z * way];
        const [p, q, r, s] = [at(a0, t0), at(b0, t1), at(a1, t0), at(b1, t1)];
        const corners = way > 0 ? [p, q, r, r, q, s] : [p, r, q, r, s, q];
        for (const corner of corners) {
          position.push(...corner);
          const { r: red, g, b: blue } = inks[j] ?? inside;
          color.push(red, g, blue);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  return shared(geometry);
}

const SKIN = ['#c98a5c', '#b87848', '#d89c6c'] as const;

/** Someone sitting down, in the wide palm-leaf hat that keeps off the sun. Faces +X. */
export function sitting(shirt: string, look = 0, hat = true): BufferGeometry {
  const skin = SKIN[look % SKIN.length] ?? SKIN[0];
  const parts = [
    wood(new CylinderGeometry(0.075, 0.115, 0.24, 8).translate(0, 0.12, 0), shirt),
    wood(new BoxGeometry(0.17, 0.07, 0.19).translate(0.07, 0.035, 0), mix(shirt, '#201030', 0.55)),
    wood(new SphereGeometry(0.085, 9, 7).translate(0.01, 0.31, 0), skin),
    wood(new BoxGeometry(0.17, 0.045, 0.045).rotateZ(-0.45).translate(0.09, 0.17, 0.09), shirt),
    wood(new BoxGeometry(0.17, 0.045, 0.045).rotateZ(-0.45).translate(0.09, 0.17, -0.09), shirt),
  ];
  if (hat) {
    parts.push(
      wood(new ConeGeometry(0.19, 0.1, 12).translate(0, 0.395, 0), '#f0cf86'),
      wood(new CylinderGeometry(0.07, 0.085, 0.07, 10).translate(0, 0.42, 0), '#d9ac5c'),
    );
  } else {
    parts.push(wood(new SphereGeometry(0.093, 9, 6).translate(-0.015, 0.33, 0), '#231520'));
  }
  return joined(parts);
}

/** A round sunshade on a pole, in slices of two colours. */
export function umbrella(high: number, wide: number, one: string, two: string): BufferGeometry {
  const slices = 10;
  const position: number[] = [];
  const color: number[] = [];
  const inks = [new Color(one), new Color(two)];
  const rim = (i: number, r: number, y: number) => [Math.cos((i / slices) * Math.PI * 2) * r, y, Math.sin((i / slices) * Math.PI * 2) * r];
  const put = (ink: Color, ...corners: number[][]) => {
    for (const corner of corners) {
      position.push(...corner);
      color.push(ink.r, ink.g, ink.b);
    }
  };
  for (let i = 0; i < slices; i++) {
    const ink = inks[i % 2] ?? new Color(one);
    const [a, b] = [rim(i, wide * 0.3, high - 0.05), rim(i + 1, wide * 0.3, high - 0.05)];
    const [c, d] = [rim(i, wide / 2, high - 0.19), rim(i + 1, wide / 2, high - 0.19)];
    put(ink, [0, high, 0], b, a);
    put(ink, a, b, c, b, d, c);
    put(ink.clone().multiplyScalar(0.6), c, d, rim(i + 0.5, wide / 2, high - 0.25));
  }
  const cloth = new BufferGeometry();
  cloth.setAttribute('position', new Float32BufferAttribute(position, 3));
  cloth.computeVertexNormals();
  cloth.setAttribute('color', new Float32BufferAttribute(color, 3));
  return joined([
    shared(cloth),
    wood(new CylinderGeometry(0.016, 0.016, high, 5).translate(0, high / 2, 0), '#6a4028'),
    wood(new SphereGeometry(0.03, 6, 5).translate(0, high + 0.01, 0), '#ffd060'),
  ]);
}

const WARES = [
  ['#ffb52e', '#ff8a1f', 0.062], ['#e8322e', '#ff5a4a', 0.052], ['#7cc242', '#a8d850', 0.066], ['#f8e04a', '#ffd12e', 0.058],
  ['#c23a86', '#e85aa6', 0.05], ['#8a4ab0', '#a86acc', 0.055],
] as const;

/** A flat basket heaped with fruit or flowers. */
export function basket(kind: number, seed: number): BufferGeometry {
  const random = repeatable(seed);
  const [one, two, size] = WARES[kind % WARES.length] ?? WARES[0];
  const parts = [wood(new CylinderGeometry(0.17, 0.13, 0.08, 10).translate(0, 0.04, 0), '#a8743c')];
  for (const [count, ring, y] of [[7, 0.115, 0.1], [4, 0.06, 0.155], [1, 0, 0.205]] as const) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + random(0, 1);
      parts.push(wood(
        new IcosahedronGeometry(size * 1.08).translate(Math.cos(angle) * ring, y + random(-0.01, 0.01), Math.sin(angle) * ring),
        random(0, 1) > 0.5 ? one : two,
      ));
    }
  }
  return joined(parts);
}
