import { BoxGeometry, type BufferGeometry, Group, MeshBasicMaterial } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence, halfWidthAt } from './shared/backdrop.ts';
import { atPlaces, glow, joined, mix, ORDER, painted, plane, toon } from './shared/build.ts';

const DEEP = 1.7;
const THICK = 0.34;
const PILLAR_EVERY = 4.6;

/** Runs right across the picture. Its place is the ground under it, and a train at the same z can ride on top. */
export default definePiece({
  label: 'Bridge',
  startsAt: { z: -2.65 },
  settings: {
    height: { kind: 'number', label: 'Height', default: 2.2, min: 0.5, max: 10, step: 0.1 },
    concrete: { kind: 'color', label: 'Concrete', default: '#35305e' },
    strip: { kind: 'color', label: 'Light along the edge', default: '#4a7dff' },
    lamps: { kind: 'color', label: 'Lamps underneath', default: '#ff9a4a' },
  },
  build({ arena, places, settings, quality }) {
    const standing = fromFence(arena, places);
    const object = new Group();
    if (quality === 'low') return { object };
    const { height, concrete } = settings;
    const half = Math.max(...standing.map(({ z }) => halfWidthAt(arena, z)));
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, ink: Parameters<typeof painted>[1]) =>
      painted(new BoxGeometry(w, h, d).translate(x, y, z), ink);
    const light = mix(concrete, '#b9a0ff', 0.16);
    const dark = mix(concrete, '#0a0620', 0.45);
    const solid: BufferGeometry[] = [
      box(half * 2, THICK, DEEP, 0, height - THICK / 2, 0, concrete),
      box(half * 2, 0.16, 0.12, 0, height + 0.05, DEEP / 2, light),
      box(half * 2, 0.1, DEEP * 0.7, 0, height - THICK - 0.05, 0, dark),
    ];
    const lit: BufferGeometry[] = [plane(half * 2, 0.045, settings.strip).translate(0, height - THICK * 0.62, DEEP / 2 + 0.02)];
    const halos: BufferGeometry[] = [
      plane(half * 2.4, 0.5, mix(settings.strip, '#000000', 0.55)).translate(0, height - THICK * 0.62, DEEP / 2 + 0.05),
    ];
    const pillars = Math.floor(half / PILLAR_EVERY);
    for (let i = -pillars; i <= pillars; i++) {
      const x = (i + 0.5) * PILLAR_EVERY;
      solid.push(box(0.62, height - THICK, 0.7, x, (height - THICK) / 2, 0, dark), box(1.5, 0.3, DEEP * 0.9, x, height - THICK - 0.15, 0, concrete));
      for (const side of [-1, 1]) {
        const lamp = x + side * PILLAR_EVERY * 0.25;
        lit.push(plane(0.5, 0.06, mix(settings.lamps, '#ffffff', 0.35)).translate(lamp, height - THICK - 0.16, DEEP * 0.4));
        halos.push(plane(2, 1.3, mix(settings.lamps, '#000000', 0.45)).translate(lamp, height - THICK - 0.3, DEEP * 0.42));
      }
    }
    const halo = atPlaces(joined(halos), glow(), standing);
    halo.renderOrder = ORDER.behindFence;
    object.add(
      atPlaces(joined(solid), toon(), standing),
      atPlaces(joined(lit), new MeshBasicMaterial({ vertexColors: true }), standing),
      halo,
    );
    return { object };
  },
});
