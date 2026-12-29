import { BoxGeometry, type BufferGeometry, CircleGeometry, CylinderGeometry, Mesh, SphereGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, halfWidthAt, sides } from './shared/backdrop.ts';
import { PROMENADE, shoreAt } from './shared/bay.ts';
import { umbrella, wood } from './shared/boats.ts';
import { joined, mix, repeatable, toon } from './shared/build.ts';

const TOWELS = [['#ff6f91', '#fff3d6'], ['#2fbfd0', '#fff3d6'], ['#ffb52e', '#ff6f4a'], ['#7a5ad8', '#ffd6ea'], ['#48c878', '#fff3d6']] as const;
/** Room on the sand for the game of foot-volley, and whatever else has a place of its own. */
const CLEAR = 1.75;

const flat = (part: BufferGeometry, ink: Parameters<typeof wood>[1]) => wood(part, ink);

/** A striped towel lying on the sand. */
const towel = ([one, two]: readonly [string, string]): BufferGeometry[] =>
  Array.from({ length: 6 }, (_, i) => flat(new BoxGeometry(0.12, 0.02, 0.36).translate((i - 2.5) * 0.12, 0.012, 0), i % 2 ? two : one));

/** A wooden chair with a cloth seat, to lie back in. */
const chair = ([one, two]: readonly [string, string]): BufferGeometry[] => [
  flat(new BoxGeometry(0.34, 0.03, 0.26).translate(0.1, 0.11, 0), one),
  ...[-0.085, 0, 0.085].map((z, i) => flat(new BoxGeometry(0.03, 0.36, 0.085).rotateZ(0.55).translate(-0.155, 0.26, z), i % 2 ? two : one)),
  flat(new BoxGeometry(0.025, 0.13, 0.27).translate(0.22, 0.06, 0), '#a8703c'),
  flat(new BoxGeometry(0.025, 0.13, 0.27).translate(-0.02, 0.06, 0), '#a8703c'),
];

/** A castle of sand with a paper flag, a bucket and a spade beside it. */
const castle = (): BufferGeometry[] => [
  flat(new CylinderGeometry(0.26, 0.31, 0.1, 10).translate(0, 0.05, 0), '#f0c070'),
  ...[[-0.15, 0.1], [0.15, 0.1], [0, -0.06]].flatMap(([x = 0, z = 0], i) => [
    flat(new CylinderGeometry(0.075, 0.09, 0.2 + (i === 2 ? 0.12 : 0), 8).translate(x, 0.17, z), i === 2 ? '#ffd890' : '#f6cc80'),
    flat(new CylinderGeometry(0.0, 0.085, 0.1, 8).translate(x, 0.32 + (i === 2 ? 0.06 : 0), z), '#e8a85c'),
  ]),
  flat(new BoxGeometry(0.012, 0.16, 0.012).translate(0, 0.5, -0.06), '#fff6e0'),
  flat(new BoxGeometry(0.11, 0.06, 0.012).translate(0.06, 0.55, -0.06), '#ff4f86'),
  flat(new CylinderGeometry(0.075, 0.055, 0.12, 8).translate(0.42, 0.06, 0.05), '#2f9af0'),
  flat(new SphereGeometry(0.066, 8, 5).scale(1, 0.4, 1).translate(0.42, 0.12, 0.05), '#ffd890'),
];

/** Three surfboards stuck upright in the sand. */
const surfboards = (): BufferGeometry[] => (['#ff5a6e', '#ffd23e', '#2fc6c0'] as const).flatMap((ink, i) => [
  flat(new SphereGeometry(0.5, 10, 10).scale(0.27, 1.12, 0.05).rotateZ((i - 1) * -0.13).translate((i - 1) * 0.31, 0.5, i * 0.03), ink),
  flat(new BoxGeometry(0.035, 0.92, 0.055).rotateZ((i - 1) * -0.13).translate((i - 1) * 0.31, 0.5, i * 0.03), '#fff6e0'),
]);

/** A cart with a straw roof that sells cold coconuts and fruit. */
const cart = (): BufferGeometry[] => {
  const parts = [
    flat(new BoxGeometry(0.95, 0.36, 0.42).translate(0, 0.38, 0), '#1fb4a8'),
    ...[-0.38, -0.19, 0, 0.19, 0.38].map((x) => flat(new BoxGeometry(0.095, 0.3, 0.02).translate(x, 0.38, 0.215), '#fff3d6')),
    flat(new BoxGeometry(1.06, 0.05, 0.52).translate(0, 0.58, 0), '#ffcf4a'),
    ...[-0.46, 0.46].flatMap((x) => [
      flat(new CylinderGeometry(0.02, 0.02, 0.72, 5).translate(x, 0.93, 0), '#a8703c'),
      flat(new CylinderGeometry(0.16, 0.16, 0.05, 12).rotateX(Math.PI / 2).translate(x * 0.62, 0.16, 0.2), '#ff6f3a'),
    ]),
  ];
  for (let i = 0; i < 3; i++) parts.push(flat(new CylinderGeometry(0.18 + i * 0.2, 0.4 + i * 0.2, 0.15, 14).scale(1, 1, 0.62).translate(0, 1.5 - i * 0.11, 0), mix('#f2cf74', '#b8803a', i * 0.22)));
  for (let i = 0; i < 9; i++) parts.push(flat(new SphereGeometry(0.07, 8, 6).translate(-0.42 + i * 0.105, 0.66, 0.06 + (i % 2) * 0.1), (['#58b848', '#58b848', '#ff8a1f', '#ffd23e'] as const)[i % 4] ?? '#58b848'));
  return parts;
};

/** A cheerful day on the beach: sunshades, towels, chairs, sandcastles, surfboards and a coconut cart. */
export default definePiece({
  label: 'Parasols and towels',
  settings: {
    every: { kind: 'number', label: 'Metres between them', default: 1.5, min: 0.8, max: 5, step: 0.1 },
    size: { kind: 'number', label: 'Size', default: 1, min: 0.5, max: 2, step: 0.05 },
    cartAt: { kind: 'number', label: 'Coconut cart', default: -1.2, min: -15, max: 15, step: 0.1 },
    clearAt: { kind: 'number', label: 'Leave room here', default: 0, min: -15, max: 15, step: 0.5 },
  },
  build({ arena, settings }) {
    const random = repeatable(31);
    const fence = farSide(arena);
    const { size } = settings;
    const reach = halfWidthAt(arena, fence - 3);
    const parts: BufferGeometry[] = [];
    const put = (what: BufferGeometry[], x: number, z: number, turn: number, big = 1) =>
      parts.push(...what.map((part) => part.scale(size * big, size * big, size * big).rotateY(turn).translate(x, 0.035, z)));
    const paints = [['#ff4f6e', '#fff6e0'], ['#ffc21e', '#ff7a2e'], ['#1fb8c8', '#fff6e0'], ['#7a4ad8', '#ffd23e'], ['#38b85a', '#fff6e0'], ['#ff7ab4', '#fff6e0']] as const;
    put(cart(), settings.cartAt, fence - PROMENADE - 0.3, 0);
    const spots: { x: number; z: number }[] = [];
    const count = Math.floor((reach * 2) / settings.every);
    for (let i = 0; i <= count; i++) {
      const x = -reach + i * settings.every + random(-0.25, 0.25);
      if (Math.abs(x - settings.clearAt) < CLEAR + 0.3 || Math.abs(x - settings.cartAt) < 0.95) continue;
      spots.push({ x, z: fence - PROMENADE - 0.3 - random(0, 1) * Math.max(0.1, shoreAt(x) - PROMENADE - 0.95) });
    }
    // The beach goes on beside the ends of the pitch, where a wide screen shows it.
    const beside = Math.max(...sides(arena).map(({ x }) => x)) + PROMENADE;
    for (const way of [-1, 1]) {
      for (let row = 0; row < 4; row++) spots.push({ x: way * (beside + 0.9 + ((row * 1.7) % 2.6) + random(0, 0.5)), z: fence + 0.4 + row * 1.9 + random(-0.3, 0.3) });
    }
    spots.forEach(({ x, z }, i) => {
      const kind = i % 7;
      if (kind === 3) put(surfboards(), x, z, random(-0.3, 0.3));
      else if (kind === 5) put(castle(), x, z + 0.1, random(-0.4, 0.4), 1.1);
      else {
        const [one, two] = paints[i % paints.length] ?? paints[0];
        // Its shadow on the sand, away from the sun.
        parts.push(flat(new CircleGeometry(0.44 * size, 14).rotateX(-Math.PI / 2).scale(1.15, 1, 0.75).translate(x + 0.3, 0.038, z - 0.02), '#cf9c5c'));
        put([umbrella(0.98, 0.98, one, two).rotateZ(random(-0.16, 0.16))], x, z, random(0, 1));
        const cloth = TOWELS[i % TOWELS.length] ?? TOWELS[0];
        put(i % 2 ? chair(cloth) : towel(cloth), x + (i % 3 ? 0.4 : -0.42), z + 0.16, random(-0.4, 0.4));
      }
    });
    return { object: new Mesh(joined(parts), toon()) };
  },
});
