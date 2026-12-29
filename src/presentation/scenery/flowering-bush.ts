import { InstancedBufferAttribute, MeshBasicMaterial, PlaneGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { blossomInks, gustAt, puff } from './shared/blossom.ts';
import { atPlaces, css, drawn, mix, moving, repeatable } from './shared/build.ts';

const CELL = 256;
const LOOKS = 3;
/** Each is drawn in a box twice as wide as it is high. */
const BALLS = [
  [[52, 66, 30], [104, 52, 42], [156, 64, 32]],
  [[70, 58, 38], [128, 66, 30], [36, 78, 20], [164, 78, 20]],
  [[44, 74, 24], [84, 66, 32], [128, 54, 40], [168, 76, 22]],
] as const;

/** Low round bushes in flower, for the grass beside the pitch that only a wide screen shows. */
export default definePiece({
  label: 'Flowering bush',
  startsAt: { x: -13, z: 5 },
  settings: {
    height: { kind: 'number', label: 'Height', default: 0.85, min: 0.3, max: 3, step: 0.05 },
    leaves: { kind: 'color', label: 'Leaves', default: '#3f8f4e' },
    flowers: { kind: 'color', label: 'Flowers', default: '#ff7fb4' },
  },
  build({ arena, places, settings }) {
    const map = drawn(CELL * 2 * LOOKS, CELL, (pen) => {
      const random = repeatable(61);
      const green = {
        shade: mix(settings.leaves, '#123a52', 0.45), main: mix(settings.leaves, '#ffffff', 0.04), light: mix(settings.leaves, '#eaff9a', 0.45),
      };
      const pinks = [blossomInks(settings.flowers), blossomInks(css(mix(settings.flowers, '#ffffff', 0.6)))];
      BALLS.forEach((balls, i) => {
        pen.setTransform(CELL / 100, 0, 0, CELL / 100, i * CELL * 2, 0);
        for (const [x, y, r] of balls) puff(pen, random, x, y, r * 0.86, green, 150);
        for (const [x, y, r] of balls) {
          for (let n = 0; n < 15; n++) {
            const angle = random(0, 6.28);
            const out = Math.sqrt(random(0, 1)) * r * 0.74;
            puff(pen, random, x + Math.cos(angle) * out, y + Math.sin(angle) * out, random(3, 6.5), pinks[n % 3 ? 0 : 1] ?? green, 10);
          }
        }
        // Flat at the foot, where it stands in the grass.
        pen.clearRect(0, 97, 200, 3);
      });
    });
    map.anisotropy = 1;
    const standing = fromFence(arena, places);
    const { height } = settings;
    const card = new PlaneGeometry(height * 2, height).translate(0, height / 2, 0);
    card.setAttribute('look', new InstancedBufferAttribute(Float32Array.from(standing, (_, i) => i % LOOKS), 1));
    const material = new MeshBasicMaterial({ map, alphaTest: 0.5 });
    const time = moving(material, `
      vMapUv.x = (vMapUv.x + look) / ${LOOKS.toFixed(1)};
      transformed.x += position.y * (0.02 * sin(time * 1.3 + instanceMatrix[3].z) + 0.16 * ${gustAt('instanceMatrix[3].x')});`,
    { attributes: ['look'] });
    return { object: atPlaces(card, material, standing), update: (seconds) => void (time.value += seconds) };
  },
});
