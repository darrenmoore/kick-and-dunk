import { CapsuleGeometry, CylinderGeometry, Group, IcosahedronGeometry, SphereGeometry } from 'three';
import type { Random } from '../../../core/random.ts';
import { joined, painted, toon } from '../../scenery/shared/build.ts';
import { createMany } from './many.ts';

const SKINS = ['#f2c39b', '#e8b088', '#cf8f62', '#a8683f', '#7a4a2c'];
const HAIR = ['#2b2230', '#6a3f24', '#f2c53d', '#ff77b7', '#35c8ff', '#b5502a', '#7ee05a'];

const dot = (x: number, y: number, z: number, r: number, color: string) => painted(new SphereGeometry(r, 6, 5).translate(x, y, z), color);

/** Both arms up, and little legs. White where the shirt is. */
function body() {
  const arm = (way: number) => painted(new CapsuleGeometry(0.055, 0.26, 3, 6).rotateZ(-way * 0.62).translate(way * 0.27, 0.66, 0), '#ffffff');
  const leg = (way: number) => painted(new CylinderGeometry(0.06, 0.06, 0.16, 6).translate(way * 0.09, 0.08, 0), '#9a90b8');
  return joined([painted(new CapsuleGeometry(0.17, 0.2, 4, 10).translate(0, 0.38, 0), '#ffffff'), arm(1), arm(-1), leg(1), leg(-1)]);
}

/** A round head and hands. White where the skin is. */
const head = () => joined([
  painted(new SphereGeometry(0.21, 14, 10).translate(0, 0.78, 0), '#ffffff'),
  dot(-0.37, 0.8, 0, 0.065, '#ffffff'), dot(0.37, 0.8, 0, 0.065, '#ffffff'),
]);

/** Big shining eyes and a wide open laugh with teeth. By itself, because the dark line round it would look like black tears. */
function face() {
  const flat = (x: number, y: number, z: number, wide: number, high: number, color: string) =>
    painted(new SphereGeometry(1, 10, 8).scale(wide, high, 0.014).translate(x, y, z), color);
  const eye = (way: number) => [flat(way * 0.078, 0.815, 0.196, 0.029, 0.04, '#33182a'), flat(way * 0.078 + 0.009, 0.831, 0.209, 0.01, 0.012, '#ffffff')];
  return joined([...eye(1), ...eye(-1), flat(0, 0.715, 0.194, 0.075, 0.05, '#7d2338'), flat(0, 0.742, 0.203, 0.05, 0.014, '#ffffff'), flat(0, 0.69, 0.2, 0.04, 0.018, '#ff7f8f')]);
}

const hair = () => painted(new IcosahedronGeometry(0.225, 1).scale(1, 0.85, 1).translate(0, 0.84, -0.035), '#ffffff');

/** Lots of little fans, 1 high, all with their arms up: big enough to have a face and simple enough to have a hundred. */
export function createPeople(count: number, random: Random) {
  const parts = [createMany(body(), toon(), count, { line: 1.05 }), createMany(head(), toon(), count, { line: 1.05 }), createMany(hair(), toon(), count, { line: 1.05 }), createMany(face(), toon(), count, { line: 0 })] as const;
  const pick = (from: readonly string[]) => from[Math.floor(random() * from.length)] ?? '#ffffff';
  return {
    object: new Group().add(...parts.map(({ object }) => object)),
    /** Everybody in a shirt of one of these colours. */
    dress(shirts: readonly string[]): void {
      const [shirt, skin, top] = parts;
      for (let i = 0; i < count; i++) {
        shirt.tint(i, pick(shirts));
        skin.tint(i, pick(SKINS));
        top.tint(i, pick(HAIR));
      }
    },
    put(i: number, x: number, y: number, z: number, size: number, turn = 0, tilt = 0, tall = 1): void {
      for (const part of parts) part.put(i, x, y, z, size, { y: turn, z: tilt }, tall);
    },
    placed(): void {
      for (const part of parts) part.placed();
    },
  };
}
