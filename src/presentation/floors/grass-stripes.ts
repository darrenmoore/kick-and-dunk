import { Group, Mesh, RepeatWrapping, type Texture } from 'three';
import { cfg } from '../../content/config.ts';
import { floorInks, groundGeometry } from '../arena/ground.ts';
import { pitchMarkings } from '../arena/markings.ts';
import type { FloorStyle } from '../arena/piece.ts';
import { drawn, ORDER, repeatable } from '../scenery/shared/build.ts';
import { groundMaterial } from './shared/ground_material.ts';

const TILE_METRES = 2.4;
const BLADES = 5200;

// Drawn once: copies share it, so dragging a slider in the arena tool does not draw it again.
let drawnBlades: Texture | undefined;

/** Blades of grass, lighter and darker than the colour they are drawn over. Joins up with itself. */
function blades(): Texture {
  const size = 512;
  const map = drawn(size, size, (pen) => {
    pen.fillStyle = '#e6e6e6';
    pen.fillRect(0, 0, size, size);
    const random = repeatable(7);
    pen.lineWidth = 2;
    for (let i = 0; i < BLADES; i++) {
      const [x, y, lean, tall] = [random(0, size), random(0, size), random(-4, 4), random(6, 17)];
      const light = random(0, 1) > 0.5;
      pen.strokeStyle = `rgb(${light ? '255 255 255' : '120 130 120'} / ${random(0.1, 0.4)})`;
      for (const [dx, dy] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]] as const) {
        pen.beginPath();
        pen.moveTo(x + dx, y + dy);
        pen.lineTo(x + dx + lean, y + dy - tall);
        pen.stroke();
      }
    }
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.setScalar(1 / TILE_METRES);
  return map;
}

const colors = [
  { label: 'Light stripe', default: '#5fa53f' },
  { label: 'Dark stripe', default: '#4f9136' },
  { label: 'Around the pitch', default: '#2c2444' },
] as const;

export default {
  label: 'Striped grass',
  colors,
  build(arena) {
    const { length } = arena.pitch;
    const [light, dark, around] = floorInks(arena, colors);
    // Always an even number, so each half of the pitch is the mirror of the other.
    const stripes = Math.max(2, Math.round(length / cfg('arenas.ground.stripe') / 2) * 2);
    const wide = length / stripes;

    const cuts = Array.from({ length: stripes + 5 }, (_, i) => (i - 2) * wide - length / 2);
    const geometry = groundGeometry(arena, cuts, (zone, x) => {
      if (zone === 'around') return around;
      const stripe = Math.floor((x + length / 2) / wide) % 2 ? dark : light;
      return zone === 'pitch' ? stripe : stripe.clone().multiplyScalar(0.62);
    });
    const ground = new Mesh(geometry, groundMaterial((drawnBlades ??= blades()).clone()));
    ground.receiveShadow = true;
    ground.renderOrder = ORDER.ground;
    return new Group().add(ground, pitchMarkings(arena));
  },
} satisfies FloorStyle;
