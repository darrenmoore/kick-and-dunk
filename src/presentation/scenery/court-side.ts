import {
  BoxGeometry, BufferGeometry, type Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, OctahedronGeometry, SphereGeometry,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { along, sides } from './shared/backdrop.ts';
import { wood } from './shared/boats.ts';
import { joined, mix, toon } from './shared/build.ts';

/** A big star painted on the ground. */
function star(radius: number): BufferGeometry {
  const position: number[] = [];
  const spot = (i: number) => {
    const out = i % 2 ? radius * 0.45 : radius;
    return [Math.sin((i / 5) * Math.PI) * out, 0, Math.cos((i / 5) * Math.PI) * out];
  };
  for (let i = 0; i < 10; i++) position.push(0, 0, 0, ...spot(i), ...spot(i + 1));
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('normal', new Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
}

/** What players leave beside a court: a bench with bags, a rack of balls, a cool box, and plants. Seen in wide windows only. */
export default definePiece({
  label: 'Bench and balls',
  settings: {
    bench: { kind: 'color', label: 'Bench', default: '#d98a4e' },
    left: { kind: 'color', label: 'Bags on the left', default: '#2f8af0' },
    right: { kind: 'color', label: 'Bags on the right', default: '#f0508e' },
    paint: { kind: 'color', label: 'Star on the ground', default: '#6a78b8' },
  },
  build({ arena, settings, quality }) {
    const group = new Group();
    if (quality === 'low') return { object: group };
    const parts: BufferGeometry[] = [];
    for (const side of sides(arena)) {
      if (side.name === 'far') continue;
      const put = (part: BufferGeometry, ink: Color | string) => parts.push(along(wood(part, ink), side));
      const team = settings[side.name];
      const iron = '#4a5a9c';
      // The star lies further out, the rest stands in a row behind the wall.
      put(star(1.5).translate(0.4, 0.012, -3.7), settings.paint);
      put(star(1.05).translate(0.4, 0.016, -3.7), mix(settings.paint, '#ffffff', 0.35));

      for (const z of [-1.28, -1.5]) put(new BoxGeometry(3, 0.07, 0.18).translate(-1.4, 0.46, z), settings.bench);
      for (const x of [-2.6, -0.2]) put(new BoxGeometry(0.09, 0.44, 0.4).translate(x, 0.22, -1.39), iron);
      put(new BoxGeometry(0.72, 0.36, 0.34).translate(-2.2, 0.68, -1.4), team);
      put(new BoxGeometry(0.74, 0.07, 0.36).translate(-2.2, 0.72, -1.4), '#ffffff');
      put(new BoxGeometry(0.5, 0.06, 0.4).translate(-1.1, 0.53, -1.4), '#fff4dc');
      for (const x of [-0.55, -0.35]) {
        put(new CylinderGeometry(0.055, 0.055, 0.24, 7).translate(x, 0.62, -1.4), '#7fe0f0');
        put(new CylinderGeometry(0.035, 0.035, 0.06, 6).translate(x, 0.77, -1.4), '#ffffff');
      }

      for (const y of [0.16, 0.6]) {
        for (const z of [-1.24, -1.6]) put(new BoxGeometry(1.7, 0.045, 0.045).translate(1.75, y, z), iron);
        const inks = y < 0.3 ? ['#ff8a2a', '#ffffff', '#ff8a2a', '#ffd23e'] : ['#ffffff', '#ff8a2a', '#5fd0c0', '#ff8a2a'];
        inks.forEach((ink, i) => put(new SphereGeometry(0.19, 7, 5).translate(1.15 + i * 0.4, y + 0.17, -1.42), ink));
      }
      for (const x of [0.9, 2.6]) put(new BoxGeometry(0.05, 0.8, 0.4).translate(x, 0.4, -1.42), iron);

      put(new BoxGeometry(0.8, 0.42, 0.5).translate(3.5, 0.21, -1.5), '#e8f2ff');
      put(new BoxGeometry(0.86, 0.12, 0.56).translate(3.5, 0.47, -1.5), team);

      for (const [x, z] of [[-3.9, -1.5], [4.9, -1.6], [-4.4, -4.4]] as const) {
        put(new CylinderGeometry(0.42, 0.32, 0.5, 9, 1, true).translate(x, 0.25, z), '#d9713f');
        for (const [dx, dy, dz, size] of [[0, 0.75, 0, 0.42], [-0.26, 0.62, 0.12, 0.3], [0.27, 0.66, 0.08, 0.32]] as const) {
          put(new SphereGeometry(size, 7, 5).translate(x + dx, dy, z + dz), dx ? '#4fae66' : '#3a9458');
        }
        for (const [dx, dy] of [[-0.18, 0.86], [0.12, 1.02], [0.32, 0.8]] as const) put(new OctahedronGeometry(0.1).translate(x + dx, dy, z + 0.34), '#ffd84a');
      }
    }
    return { object: group.add(new Mesh(joined(parts), toon())) };
  },
});
