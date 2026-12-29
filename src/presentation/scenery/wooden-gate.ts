import { BoxGeometry, type BufferGeometry, CylinderGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { atPlaces, joined, mix, painted, toon } from './shared/build.ts';

const PIECES = 12;

/** Two posts and two beams, the top one curling up at its ends. You walk through it to go up the hill. */
export default definePiece({
  label: 'Red wooden gate',
  startsAt: { z: -3.4 },
  settings: {
    height: { kind: 'number', label: 'Height', default: 1.7, min: 0.8, max: 8, step: 0.1 },
    wood: { kind: 'color', label: 'Wood', default: '#f0502f' },
    roof: { kind: 'color', label: 'Top and feet', default: '#33304a' },
  },
  build({ arena, places, settings }) {
    const { height } = settings;
    const half = height * 0.42;
    const thick = height * 0.055;
    const parts: BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      // They lean in towards the top.
      const post = new CylinderGeometry(thick * 0.9, thick * 1.1, height, 12).rotateZ(side * 0.045).translate(side * half, height / 2, 0);
      const foot = new CylinderGeometry(thick * 1.45, thick * 1.6, height * 0.13, 12).translate(side * half * 1.05, height * 0.065, 0);
      parts.push(painted(post, settings.wood), painted(foot, settings.roof));
    }
    const curl = (x: number) => height * 0.07 * Math.abs(x) ** 2.4;
    const beam = (reach: number, y: number, tall: number, deep: number, ink: Parameters<typeof painted>[1]) => {
      for (let i = 0; i < PIECES; i++) {
        const [from, to] = [(i / PIECES) * 2 - 1, ((i + 1) / PIECES) * 2 - 1];
        const rise = Math.atan2(curl(to) - curl(from), (to - from) * reach);
        const long = (((to - from) * reach) / Math.cos(rise)) * 1.04;
        parts.push(painted(
          new BoxGeometry(long, tall, deep).rotateZ(rise).translate(((from + to) / 2) * reach, y + (curl(from) + curl(to)) / 2, 0), ink));
      }
    };
    beam(height * 0.66, height * 1.04, height * 0.06, thick * 3.4, settings.roof);
    beam(height * 0.62, height * 0.975, height * 0.085, thick * 2.5, mix(settings.wood, '#ffb060', 0.12));
    parts.push(
      painted(new BoxGeometry(height * 1.06, height * 0.075, thick * 1.5).translate(0, height * 0.76, 0), settings.wood),
      painted(new BoxGeometry(height * 0.1, height * 0.16, thick * 1.2).translate(0, height * 0.87, 0), settings.roof),
    );
    return { object: atPlaces(joined(parts), toon(), fromFence(arena, places)) };
  },
});
