import { BoxGeometry, type BufferGeometry, CylinderGeometry, Group, MeshBasicMaterial } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { atPlaces, glow, joined, mix, ORDER, painted, plane, toon } from './shared/build.ts';

const LAMP = 0.4;
/** Tips the lamps down towards the pitch, in radians. */
const TIP = 0.35;

export default definePiece({
  label: 'Floodlight',
  startsAt: { z: -0.65 },
  settings: {
    height: { kind: 'number', label: 'Height', default: 3.3, min: 2, max: 12, step: 0.1 },
    across: { kind: 'number', label: 'Lamps across', default: 3, min: 1, max: 6, step: 1 },
    rows: { kind: 'number', label: 'Rows of lamps', default: 2, min: 1, max: 4, step: 1 },
    metal: { kind: 'color', label: 'Metal', default: '#3a2a55' },
    glow: { kind: 'color', label: 'Glow', default: '#fff0c0' },
  },
  build({ arena, places, settings, quality }) {
    const standing = fromFence(arena, places);
    const { height, across, rows, metal } = settings;
    const wide = across * LAMP;
    const tall = rows * LAMP;
    const frame = mix(metal, '#ffffff', 0.1);
    const steel: BufferGeometry[] = [
      painted(new CylinderGeometry(0.09, 0.15, height, 8).translate(0, height / 2, 0), metal),
      painted(new CylinderGeometry(0.2, 0.24, 0.3, 8).translate(0, 0.15, 0), frame),
      painted(new BoxGeometry(wide * 0.7, 0.1, 0.14).translate(0, height - 0.12, 0), frame),
    ];
    const head = (part: BufferGeometry) => part.rotateX(TIP).translate(0, height + tall / 2, 0.12);
    steel.push(head(painted(new BoxGeometry(wide + 0.14, tall + 0.14, 0.12), metal)));
    const lamps: BufferGeometry[] = [];
    const halos: BufferGeometry[] = [];
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < rows; j++) {
        const x = (i - (across - 1) / 2) * LAMP;
        const y = (j - (rows - 1) / 2) * LAMP;
        steel.push(head(painted(new BoxGeometry(LAMP * 0.92, LAMP * 0.92, 0.1).translate(x, y, 0.08), frame)));
        lamps.push(head(plane(LAMP * 0.7, LAMP * 0.7, mix(settings.glow, '#ffffff', 0.35)).translate(x, y, 0.14)));
        halos.push(head(plane(LAMP * 2.6, LAMP * 2.6, mix(settings.glow, '#000000', 0.8)).translate(x, y, 0.2)));
      }
    }
    halos.push(head(plane(wide * 4.2, wide * 3.4, mix(settings.glow, '#000000', 0.55)).translate(0, 0, 0.25)));

    const object = new Group();
    object.add(
      atPlaces(joined(steel), toon(), standing),
      atPlaces(joined(lamps), new MeshBasicMaterial({ vertexColors: true }), standing),
    );
    if (quality === 'high') {
      const halo = atPlaces(joined(halos), glow(), standing);
      halo.renderOrder = ORDER.glow;
      object.add(halo);
    }
    return { object };
  },
});
