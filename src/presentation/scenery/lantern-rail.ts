import {
  BoxGeometry, type BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  OctahedronGeometry, SphereGeometry,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { along, sides } from './shared/backdrop.ts';
import { wood } from './shared/boats.ts';
import { glow, joined, mix, moving, ORDER, plane, toon } from './shared/build.ts';

const POST_EVERY = 1.75;
/** A tall post after this many short ones. */
const TALL_EVERY = 3;
const SAG = 0.42;
const BULB_EVERY = 0.24;

/** A paper lantern, brightest low down where its light is. The ribs are darker rings. */
function lantern(ink: Color, size: number): BufferGeometry {
  const ball = wood(new SphereGeometry(size, 10, 6), ink);
  const at = ball.getAttribute('position');
  const color: number[] = [];
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i) / size;
    const facing = Math.max(0, at.getZ(i) / size);
    const lit = ink.clone().lerp(new Color('#fff2b8'), 0.55 * facing ** 1.5 * (1 - Math.abs(y + 0.25) * 0.75));
    lit.multiplyScalar(Math.round((y + 1) * 4) % 2 ? 1 : 0.86);
    color.push(lit.r, lit.g, lit.b);
  }
  ball.setAttribute('color', new Float32BufferAttribute(color, 3));
  return joined([
    ball.scale(1, 0.88, 1),
    wood(new CylinderGeometry(size * 0.42, size * 0.42, size * 0.16, 7).translate(0, size * 0.9, 0), '#5a2418'),
    wood(new CylinderGeometry(size * 0.42, size * 0.42, size * 0.16, 7).translate(0, -size * 0.9, 0), '#5a2418'),
    wood(new CylinderGeometry(size * 0.05, size * 0.16, size * 0.8, 5).translate(0, -size * 1.35, 0), '#ffc23a'),
  ]);
}

/** A low carved rail, so that what is behind it can be seen, with strings of bulbs and paper lanterns above. */
export default definePiece({
  label: 'Lantern rail',
  settings: {
    wood: { kind: 'color', label: 'Wood', default: '#8c2f2a' },
    gold: { kind: 'color', label: 'Gold', default: '#ffc04a' },
    height: { kind: 'number', label: 'Height of the rail', default: 0.55, min: 0.3, max: 1.5, step: 0.05 },
    poles: { kind: 'number', label: 'Height of the strings', default: 2.15, min: 1, max: 5, step: 0.05 },
    one: { kind: 'color', label: 'First lantern', default: '#ff9a2e' },
    two: { kind: 'color', label: 'Second lantern', default: '#ff5a6e' },
    three: { kind: 'color', label: 'Third lantern', default: '#ffd23e' },
  },
  build({ arena, settings, quality }) {
    const { height, poles } = settings;
    const still: BufferGeometry[] = [];
    const lamps: BufferGeometry[] = [];
    const halos: BufferGeometry[] = [];
    const ends = { left: arena.colors.left, right: arena.colors.right };
    const dark = mix(settings.wood, '#1a0a20', 0.45);
    const shine = mix(settings.gold, '#fff4d0', 0.35);

    for (const side of sides(arena)) {
      const { length } = side;
      const gaps = Math.max(TALL_EVERY, Math.round(length / POST_EVERY / TALL_EVERY) * TALL_EVERY);
      const at = (i: number) => (i / gaps - 0.5) * length;
      const put = (part: BufferGeometry, ink: Color | string) => still.push(along(wood(part, ink), side));
      const strand = (part: BufferGeometry, free: number) =>
        lamps.push(along(part.setAttribute('free', new Float32BufferAttribute(new Float32Array(part.getAttribute('position').count).fill(free), 1)), side));

      put(new BoxGeometry(length, 0.14, 0.26).translate(0, 0.07, 0), dark);
      put(new BoxGeometry(length, 0.035, 0.29).translate(0, 0.145, 0), mix(settings.wood, settings.gold, 0.3));
      put(new BoxGeometry(length, 0.075, 0.12).translate(0, height, 0), settings.wood);
      put(new BoxGeometry(length, 0.022, 0.14).translate(0, height + 0.045, 0), shine);
      for (let i = 0; i <= gaps; i++) {
        const tall = i % TALL_EVERY === 0;
        const x = at(i);
        const top = tall ? poles : height + 0.12;
        put(new CylinderGeometry(tall ? 0.045 : 0.065, 0.075, top, 6).translate(x, top / 2, 0), settings.wood);
        put(new CylinderGeometry(0.09, 0.09, 0.05, 6).translate(x, height + 0.08, 0), settings.gold);
        // A lotus bud on every post.
        put(new SphereGeometry(tall ? 0.085 : 0.095, 7, 5).scale(1, 0.85, 1).translate(x, top + 0.05, 0), settings.gold);
        put(new CylinderGeometry(0.004, tall ? 0.062 : 0.07, 0.17, 6).translate(x, top + 0.17, 0), shine);
        if (i === gaps) continue;
        const next = at(i + 1);
        const middle = (x + next) / 2;
        const span = next - x - 0.16;
        const [low, high] = [0.17, height - 0.04];
        const lean = Math.atan2(high - low, span / 2);
        for (const half of [-0.25, 0.25]) {
          for (const way of [-1, 1]) {
            put(new BoxGeometry(Math.hypot(span / 2, high - low), 0.028, 0.03).rotateZ(way * lean)
              .translate(middle + half * span, (low + high) / 2, 0), mix(settings.wood, settings.gold, 0.35));
          }
          put(new OctahedronGeometry(0.075).scale(1, 1, 0.5).translate(middle + half * span, (low + high) / 2, 0.02), shine);
        }
      }

      for (let i = 0; i < gaps; i += TALL_EVERY) {
        const [from, to] = [at(i), at(i + TALL_EVERY)];
        const wide = to - from;
        const hangs = (x: number) => poles - SAG * (1 - ((x - (from + to) / 2) / (wide / 2)) ** 2);
        const bulbs = Math.round(wide / BULB_EVERY);
        for (let n = 0; n < bulbs; n++) {
          const [x, next] = [from + (wide * n) / bulbs, from + (wide * (n + 1)) / bulbs];
          const drop = Math.atan2(hangs(next) - hangs(x), next - x);
          strand(wood(new CylinderGeometry(0.008, 0.008, wide / bulbs * 1.03, 3, 1, true).rotateZ(drop - Math.PI / 2)
            .translate((x + next) / 2, (hangs(x) + hangs(next)) / 2, 0), '#3a2030'), 0);
          if (!n) continue;
          strand(wood(new OctahedronGeometry(0.031).translate(x, hangs(x) - 0.03, 0), '#fff0b0'), 0);
          halos.push(along(plane(0.21, 0.21, mix(settings.one, '#ffd890', 0.4)).translate(x, hangs(x) - 0.03, 0.03), side));
        }
        const inks = side.name === 'far' ? [settings.one, settings.two, settings.three] : [ends[side.name], '#ffe9c0', ends[side.name]];
        [0.22, 0.5, 0.78].forEach((share, n) => {
          const x = from + share * wide;
          const size = n === 1 ? 0.17 : 0.135;
          const y = hangs(x) - size - 0.07;
          const ink = new Color(inks[(n + i / TALL_EVERY) % 3] ?? settings.one);
          strand(lantern(ink, size).translate(x, y, 0), 1 + (x + 20) * 0.7);
          halos.push(along(plane(size * 6.4, size * 6.4, ink.clone().multiplyScalar(0.62)).translate(x, y, 0.2), side));
          if (side.name === 'far') {
            // Its light on the edge of the shiny floor. Further in, gold on a green floor looks like a stain.
            halos.push(along(plane(1.5, 0.7, ink.clone().multiplyScalar(0.3)).rotateX(-Math.PI / 2).translate(x, 0.03, 0.55), side));
            halos.push(along(plane(1.7, 2.6, mix(settings.two, '#000000', 0.88)).rotateX(-Math.PI / 2).translate(x, 0.045, 0.7), side));
          }
        });
      }
    }

    const material = new MeshBasicMaterial({ vertexColors: true });
    const time = moving(material, `
      float swing = step(0.5, free) * ${(poles + 0.1).toFixed(2)};
      transformed.x += (swing - step(0.5, free) * position.y) * 0.06 * sin(time * 1.1 + free * 2.0);
      transformed.z += (swing - step(0.5, free) * position.y) * 0.05 * sin(time * 0.8 + free);`, { attributes: ['free'] });
    const object = new Group().add(new Mesh(joined(still), toon()), new Mesh(joined(lamps), material));
    if (quality === 'high') {
      const halo = new Mesh(joined(halos), glow('#ffffff', 0.8));
      halo.renderOrder = ORDER.glow;
      object.add(halo);
    }
    return { object, update: (seconds) => void (time.value += seconds) };
  },
});
