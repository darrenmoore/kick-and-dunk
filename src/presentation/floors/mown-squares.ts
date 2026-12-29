import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, RepeatWrapping, Shape, ShapeGeometry, type Texture, Vector3 } from 'three';
import type { Arena } from '../../content/arena.ts';
import { floorInks, groundGeometry, type Zone } from '../arena/ground.ts';
import { pitchMarkings } from '../arena/markings.ts';
import { halfWidthAt } from '../arena/outline.ts';
import type { FloorStyle } from '../arena/piece.ts';
import { GAP } from '../scenery/shared/backdrop.ts';
import { css, drawn, mix, ORDER, repeatable } from '../scenery/shared/build.ts';
import { groundMaterial } from './shared/ground_material.ts';

/** Metres. Ten go into the usual pitch, and turning it half way round gives the same squares. */
const SQUARE = 1.8;
const SIZE = 512;
const BLADES = 5200;
const PETALS = 440;
/** This share of them lies in drifts, and how many drifts there are. */
const DRIFTED = 0.6;
const DRIFTS = 15;

// Kept, because copies share them: dragging a slider in the arena tool does not draw them again.
const kept = new Map<string, Texture>();

/** Two by two squares, mown one way and the other. Joins up with itself. Give it one colour twice for plain grass. */
function squares(light: string, dark: string): Texture {
  const known = kept.get(light + dark);
  if (known) return known.clone();
  // Only the last few, or trying out colours would fill the memory.
  if (kept.size > 3) kept.clear();
  const map = drawn(SIZE, SIZE, (pen) => {
    const random = repeatable(7);
    const half = SIZE / 2;
    for (const [x, y, ink] of [[0, 0, light], [half, half, light], [half, 0, dark], [0, half, dark]] as const) {
      pen.fillStyle = ink;
      pen.fillRect(x, y, half, half);
    }
    pen.lineWidth = 1.5;
    for (let i = 0; i < BLADES; i++) {
      const [x, y, lean, tall] = [random(0, SIZE), random(0, SIZE), random(-3, 3), random(4, 11)];
      pen.strokeStyle = `rgb(${random(0, 1) > 0.5 ? '240 255 190' : '20 70 40'} / ${random(0.05, 0.16)})`;
      for (const [dx, dy] of [[0, 0], [SIZE, 0], [-SIZE, 0], [0, SIZE], [0, -SIZE]] as const) {
        pen.beginPath();
        pen.moveTo(x + dx, y + dy);
        pen.lineTo(x + dx + lean, y + dy - tall);
        pen.stroke();
      }
    }
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.setScalar(1 / (SQUARE * 2));
  kept.set(light + dark, map);
  return map.clone();
}

/** One petal lying down, with a notch in its end. Six triangles are enough at this size. */
function petal(): ShapeGeometry {
  const shape = new Shape();
  [[0, -0.5], [0.3, -0.1], [0.32, 0.3], [0.14, 0.5], [0, 0.36], [-0.14, 0.5], [-0.32, 0.3], [-0.3, -0.1]]
    .forEach(([x = 0, y = 0], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  return new ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

/** Lying where the wind has swept them: round the pitch, never on it, where they would hide the lines. */
function fallenPetals(arena: Arena, ink: string): InstancedMesh {
  const { pitch, goal } = arena;
  const random = repeatable(19);
  const mesh = new InstancedMesh(petal(), new MeshLambertMaterial(), PETALS);
  const inks = [new Color(ink), mix(ink, '#ffffff', 0.55), mix(ink, '#ff6fa8', 0.4)];
  const beside = pitch.length / 2 + goal.depth;
  const spot = (): [number, number] => {
    const x = random(-1, 1) * (beside + 0.4);
    const from = Math.abs(x) > pitch.length / 2 ? random(goal.width / 2 + 0.3, pitch.width / 2) : halfWidthAt(arena, x) + 0.12;
    // More of them the further they are from the line.
    return [x, (from + 0.8 * Math.sqrt(random(0, 1))) * (random(0, 1) > 0.45 ? -1 : 1)];
  };
  // Blown together along the near side, in the corners, and out in the grass that only a wide screen shows.
  const drifts = Array.from({ length: DRIFTS }, (_, i): [number, number] => {
    const side = i % 2 ? 1 : -1;
    if (i % 3 === 0) return [side * random(1, beside), pitch.width / 2 + random(0.55, 0.95)];
    if (i % 3 === 1) return [side * (beside + random(0.05, 0.2)), random(0.5, 1) * (pitch.width / 2) * (random(0, 1) > 0.5 ? 1 : -1)];
    return [side * (beside + GAP + random(1, 5)), random(-0.5, 0.6) * pitch.width];
  });
  const at = new Matrix4();
  for (let i = 0; i < PETALS; i++) {
    let [x, z] = spot();
    const drift = drifts[i % DRIFTS];
    if (random(0, 1) < DRIFTED && drift) {
      x = drift[0] + random(-1, 1) * random(0, 0.75);
      z = drift[1] + random(-1, 1) * random(0, 0.3);
    }
    const size = random(0.1, 0.17);
    mesh.setMatrixAt(i, at.makeRotationY(random(0, 6.28)).scale(new Vector3(size, 1, size)).setPosition(x, 0.02, z));
    mesh.setColorAt(i, inks[i % inks.length] ?? new Color(ink));
  }
  return mesh;
}

const colors = [
  { label: 'Light squares', default: '#86c25a' },
  { label: 'Dark squares', default: '#6cac49' },
  { label: 'Around the pitch', default: '#5a8a4a' },
  { label: 'Fallen petals', default: '#ffc4dc' },
] as const;

/** Like the grass of a big match, mown in squares, with blossom blown up against the edges. */
export default {
  label: 'Grass in squares',
  colors,
  build(arena, quality) {
    const [light, dark, around, petals] = floorInks(arena, colors);
    const plain = new Color('#ffffff');
    const edge = plain.clone().multiplyScalar(0.6);
    const inks = { pitch: plain, edge, around: plain };
    const zones: Zone[] = [];
    const mown = groundGeometry(arena, [], (zone) => {
      zones.push(zone);
      return inks[zone];
    });
    // Six corners for each patch. The squares stop at the fence, so what is further out is drawn on its own.
    const corners = (outside: boolean) => zones.flatMap((zone, i) =>
      (zone === 'around') === outside ? Array.from({ length: 6 }, (_, n) => i * 6 + n) : []);
    const wild = mown.clone().setIndex(corners(true));
    mown.setIndex(corners(false));
    const object = new Group().add(pitchMarkings(arena));
    for (const [geometry, map] of [[mown, squares(css(light), css(dark))], [wild, squares(css(around), css(around))]] as const) {
      const ground = new Mesh(geometry, groundMaterial(map));
      ground.receiveShadow = true;
      ground.renderOrder = ORDER.ground;
      object.add(ground);
    }
    if (quality === 'high') object.add(fallenPetals(arena, css(petals)));
    return object;
  },
} satisfies FloorStyle;
