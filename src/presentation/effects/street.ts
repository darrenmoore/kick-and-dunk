import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, PlaneGeometry, SphereGeometry } from 'three';
import { cfg } from '../../content/config.ts';
import type { Random } from '../../core/random.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { joined, painted, repeatable, toon } from '../scenery/shared/build.ts';
import { createPeople } from './shared/people.ts';

const WALLS = ['#ff8fb0', '#ffc46b', '#7fd4ff', '#b79bff', '#8fe0a0', '#ff9d7a', '#ffe08a'];
const FLAGS = ['#ff4fa3', '#ffc531', '#35c8ff', '#7ee05a', '#ff7a3d'];
/** One length of street. Two of them take turns, so it has to look the same at both ends. */
const HOUSES = 9, WIDE = 3, LENGTH = HOUSES * WIDE;

/** Where somebody can lean out of a window and wave. */
interface Window { x: number; y: number }

function row(windows: Window[]): BufferGeometry {
  const random = repeatable(31);
  const parts: BufferGeometry[] = [];
  const box = (x: number, y: number, z: number, wide: number, high: number, deep: number, color: string) =>
    parts.push(painted(new BoxGeometry(wide, high, deep).translate(x, y, z), color));
  for (let i = 0; i < HOUSES; i++) {
    const x = (i + 0.5) * WIDE - LENGTH / 2;
    const high = random(3.7, 4.9);
    const wall = WALLS[(i * 3) % WALLS.length] ?? '#ffffff';
    box(x, high / 2, -0.5, WIDE - 0.06, high, 1, wall);
    // A roof of one kind or the other.
    if (i % 2) parts.push(painted(new ConeGeometry(WIDE * 0.72, 1.0, 4).rotateY(Math.PI / 4).scale(1, 1, 0.4).translate(x, high + 0.5, -0.5), '#8a3f6b'));
    else box(x, high + 0.08, -0.45, WIDE + 0.04, 0.22, 1.14, '#fff6e6');
    for (const side of [-0.72, 0.72]) {
      const y = high - 1.0;
      box(x + side, y, 0.01, 0.86, 1.0, 0.06, '#fff6e6');
      box(x + side, y, 0.04, 0.68, 0.82, 0.05, random(0, 1) < 0.7 ? '#ffe28a' : '#4a4aa8');
      box(x + side, y - 0.55, 0.1, 0.96, 0.12, 0.22, '#c25a7a');
      parts.push(...[-0.3, 0, 0.3].map((leaf) => painted(new IcosahedronGeometry(0.11, 0).translate(x + side + leaf, y - 0.44, 0.16), random(0, 1) < 0.5 ? '#4fbf5a' : '#ff5f9a')));
      if (random(0, 1) < 0.75) windows.push({ x: x + side, y: y - 0.62 });
    }
    // Shop fronts, for whoever has a tall screen.
    box(x, 1.0, 0.02, 2.3, 1.2, 0.08, '#3a3a90');
    for (let stripe = 0; stripe < 6; stripe++) box(x - 1.15 + (stripe + 0.5) * 0.383, 1.85, 0.25, 0.383, 0.1, 0.5, stripe % 2 ? '#ffffff' : FLAGS[i % FLAGS.length] ?? '#ffffff');
    if (i % 3 === 0) {
      const lamp = x - WIDE / 2;
      parts.push(painted(new CylinderGeometry(0.045, 0.06, 4.1, 6).translate(lamp, 2.05, 0.95), '#2c2450'), painted(new SphereGeometry(0.17, 10, 8).translate(lamp, 4.18, 0.95), '#fff6c0'));
      // Flags in a long loop from this lamp to the next.
      for (let flag = 0; flag < 24; flag++) {
        const share = (flag + 0.5) / 24;
        const sag = 4 * share * (1 - share) * 0.75;
        parts.push(painted(new ConeGeometry(0.15, 0.3, 3).rotateX(Math.PI).scale(1, 1, 0.12).translate(lamp + share * WIDE * 3, 3.85 - sag, 0.95), FLAGS[flag % FLAGS.length] ?? '#ffffff'));
      }
    }
  }
  return joined(parts.map((part) => {
    part.deleteAttribute('uv');
    return part;
  }));
}

/** A street of houses going by, with flags and people at the windows. 0,0,0 is the pavement in front of them. */
const street: Effect = {
  label: 'Street going by',
  seconds: () => cfg('ending.effects.street.seconds'),
  shownAt: 'goal',
  closeUp: 4,
  build({ random }: { random: Random }) {
    const windows: Window[] = [];
    const shape = row(windows);
    const material = toon();
    const rows = [0, 1].map(() => new Mesh(shape, material));
    const people = createPeople(windows.length * 2, random);
    const road = new Mesh(painted(new PlaneGeometry(60, 9).rotateX(-Math.PI / 2).translate(0, 0.03, 4.5), '#3c3a66'), material);
    return {
      object: new Group().add(...rows, people.object, road),
      start({ color }) {
        people.dress([color, '#ffc531', '#ff4fa3', '#ffffff']);
      },
      draw(age) {
        const { speed } = cfg('ending.effects.street');
        const gone = (age * speed * (isCalm() ? 0.35 : 1)) % LENGTH;
        rows.forEach((each, i) => { each.position.x = i * LENGTH - gone; });
        for (let i = 0; i < windows.length * 2; i++) {
          const at = windows[i % windows.length];
          if (!at) continue;
          const x = at.x + (i < windows.length ? 0 : LENGTH) - gone;
          people.put(i, x, at.y + Math.abs(Math.sin(age * 5 + i)) * 0.08, 0.02, 0.8, 0, Math.sin(age * 6 + i * 2) * 0.13);
        }
        people.placed();
      },
    };
  },
};
export default street;
