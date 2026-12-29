import { type BufferGeometry, BufferGeometry as Geometry, type Color, Float32BufferAttribute, Group, Mesh, RepeatWrapping, type Texture } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { floorInks, groundGeometry } from '../arena/ground.ts';
import { pitchMarkings } from '../arena/markings.ts';
import type { FloorStyle } from '../arena/piece.ts';
import { farSide } from '../scenery/shared/backdrop.ts';
import { drawn, ORDER, repeatable } from '../scenery/shared/build.ts';
import { pictures } from '../scenery/shared/pictures.ts';
import { groundMaterial } from './shared/ground_material.ts';

type Pen = CanvasRenderingContext2D;

/** Metres for one drawing: two squares each way, with the planks of neighbours crossing. */
const TILE_METRES = 2.5;
const SIZE = 1024;
const PLANKS = 7;
/** How far behind the fence the roof ends. Beyond it you look down on the city. */
const ROOF_EDGE = 0.5;
/** Above the wood and under the white lines. */
const LIFT = 0.006;

// Drawn once: copies share them, so dragging a slider in the arena tool does not draw them again.
let drawnWood: Texture | undefined;
let drawnPaint: Texture | undefined;

/** Polished planks. Joins up with itself. */
function wood(): Texture {
  const map = drawn(SIZE, SIZE, (pen) => {
    const random = repeatable(31);
    const wide = SIZE / 2;
    const plank = wide / PLANKS;
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const crossed = (i + j) % 2 === 1;
      pen.save();
      pen.translate((i + 0.5) * wide, (j + 0.5) * wide);
      if (crossed) pen.rotate(Math.PI / 2);
      pen.translate(-wide / 2, -wide / 2);
      pen.beginPath();
      pen.rect(0, 0, wide, wide);
      pen.clip();
      for (let n = 0; n < PLANKS; n++) {
        const light = (crossed ? 217 : 228) + random(-15, 13);
        pen.fillStyle = `rgb(${light} ${light * random(0.975, 1)} ${light * random(0.93, 0.99)})`;
        pen.fillRect(0, n * plank, wide, plank + 1);
        // The grain: long thin streaks.
        for (let k = 0; k < 9; k++) {
          pen.strokeStyle = `rgb(${random(0, 1) > 0.4 ? '120 66 30' : '255 246 226'} / ${random(0.05, 0.17)})`;
          pen.lineWidth = random(1, 3.5);
          const y = (n + random(0.1, 0.9)) * plank;
          const x = random(-0.2, 0.7) * wide;
          pen.beginPath();
          pen.moveTo(x, y);
          pen.quadraticCurveTo(x + wide * 0.2, y + random(-6, 6), x + wide * random(0.3, 0.6), y);
          pen.stroke();
        }
        pen.fillStyle = 'rgb(84 44 24 / 0.42)';
        pen.fillRect(0, n * plank, wide, 2.5);
        pen.fillStyle = 'rgb(255 250 236 / 0.3)';
        pen.fillRect(0, n * plank + 2.5, wide, 2);
      }
      pen.strokeStyle = 'rgb(84 44 24 / 0.5)';
      pen.lineWidth = 4;
      pen.strokeRect(0, 0, wide, wide);
      pen.restore();
    }
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.setScalar(1 / TILE_METRES);
  return map;
}

/** What is painted on the wood, in one picture: a big ball, the name of the game, a star, and plain paint. */
const SHEET = { wide: 1536, tall: 1024 } as const;
const BALL = { u: 0, v: 0, wide: 1024, tall: 1024 } as const;
const NAME = { u: 1024, v: 0, wide: 512, tall: 200 } as const;
const STAR = { u: 1024, v: 256, wide: 256, tall: 256 } as const;
const PLAIN = { u: 1300, v: 300, wide: 8, tall: 8 } as const;
type Cell = typeof BALL | typeof NAME | typeof STAR | typeof PLAIN;

function star(pen: Pen, x: number, y: number, radius: number) {
  pen.beginPath();
  for (let i = 0; i < 10; i++) {
    const out = i % 2 ? radius * 0.44 : radius;
    pen.lineTo(x + Math.sin((i / 5) * Math.PI) * out, y - Math.cos((i / 5) * Math.PI) * out);
  }
  pen.closePath();
}

const paint = (): Texture => drawn(SHEET.wide, SHEET.tall, (pen) => {
  pen.save();
  pen.beginPath();
  pen.arc(512, 512, 500, 0, 7);
  pen.fillStyle = 'rgb(255 255 255 / 0.5)';
  pen.fill();
  pen.clip();
  // Its seams are left as bare wood.
  pen.globalCompositeOperation = 'destination-out';
  pen.lineWidth = 26;
  pen.beginPath();
  pen.moveTo(0, 512);
  pen.lineTo(1024, 512);
  pen.moveTo(512, 0);
  pen.lineTo(512, 1024);
  pen.stroke();
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.arc(512 + side * 640, 512, 440, 0, 7);
    pen.stroke();
  }
  pen.restore();
  pen.save();
  pen.translate(NAME.u + NAME.wide / 2, NAME.v + NAME.tall / 2 - 2);
  pen.scale(1.84, 1.84);
  pictures.logo.paint(pen, { main: '#ffffff', second: '#ffb84a', line: '#0e1f58' });
  pen.restore();
  pen.fillStyle = '#ffffff';
  star(pen, STAR.u + 128, STAR.v + 134, 118);
  pen.fill();
  pen.fillRect(1290, 290, 40, 40);
});

/** The painted ball in the middle, the coloured boxes, and the words along the near side, all in one draw. */
function painting(arena: Arena, inks: { ball: Color; left: Color; right: Color; words: Color }): BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  function lay(x: number, z: number, wide: number, tall: number, cell: Cell, ink: Color, strength = 1) {
    const [u0, u1] = [cell.u / SHEET.wide, (cell.u + cell.wide) / SHEET.wide];
    const [v0, v1] = [1 - cell.v / SHEET.tall, 1 - (cell.v + cell.tall) / SHEET.tall];
    const corners = [[-1, -1, u0, v0], [-1, 1, u0, v1], [1, 1, u1, v1], [-1, -1, u0, v0], [1, 1, u1, v1], [1, -1, u1, v0]] as const;
    for (const [cx, cz, u, v] of corners) {
      position.push(x + (cx * wide) / 2, LIFT, z + (cz * tall) / 2);
      uv.push(u, v);
      color.push(ink.r, ink.g, ink.b, strength);
    }
  }
  const { pitch, goal } = arena;
  const { circle, bigBox, smallBox, lineWidth } = cfg('arenas.markings');
  const round = pitch.width * circle * 2;
  lay(0, 0, round, round, BALL, inks.ball);
  // As markings.ts works them out.
  const widest = pitch.width / 2 - pitch.corner;
  const small = Math.min(widest, goal.width / 2 + pitch.width * smallBox.besideGoal);
  const big = Math.min(widest, Math.max(small + lineWidth * 3, (pitch.width * bigBox.width) / 2));
  const long = pitch.length * bigBox.length;
  for (const [end, ink] of [[-1, inks.left], [1, inks.right]] as const) {
    lay(end * (pitch.length / 2 - long / 2), 0, long, big * 2, PLAIN, ink, 0.66);
  }
  const beside = pitch.width / 2 + 0.62;
  const every = Math.max(4, pitch.length / 3.6);
  for (const at of [-1, 0, 1]) {
    lay(at * every, beside, 1.5, 0.586, NAME, inks.words);
    for (const way of [-1, 1]) {
      for (const [out, size] of [[1.15, 0.36], [1.75, 0.26], [2.2, 0.18]] as const) lay(at * every + way * out, beside, size, size, STAR, inks.words, 0.9);
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 4));
  return geometry;
}

/** The ground stops at the edge of the roof, so that there is room to look down. */
function upToTheEdge(ground: BufferGeometry, arena: Arena): BufferGeometry {
  const edge = farSide(arena) - ROOF_EDGE;
  const [position, uv] = [ground.getAttribute('position'), ground.getAttribute('uv')];
  for (let i = 0; i < position.count; i++) {
    if (position.getZ(i) >= edge) continue;
    position.setZ(i, edge);
    uv.setY(i, edge);
  }
  return ground;
}

const colors = [
  { label: 'Wood', default: '#d6995c' },
  { label: 'Edge', default: '#23479e' },
  { label: 'Roof around it', default: '#46507c' },
  { label: 'Painted ball', default: '#b4501e' },
  { label: 'Left box', default: '#2f8af0' },
  { label: 'Right box', default: '#d8604e' },
  { label: 'Words', default: '#ffffff' },
] as const;

export default {
  label: 'Wooden court on a roof',
  colors,
  build(arena) {
    const [pitch, edge, around, ball, left, right, words] = floorInks(arena, colors);
    const inks = { pitch, edge, around };
    const ground = new Mesh(upToTheEdge(groundGeometry(arena, [], (zone) => inks[zone]), arena), groundMaterial((drawnWood ??= wood()).clone()));
    ground.receiveShadow = true;
    ground.renderOrder = ORDER.ground;
    const painted = new Mesh(painting(arena, { ball, left, right, words }), groundMaterial((drawnPaint ??= paint()).clone()));
    painted.material.transparent = true;
    painted.material.depthWrite = false;
    painted.receiveShadow = true;
    painted.renderOrder = -12;
    return new Group().add(ground, painted, pitchMarkings(arena));
  },
} satisfies FloorStyle;
