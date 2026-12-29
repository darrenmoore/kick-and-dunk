import { BoxGeometry, type BufferGeometry, CylinderGeometry, SphereGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { atPlaces, joined, mix, painted, toon } from './shared/build.ts';

const PIECES = 10;
const DEEP = 0.62;

/** A little round bridge over a stream. At turn 0 you cross it from left to right. */
export default definePiece({
  label: 'Red bridge',
  startsAt: { x: -4.9, z: -2.95 },
  settings: {
    length: { kind: 'number', label: 'Length', default: 2.7, min: 1, max: 8, step: 0.1 },
    rise: { kind: 'number', label: 'How round', default: 0.5, min: 0.1, max: 1.5, step: 0.05 },
    wood: { kind: 'color', label: 'Wood', default: '#ee4a30' },
    planks: { kind: 'color', label: 'Planks', default: '#c98a5a' },
    caps: { kind: 'color', label: 'Knobs', default: '#ffc83d' },
  },
  build({ arena, places, settings }) {
    const { length, rise } = settings;
    const parts: BufferGeometry[] = [];
    /** Its height along the bridge, from -1 at one end to 1 at the other. */
    const deck = (t: number) => 0.06 + rise * Math.cos((t * Math.PI) / 2) ** 1.3;
    const bent = (y: number, tall: number, deep: number, z: number, ink: Parameters<typeof painted>[1]) => {
      for (let i = 0; i < PIECES; i++) {
        const [from, to] = [(i / PIECES) * 2 - 1, ((i + 1) / PIECES) * 2 - 1];
        const wide = ((to - from) * length) / 2;
        const up = Math.atan2(deck(to) - deck(from), wide);
        parts.push(painted(
          new BoxGeometry((wide / Math.cos(up)) * 1.05, tall, deep).rotateZ(up)
            .translate(((from + to) / 2) * (length / 2), y + (deck(from) + deck(to)) / 2, z), ink));
      }
    };
    bent(0, 0.05, DEEP, 0, settings.planks);
    for (const side of [-1, 1]) {
      const z = (side * DEEP) / 2;
      const ink = side < 0 ? mix(settings.wood, '#5a1440', 0.35) : settings.wood;
      bent(-0.03, 0.12, 0.06, z, ink);
      bent(0.19, 0.035, 0.035, z, ink);
      bent(0.34, 0.05, 0.055, z, ink);
      for (let i = 0; i <= 6; i++) {
        const t = (i / 6) * 2 - 1;
        const big = i % 3 === 0;
        const tall = big ? 0.5 : 0.36;
        const x = t * (length / 2) * 0.98;
        parts.push(painted(new CylinderGeometry(big ? 0.045 : 0.025, big ? 0.045 : 0.025, tall, 6).translate(x, deck(t) + tall / 2, z), ink));
        if (big) parts.push(painted(new SphereGeometry(0.06, 6, 5).scale(1, 1.25, 1).translate(x, deck(t) + tall + 0.03, z), settings.caps));
      }
    }
    return { object: atPlaces(joined(parts), toon(), fromFence(arena, places)) };
  },
});
