import {
  AdditiveBlending, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping,
  type Texture,
} from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { floorInks, groundGeometry } from '../arena/ground.ts';
import { pitchMarkings } from '../arena/markings.ts';
import type { FloorStyle } from '../arena/piece.ts';
import { drawn, ORDER, repeatable } from '../scenery/shared/build.ts';
import { groundMaterial } from './shared/ground_material.ts';

// Drawn once: copies share it, so dragging a slider in the arena tool does not draw it again.
let drawnPanels: Texture | undefined;

/** Four panels to a tile, so that neighbours differ a little. */
const PANELS = 2;

function panels(): Texture {
  const size = 512;
  const map = drawn(size, size, (pen) => {
    const random = repeatable(3);
    const wide = size / PANELS;
    for (let i = 0; i < PANELS; i++) {
      for (let j = 0; j < PANELS; j++) {
        const grey = Math.round(random(205, 232));
        pen.fillStyle = `rgb(${grey} ${grey} ${grey})`;
        pen.fillRect(i * wide, j * wide, wide, wide);
        pen.strokeStyle = 'rgb(60 60 80 / 0.75)';
        pen.lineWidth = 5;
        pen.strokeRect(i * wide, j * wide, wide, wide);
        pen.strokeStyle = 'rgb(255 255 255 / 0.35)';
        pen.lineWidth = 2;
        pen.strokeRect(i * wide + 4, j * wide + 4, wide - 4, wide - 4);
      }
    }
    for (let i = 0; i < 260; i++) {
      const [x, y] = [random(0, size), random(0, size)];
      pen.strokeStyle = `rgb(${random(0, 1) > 0.4 ? '255 255 255' : '40 40 60'} / ${random(0.03, 0.14)})`;
      pen.lineWidth = random(1, 3);
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + random(-14, 14), y + random(10, 70));
      pen.stroke();
    }
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.setScalar(1 / (cfg('arenas.ground.panel') * PANELS));
  return map;
}

/** Long soft smears of the lights round the court, running towards the camera as they would on a wet floor. */
function reflections({ pitch, goal, colors }: Arena) {
  const halfLength = pitch.length / 2 + goal.depth;
  const halfWidth = pitch.width / 2;
  const [left, right, sides] = [colors.left, colors.right, colors.sides].map((ink) => new Color(ink));
  const cool = new Color('#7f8cff');
  const random = repeatable(11);
  const smears = [
    { x: -halfLength, wide: 2.2, ink: left, from: -0.2, strength: 1 },
    { x: halfLength, wide: 2.2, ink: right, from: -0.2, strength: 1 },
    ...Array.from({ length: 13 }, (_, i) => ({
      x: ((i + random(0.2, 0.8)) / 13 - 0.5) * pitch.length,
      wide: random(0.18, 0.6),
      ink: [right, cool, left, sides][Math.floor(random(0, 4))],
      from: -1,
      strength: random(0.25, 0.6),
    })),
  ];
  const mesh = new PlaneGeometry(halfLength * 2, halfWidth * 2, 180, 14).rotateX(-Math.PI / 2).translate(0, 0.006, 0);
  const position = mesh.getAttribute('position');
  const total = new Color();
  const colorsOut: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i) / halfWidth;
    total.set(0, 0, 0);
    for (const { x: middle, wide, ink, from, strength } of smears) {
      const near = Math.exp(-(((x - middle) / wide) ** 2));
      const fade = Math.max(0, 1 - Math.abs(z - from) / 1.7) ** 1.5;
      if (ink) total.add(ink.clone().multiplyScalar(near * fade * strength));
    }
    const edge = Math.max(0, 1 - Math.abs(z) ** 8);
    colorsOut.push(total.r * edge, total.g * edge, total.b * edge);
  }
  mesh.setAttribute('color', new Float32BufferAttribute(colorsOut, 3));
  return mesh;
}

const colors = [
  { label: 'Court', default: '#34416f' },
  { label: 'Around the court', default: '#231f45' },
] as const;

export default {
  label: 'Street court',
  colors,
  build(arena, quality) {
    const [court, around] = floorInks(arena, colors);
    const inks = { pitch: court, edge: court.clone().lerp(around, 0.55), around };
    const ground = new Mesh(
      groundGeometry(arena, [], (zone) => inks[zone]),
      groundMaterial((drawnPanels ??= panels()).clone()),
    );
    ground.receiveShadow = true;
    ground.renderOrder = ORDER.ground;
    const object = new Group().add(ground, pitchMarkings(arena));
    if (quality === 'high') {
      const shine = new Mesh(reflections(arena), new MeshBasicMaterial({
        vertexColors: true, transparent: true, opacity: cfg('arenas.ground.shine'), blending: AdditiveBlending, depthWrite: false,
      }));
      shine.renderOrder = -11;
      object.add(shine);
    }
    return object;
  },
} satisfies FloorStyle;
