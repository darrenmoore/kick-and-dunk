import { type BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, SphereGeometry, Vector3 } from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, fromFence, sides } from './shared/backdrop.ts';
import { basket, gunwale, hull, sitting, umbrella, wood } from './shared/boats.ts';
import { glow, joined, moving, ORDER, placeMatrix, plane, toon } from './shared/build.ts';

const SHAPE = { long: 2.3, wide: 0.62, deep: 0.17, bow: 0.3, stern: 0.22 };
const PAINT = ['#8a4a2c', '#3f7a6a', '#a8602c', '#6a3a4c'] as const;
const SHIRTS = ['#e8487a', '#3f8ae0', '#ff9a3a', '#58b868', '#8a5ad0'] as const;
const SHADES = [['#ff5a4a', '#fff0d0'], ['#2fb8a0', '#ffe070'], ['#ff8ac0', '#fff4e0'], ['#ffb52e', '#e8402c'], ['#5a8af0', '#fff0d0']] as const;

/** Little boats that sell fruit, flowers and hot noodles. Each place gets different wares, and all are one draw. */
export default definePiece({
  label: 'Floating market',
  startsAt: { x: -6, z: -1.2 },
  settings: {
    lamps: { kind: 'color', label: 'Lamps', default: '#ffb040' },
  },
  build({ arena, places, settings, quality }) {
    const quay = Math.max(...sides(arena).map(({ x }) => x)) + SHAPE.long / 2 + 0.2;
    // On a longer pitch, those beside it would lie on the grass.
    const standing = fromFence(arena, places).map((place) =>
      (place.z > farSide(arena) - 0.4 && Math.abs(place.x) < quay ? { ...place, x: place.x < 0 ? -quay : quay } : place));
    const boats: BufferGeometry[] = [];
    const lights: BufferGeometry[] = [];
    standing.forEach((place, i) => {
      const [one, two] = SHADES[i % SHADES.length] ?? SHADES[0];
      const paint = PAINT[i % PAINT.length] ?? PAINT[0];
      const parts = [
        hull(SHAPE, paint, i % 2 ? '#f0c050' : '#d8402c'),
        umbrella(1.12, 1.12, one, two).rotateZ(0.08).translate(-0.32, 0.12, -0.05),
        sitting(SHIRTS[i % SHIRTS.length] ?? SHIRTS[0], i).translate(-0.62, 0.12, 0.03),
      ];
      for (let j = 0; j < 4; j++) {
        parts.push(basket(i * 2 + j, i * 7 + j + 1).scale(1.08, 1.08, 1.08).translate(-0.18 + j * 0.31, 0.12 + (j === 3 ? 0.05 : 0), j % 2 ? 0.05 : -0.04));
      }
      if (i % 3 === 1) {
        parts.push(wood(new CylinderGeometry(0.13, 0.1, 0.2, 10).translate(0.95, gunwale(SHAPE, 0.8) - 0.04, 0), '#c8c8d8'));
      }
      // A lamp hangs from the front of each sunshade.
      const [lampX, lampY, lampZ] = [0.14, 0.86, 0.3];
      parts.push(
        wood(new CylinderGeometry(0.006, 0.006, 0.16, 4).translate(lampX, lampY + 0.12, lampZ), '#3a2020'),
        wood(new SphereGeometry(0.068, 8, 6).scale(1, 1.25, 1).translate(lampX, lampY, lampZ), '#fff0b0'),
      );
      const at = placeMatrix({ ...place, y: place.y + 0.03 });
      const boat = joined(parts);
      const count = boat.getAttribute('position').count;
      boats.push(boat.setAttribute('beat', new Float32BufferAttribute(new Float32Array(count).fill(i * 1.9), 1)).applyMatrix4(at));

      const lamp = new Vector3(lampX, lampY, lampZ).applyMatrix4(at);
      lights.push(
        plane(1.25, 1.25, settings.lamps).translate(lamp.x, lamp.y, lamp.z + 0.12),
        plane(1.7, 0.85, settings.lamps).rotateX(-Math.PI / 2).translate(lamp.x, 0.06, lamp.z + 0.45),
      );
    });
    const paint = toon();
    paint.side = DoubleSide;
    const time = moving(paint, `
      transformed.y += 0.018 * sin(time * 1.3 + beat);
      transformed.x += 0.012 * position.y * sin(time * 0.9 + beat);`, { attributes: ['beat'] });
    const object = new Group().add(new Mesh(joined(boats), paint));
    if (quality === 'high') {
      const halo = new Mesh(joined(lights), glow('#ffffff', 0.62));
      halo.renderOrder = ORDER.behindFence;
      object.add(halo);
    }
    return { object, update: (seconds) => void (time.value += seconds) };
  },
});
