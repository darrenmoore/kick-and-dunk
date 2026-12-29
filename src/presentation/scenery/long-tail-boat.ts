import { type BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, PlaneGeometry, TorusGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence, halfWidthAt } from './shared/backdrop.ts';
import { gunwale, hull, sitting, wood } from './shared/boats.ts';
import { atPlaces, glow, joined, moving, ORDER, plane, toon } from './shared/build.ts';

const SHAPE = { long: 3.5, wide: 0.52, deep: 0.17, bow: 0.95, stern: 0.16 };
const RIBBONS = ['#ff4f8e', '#ffd23e', '#3fd08a', '#ff8a2e', '#4fb4ff'] as const;
const LAMPS = [-0.95, -0.35] as const;

/** Points that move with the wind rather than with the boat have a number above 0. */
function loose(part: BufferGeometry, amount: (x: number, y: number) => number): BufferGeometry {
  const at = part.getAttribute('position');
  return part.setAttribute('loose', new Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => amount(at.getX(i), at.getY(i))), 1));
}
const fixed = (part: BufferGeometry) => loose(part, () => 0);

/**
 * Glides from one side of the picture to the other and comes back later. Its place says how far behind the fence it goes;
 * at turn 180 it goes to the left. `x` is how far along it is when the match begins.
 * For two to take turns in the picture, start them half a loop apart: with one at `x`, one that comes back starts at `-x - reach`.
 */
export default definePiece({
  label: 'Long-tail boat',
  startsAt: { z: -2.2 },
  settings: {
    paint: { kind: 'color', label: 'Boat', default: '#9a4a2c' },
    stripe: { kind: 'color', label: 'Stripe', default: '#2fa88a' },
    roof: { kind: 'color', label: 'Roof', default: '#e8a03c' },
    speed: { kind: 'number', label: 'Speed', default: 0.55, min: 0, max: 4, step: 0.05 },
  },
  build({ arena, places, settings, quality }) {
    const standing = fromFence(arena, places);
    const { long } = SHAPE;
    const parts: BufferGeometry[] = [hull(SHAPE, settings.paint, settings.stripe)];
    for (const x of [-1.12, -0.18]) {
      for (const z of [-0.2, 0.2]) parts.push(wood(new CylinderGeometry(0.018, 0.018, 0.6, 5).translate(x, 0.44, z), '#5a3020'));
    }
    // A round roof, in stripes, with a gold edge that hangs over a little.
    const stripes = 7;
    const arch = (x: number, long: number, round: number, ink: string) =>
      parts.push(wood(new CylinderGeometry(round, round, long, 8, 1, true, -0.95, 1.9).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2)
        .scale(1, 0.8, 1).translate(x, 0.5, 0), ink));
    const wide = 1.12 / stripes;
    for (let i = 0; i < stripes; i++) arch(-0.65 + (i - 3) * wide, wide, 0.32, i % 2 ? '#fff0d0' : settings.roof);
    for (const x of [-1.22, -0.08]) arch(x, 0.05, 0.335, '#ffcf5a');
    // The engine at the back turns a small screw at the end of a very long pole.
    parts.push(
      wood(new CylinderGeometry(0.022, 0.022, 1.4, 5).rotateZ(Math.PI / 2 + 0.3).translate(-long / 2 - 0.5, 0.22, 0.05), '#7a6a86'),
      wood(new CylinderGeometry(0.09, 0.09, 0.2, 7).rotateZ(Math.PI / 2).translate(-long / 2 + 0.12, 0.42, 0.02), '#4a4a60'),
      sitting('#2f62d8', 1).translate(-long / 2 + 0.4, 0.17, 0),
      sitting('#ff7a5a', 0).translate(0.2, 0.1, 0.02),
      sitting('#ffd04a', 2, false).translate(0.62, 0.12, -0.02),
      sitting('#58c890', 1, false).translate(-0.6, 0.1, 0.02),
    );
    const moored = parts.map(fixed);

    // Flowers and ribbons round the bow, which bring luck on the water.
    const t = 0.94;
    const bowX = (t - 0.5) * long;
    const bowY = gunwale(SHAPE, t);
    RIBBONS.slice(0, 4).forEach((ink, i) => {
      const down = i * 0.055;
      moored.push(fixed(wood(new TorusGeometry(0.058 + i * 0.008, 0.026, 5, 9).rotateY(Math.PI / 2).rotateZ(0.75)
        .translate(bowX - down * 1.0, bowY - down * 0.95 - 0.06, 0), ink)));
    });
    RIBBONS.forEach((ink, i) => {
      const ribbon = new PlaneGeometry(0.075, 0.62, 1, 5).translate(0, -0.31, 0);
      const strip = loose(wood(ribbon, ink), (_, y) => -y / 0.62);
      moored.push(strip.translate(bowX - 0.03 - i * 0.045, bowY - 0.08 - i * 0.03, 0.09 + (i % 2) * 0.02));
    });
    // Foam where it cuts the water, and behind it. Soft, because thin lines on the water shimmer.
    const lights: BufferGeometry[] = [];
    const foam = (x: number, z: number, long: number, wide: number, turn: number, ink: string) =>
      lights.push(plane(long, wide, ink).rotateX(-Math.PI / 2).rotateY(turn).translate(x, 0.012, z));
    for (const way of [-1, 1]) {
      foam(-0.35, way * 0.34, 3.6, 0.2, way * 0.07, '#8aa4d8');
      // Short waves that spread out behind it and die away.
      for (const [back, out, ink] of [[2.15, 0.3, '#6c86c0'], [2.75, 0.42, '#46588c'], [3.4, 0.54, '#2a3660']] as const) {
        foam(-back, way * out, 1, 0.26, way * 0.5, ink);
      }
    }

    const reach = halfWidthAt(arena, Math.min(...standing.map(({ z }) => z))) + long;
    const starts = new Float32Array(standing.map(({ x, turn }) => (Math.abs(turn) === 180 ? -x : x) + reach));
    const span = (reach * 2).toFixed(2);
    // The place's own matrix comes after this, so "forwards" is always +X, and size is allowed for.
    const glide = `
      float size = length(instanceMatrix[0].xyz);
      transformed.y += 0.022 * sin(time * 1.4 + start);
      transformed.x += (mod(start + time * speed, ${span}) - ${(reach).toFixed(2)}) / size;`;
    const boat = toon();
    boat.side = DoubleSide;
    const uniforms = { speed: { value: settings.speed } };
    const times = [moving(boat, `
      transformed.x -= loose * loose * (0.22 + 0.08 * sin(time * 3.1 + position.y * 7.0 + start));
      transformed.z += loose * 0.07 * sin(time * 4.3 + position.y * 9.0 + position.x * 20.0);
      transformed.y += loose * 0.12;
      ${glide}`, { uniforms, attributes: ['loose', 'start'] })];
    const onLane = standing.map((place) => ({ ...place, x: 0, y: place.y + 0.03 }));
    const object = new Group();
    const boats = atPlaces(joined(moored), boat, onLane);
    boats.geometry.setAttribute('start', new InstancedBufferAttribute(starts, 1));
    boats.frustumCulled = false;
    object.add(boats);
    if (quality === 'high') {
      for (const x of LAMPS) {
        lights.push(
          plane(0.62, 0.62, '#ffb040').translate(x + 0.02, 0.5, 0.34), plane(0.2, 0.2, '#fff0c0').translate(x + 0.02, 0.5, 0.35),
          plane(1.1, 0.34, '#8a4a18').rotateX(-Math.PI / 2).translate(x, 0.02, 0.62),
        );
      }
    }
    const bright = glow('#ffffff', 0.9);
    bright.side = DoubleSide;
    times.push(moving(bright, `
      // Turned round, its lamps would be behind it.
      transformed.z *= sign(instanceMatrix[2].z);
      ${glide}`, { uniforms, attributes: ['start'] }));
    const shine = atPlaces(joined(lights), bright, onLane);
    shine.geometry.setAttribute('start', new InstancedBufferAttribute(starts, 1));
    shine.frustumCulled = false;
    shine.renderOrder = ORDER.behindFence;
    object.add(shine);
    return { object, update: (seconds) => times.forEach((time) => (time.value += seconds)) };
  },
});
