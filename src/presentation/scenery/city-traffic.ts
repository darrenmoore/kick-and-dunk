import { type BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, halfWidthAt } from './shared/backdrop.ts';
import { glow, joined, moving, ORDER, plane, repeatable } from './shared/build.ts';
import { diorama, lensOf } from './shared/diorama.ts';
import { AVENUE } from './shared/metropolis.ts';

const NEAREST = 100;
const FURTHEST = 1500;

/** Yellow cabs and other cars far below, in and out of the city. Goes with the skyscrapers, on their avenues. */
export default definePiece({
  label: 'Yellow cabs',
  settings: {
    cab: { kind: 'color', label: 'Cabs', default: '#ffc21a' },
    cars: { kind: 'number', label: 'Cars in each lane', default: 13, min: 1, max: 40, step: 1 },
    size: { kind: 'number', label: 'Size', default: 2.6, min: 1, max: 5, step: 0.1 },
    speed: { kind: 'number', label: 'Speed', default: 22, min: 0, max: 80, step: 1 },
  },
  build({ arena, settings, quality }) {
    const random = repeatable(47);
    const { zoom } = lensOf(arena);
    const span = FURTHEST - NEAREST;
    const bodies: BufferGeometry[] = [];
    const lights: BufferGeometry[] = [];
    const s = settings.size;
    // Only on the avenues that can be looked along.
    const avenues = Math.min(2, Math.ceil(((halfWidthAt(arena, farSide(arena)) * 260) / zoom) / AVENUE.every));
    for (let k = -avenues; k <= avenues; k++) {
      for (const [lane, way] of [[-8.6, 1], [-3.2, 1], [3.2, -1], [8.6, -1]] as const) {
        const count = Math.max(1, Math.round(settings.cars * (k ? 0.5 : 1)));
        for (let i = 0; i < count; i++) {
          const start = ((i + random(0, 0.7)) / count) * span;
          const drive = (part: BufferGeometry) => {
            const { count: points } = part.getAttribute('position');
            const fill = (value: number) => new Float32BufferAttribute(new Float32Array(points).fill(value), 1);
            return part.translate(k * AVENUE.every + lane, 0, 0).setAttribute('start', fill(start)).setAttribute('way', fill(way));
          };
          /** Only the sides that we can see: the top, the end towards us and the side towards the middle. */
          const box = (wide: number, tall: number, long: number, up: number, ink: Color | string) => {
            const [w, y0, y1, z] = [(wide * s) / 2, (up - tall / 2) * s, (up + tall / 2) * s, (long * s) / 2];
            const inner = k * AVENUE.every + lane > 0 ? -w : w;
            const parts = [
              plane(w * 2, y1 - y0, ink).translate(0, (y0 + y1) / 2, z),
              plane(w * 2, z * 2, new Color(ink).lerp(new Color('#ffffff'), 0.18)).rotateX(-Math.PI / 2).translate(0, y1, 0),
              plane(z * 2, y1 - y0, new Color(ink).multiplyScalar(0.7)).rotateY(Math.sign(inner) * Math.PI / 2).translate(inner, (y0 + y1) / 2, 0),
            ];
            for (const part of parts) bodies.push(drive(part));
          };
          const cab = random(0, 1) < 0.62;
          const paint = cab ? settings.cab : ['#e8f0ff', '#d8453a', '#3f74d8', '#2a3350', '#7fd0c0'][Math.floor(random(0, 5))] ?? '#e8f0ff';
          const roof = new Color(paint).lerp(new Color('#ffffff'), 0.35);
          box(1.9, 0.85, 4.6, 0.65, new Color(paint).multiplyScalar(0.92));
          box(1.6, 0.62, 2.4, 1.35, '#1c2a4c');
          bodies.push(drive(plane(1.62 * s, 2.3 * s, roof).rotateX(-Math.PI / 2).translate(0, 1.72 * s, 0)));
          // Lamps on whichever end we can see.
          const ink = way > 0 ? '#fff4c8' : '#ff3524';
          for (const side of [-0.66, 0.66]) bodies.push(drive(plane(0.48 * s, 0.34 * s, ink).translate(side * s, 0.75 * s, 2.36 * s)));
          if (cab) bodies.push(drive(plane(0.75 * s, 0.3 * s, '#fff6c0').translate(0, 1.95 * s, 0.2 * s)));
          lights.push(drive(plane(5.6 * s, 3.4 * s, way > 0 ? '#ffd890' : '#d8301c').translate(0, 0.8 * s, 2.5 * s)));
        }
      }
    }
    const drive = `
      float far = ${NEAREST.toFixed(1)} + mod(start - way * time * speed, ${span.toFixed(1)});
      transformed.z -= far;`;
    const move = { uniforms: { speed: { value: settings.speed } }, attributes: ['start', 'way'] };
    const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
    const cars = new Mesh(joined(bodies), material);
    cars.frustumCulled = false;
    const times = [moving(material, drive, move)];
    const object = diorama(arena).add(cars);
    if (quality === 'high') {
      const shine = glow('#ffffff', 0.55);
      times.push(moving(shine, drive, move));
      const halo = new Mesh(joined(lights), shine);
      halo.frustumCulled = false;
      halo.renderOrder = ORDER.behindFence - 3;
      object.add(halo);
    }
    return { object, update: (seconds) => times.forEach((time) => (time.value += seconds)) };
  },
});
