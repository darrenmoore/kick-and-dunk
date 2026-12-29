import {
  BoxGeometry, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, OctahedronGeometry, RepeatWrapping, SphereGeometry,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { along, sides } from './shared/backdrop.ts';
import { wood } from './shared/boats.ts';
import { drawn, glow, joined, mix, moving, ORDER, plane, repeatable, toon } from './shared/build.ts';

const POST_EVERY = 1.62;
const BULB_EVERY = 0.27;
const SAG = 0.4;
/** Metres for one drawing of bricks. */
const BRICKS = 1.28;

const brickPicture = () => {
  const map = drawn(256, 256, (pen) => {
    const random = repeatable(19);
    pen.fillStyle = 'rgb(150 140 150)';
    pen.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) {
      for (let i = -1; i < 4; i++) {
        const light = random(205, 255);
        pen.fillStyle = `rgb(${light} ${light * 0.97} ${light * 0.97})`;
        // The same brick at both ends, so that it joins up with itself.
        const x = i * 64 + (row % 2) * 32;
        if (row % 2 && i === -1) pen.fillStyle = 'rgb(228 220 220)';
        if (row % 2 && i === 3) pen.fillStyle = 'rgb(228 220 220)';
        pen.fillRect(x + 2.5, row * 32 + 2.5, 59, 27);
      }
    }
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  return map;
};

/** A low brick wall round the roof with a rail on it, pots of flowers, and strings of bulbs at the two ends. */
export default definePiece({
  label: 'Edge of the roof',
  settings: {
    brick: { kind: 'color', label: 'Bricks', default: '#b8524a' },
    cap: { kind: 'color', label: 'Stone on top', default: '#e8dcd6' },
    rail: { kind: 'color', label: 'Rail', default: '#2f5fb8' },
    height: { kind: 'number', label: 'Height of the wall', default: 0.4, min: 0.2, max: 1.5, step: 0.05 },
    poles: { kind: 'number', label: 'Height of the strings', default: 2.3, min: 1, max: 5, step: 0.05 },
    bulb: { kind: 'color', label: 'Bulbs', default: '#ffcf70' },
  },
  build({ arena, settings, quality }) {
    const { height, poles } = settings;
    const random = repeatable(37);
    const walls: BufferGeometry[] = [];
    const still: BufferGeometry[] = [];
    const bulbs: BufferGeometry[] = [];
    const halos: BufferGeometry[] = [];
    const railLight = mix(settings.rail, '#ffffff', 0.45);

    for (const side of sides(arena)) {
      const { length } = side;
      const put = (part: BufferGeometry, ink: Color | string) => still.push(along(wood(part, ink), side));
      const wall = new BoxGeometry(length + 0.24, height, 0.24).translate(0, height / 2, 0);
      const [at, normal, uv] = [wall.getAttribute('position'), wall.getAttribute('normal'), wall.getAttribute('uv')];
      for (let i = 0; i < at.count; i++) uv.setXY(i, (Math.abs(normal.getX(i)) > 0.5 ? at.getZ(i) : at.getX(i)) / BRICKS, at.getY(i) / BRICKS);
      walls.push(along(wall.toNonIndexed(), side));
      put(new BoxGeometry(length + 0.34, 0.075, 0.36).translate(0, height + 0.037, 0), settings.cap);
      const gaps = Math.max(2, Math.round(length / POST_EVERY));
      const top = height + 0.46;
      for (let i = 0; i <= gaps; i++) {
        const x = (i / gaps - 0.5) * length;
        put(new CylinderGeometry(0.026, 0.026, top - height, 5, 1, true).translate(x, (top + height) / 2, 0), settings.rail);
        put(new SphereGeometry(0.047, 6, 3).translate(x, top + 0.02, 0), railLight);
      }
      for (const [y, thick] of [[top, 0.026], [height + 0.26, 0.015]] as const) {
        put(new CylinderGeometry(thick, thick, length, 6, 1, true).rotateZ(Math.PI / 2).translate(0, y, 0), y === top ? railLight : settings.rail);
      }
      if (side.name === 'far') {
        // Pots with flowers on the wall, never the same distance apart.
        for (const share of [-0.36, -0.245, -0.075, 0.055, 0.21, 0.385]) {
          const x = share * length + random(-0.12, 0.12);
          const y = height + 0.075;
          put(new CylinderGeometry(0.12, 0.085, 0.17, 9, 1, true).translate(x, y + 0.085, 0.06), '#d9713f');
          put(new CylinderGeometry(0.135, 0.135, 0.045, 9).translate(x, y + 0.17, 0.06), '#ec8a52');
          const ink = ['#ffd23e', '#ff6f8e', '#ffffff', '#ff9a3a'][Math.floor(random(0, 4))] ?? '#ffd23e';
          for (let i = 0; i < 9; i++) {
            const [dx, dy, dz] = [random(-0.15, 0.15), random(0.03, 0.2), random(-0.08, 0.1)];
            put(new SphereGeometry(random(0.05, 0.075), 5, 3).translate(x + dx, y + 0.17 + dy, 0.06 + dz), i % 3 === 0 ? '#3f9a58' : i % 3 === 1 ? '#5cba68' : ink);
          }
        }
        continue;
      }

      // Bulbs on a wire, from post to post along the two ends.
      const spans = 3;
      for (let i = 0; i <= spans; i++) {
        const x = (i / spans - 0.5) * length;
        put(new CylinderGeometry(0.035, 0.045, poles, 7).translate(x, poles / 2, -0.02), settings.rail);
        put(new ConeGeometry(0.07, 0.1, 7).translate(x, poles + 0.05, -0.02), railLight);
        if (i === spans) continue;
        const wide = length / spans;
        const count = Math.round(wide / BULB_EVERY);
        const hangs = (t: number) => poles - 0.04 - SAG * 4 * t * (1 - t);
        for (let n = 0; n < count; n++) {
          const [t0, t1] = [n / count, (n + 1) / count];
          const lean = Math.atan2(hangs(t1) - hangs(t0), wide / count);
          const free = (part: BufferGeometry) => {
            const points = part.getAttribute('position').count;
            bulbs.push(along(part.setAttribute('free', new Float32BufferAttribute(new Float32Array(points).fill(1 + i), 1)), side));
          };
          free(wood(new CylinderGeometry(0.009, 0.009, (wide / count) * 1.03, 3, 1, true).rotateZ(lean - Math.PI / 2)
            .translate(x + ((t0 + t1) / 2) * wide, (hangs(t0) + hangs(t1)) / 2, 0), '#1c2648'));
          if (!n) continue;
          free(wood(new OctahedronGeometry(0.05).scale(1, 1.25, 1).translate(x + t0 * wide, hangs(t0) - 0.07, 0), mix(settings.bulb, '#fffbe8', 0.6)));
          halos.push(along(plane(0.4, 0.4, settings.bulb).translate(x + t0 * wide, hangs(t0) - 0.07, 0.04), side));
        }
      }
    }
    const material = new MeshBasicMaterial({ vertexColors: true });
    const time = moving(material, 'transformed.y += 0.018 * sin(time * 1.3 + free * 2.1);', { attributes: ['free'] });
    const object = new Group().add(
      new Mesh(joined(walls), new MeshLambertMaterial({ map: brickPicture(), color: settings.brick, emissive: new Color(settings.brick).multiplyScalar(0.16) })),
      new Mesh(joined(still), toon()),
      new Mesh(joined(bulbs), material),
    );
    if (quality === 'high') {
      const halo = new Mesh(joined(halos), glow('#ffffff', 0.7));
      halo.renderOrder = ORDER.glow;
      object.add(halo);
    }
    return { object, update: (seconds) => void (time.value += seconds) };
  },
});
