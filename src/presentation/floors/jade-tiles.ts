import { BufferGeometry, type Color, Float32BufferAttribute, Group, Mesh, RepeatWrapping, type Texture } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { floorInks, groundGeometry } from '../arena/ground.ts';
import { pitchMarkings } from '../arena/markings.ts';
import { halfWidthAt, pitchOutline } from '../arena/outline.ts';
import type { FloorStyle } from '../arena/piece.ts';
import { drawn, ORDER, repeatable } from '../scenery/shared/build.ts';
import { groundMaterial } from './shared/ground_material.ts';

/** Metres for one drawing: two tiles each way. */
const TILE_METRES = 2.25;
const SIZE = 1024;

// Drawn once: copies share them, so dragging a slider in the arena tool does not draw them again.
let drawnTiles: Texture | undefined;
let drawnGold: Texture | undefined;

type Pen = CanvasRenderingContext2D;

/** A pointed petal from the middle outwards. */
function petal(pen: Pen, angle: number, from: number, to: number, wide: number) {
  pen.save();
  pen.rotate(angle);
  pen.beginPath();
  pen.moveTo(0, from);
  pen.bezierCurveTo(wide, from + (to - from) * 0.25, wide * 0.9, from + (to - from) * 0.7, 0, to);
  pen.bezierCurveTo(-wide * 0.9, from + (to - from) * 0.7, -wide, from + (to - from) * 0.25, 0, from);
  pen.restore();
}

/** Glazed tiles, lighter and darker. Joins up with itself. */
function tiles(): Texture {
  const map = drawn(SIZE, SIZE, (pen) => {
    const random = repeatable(17);
    const wide = SIZE / 2;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        const grey = (i + j) % 2 ? 214 : 196;
        const glaze = pen.createLinearGradient(i * wide, j * wide, (i + 1) * wide, (j + 1) * wide);
        glaze.addColorStop(0, `rgb(${grey + 12} ${grey + 12} ${grey + 10})`);
        glaze.addColorStop(1, `rgb(${grey - 8} ${grey - 6} ${grey - 4})`);
        pen.fillStyle = glaze;
        pen.fillRect(i * wide, j * wide, wide, wide);
        for (let n = 0; n < 26; n++) {
          pen.fillStyle = `rgb(${random(0, 1) > 0.5 ? '255 255 255' : '110 130 130'} / ${random(0.03, 0.08)})`;
          pen.beginPath();
          pen.ellipse(random(i * wide + 60, (i + 1) * wide - 60), random(j * wide + 60, (j + 1) * wide - 60), random(10, 55), random(6, 26), random(0, 3), 0, 7);
          pen.fill();
        }
        pen.strokeStyle = 'rgb(70 90 90 / 0.5)';
        pen.lineWidth = 6;
        pen.strokeRect(i * wide, j * wide, wide, wide);
        pen.strokeStyle = 'rgb(255 255 255 / 0.4)';
        pen.lineWidth = 3;
        pen.strokeRect(i * wide + 9, j * wide + 9, wide - 18, wide - 18);
      }
    }
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.setScalar(1 / TILE_METRES);
  return map;
}

/** What is laid into the tiles, side by side in one picture: the lotus, the small flower and the border. */
const LOTUS = { u: 0, v: 0, wide: 1024, tall: 1024 } as const;
/** Cut close, because there are many and every dot of them is worked out. */
const FLOWER = { u: 1104, v: 80, wide: 352, tall: 352 } as const;
const BORDER = { u: 1024, v: 512, wide: 512, tall: 512 } as const;
const SHEET = { wide: 1536, tall: 1024 } as const;

const gold = (): Texture => drawn(SHEET.wide, SHEET.tall, (pen) => {
  // A lotus seen from above, for the middle of the pitch.
  pen.translate(512, 512);
  pen.strokeStyle = 'rgb(255 255 255 / 0.5)';
  for (const [count, from, to, wide, strength, turn] of [
    [16, 250, 490, 72, 0.1, 0], [16, 210, 410, 62, 0.13, 0.5], [12, 130, 300, 58, 0.16, 0], [8, 60, 180, 44, 0.2, 0.5],
  ] as const) {
    pen.lineWidth = 6;
    for (let i = 0; i < count; i++) {
      petal(pen, ((i + turn) / count) * Math.PI * 2, from, to, wide);
      pen.fillStyle = `rgb(255 255 255 / ${strength})`;
      pen.fill();
      pen.stroke();
    }
  }

  // Four broad petals with thin ones in between, for where four tiles meet.
  pen.setTransform(1, 0, 0, 1, FLOWER.u + FLOWER.wide / 2, FLOWER.v + FLOWER.tall / 2);
  for (const [turn, from, to, wide, strength] of [[0, 50, 150, 22, 0.4], [0.5, 34, 215, 74, 0.68]] as const) {
    for (let i = 0; i < 4; i++) {
      petal(pen, ((i + turn) / 4) * Math.PI * 2, from, to, wide);
      pen.fillStyle = `rgb(255 255 255 / ${strength})`;
      pen.fill();
    }
  }
  pen.beginPath();
  pen.arc(0, 0, 26, 0, 7);
  pen.fill();

  // A row of lotus petals pointing outwards, between two lines. Joins up from left to right.
  pen.setTransform(1, 0, 0, -1, BORDER.u, BORDER.v + 512);
  pen.beginPath();
  pen.rect(0, 0, 512, 512);
  pen.clip();
  pen.fillStyle = pen.strokeStyle = 'rgb(255 255 255 / 0.95)';
  pen.fillRect(0, 34, 512, 26);
  pen.fillRect(0, 452, 512, 26);
  pen.translate(256, 0);
  for (const angle of [-0.62, 0, 0.62]) {
    pen.save();
    pen.translate(0, 70);
    petal(pen, angle, 0, angle ? 270 : 350, angle ? 62 : 88);
    pen.fill();
    pen.restore();
  }
});

/** Metres. */
const FLOWER_SIZE = 0.35;
const BORDER_FROM = 0.47;
const BORDER_TO = 0.83;
const BORDER_EVERY = 0.42;
/** Above the tiles and under the white lines. */
const LIFT = 0.006;

type Corner = readonly [x: number, z: number];

/** The lotus, a flower at every crossing and a border on the edge, all one draw. */
function inlay(arena: Arena, lotusInk: Color, goldInk: Color): BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  /** Corners from the top left of the picture, clockwise as seen from above. */
  function lay(corners: readonly [Corner, Corner, Corner, Corner], cell: typeof LOTUS | typeof FLOWER | typeof BORDER, ink: Color) {
    const [u0, u1] = [cell.u / SHEET.wide, (cell.u + cell.wide) / SHEET.wide];
    const [v0, v1] = [1 - cell.v / SHEET.tall, 1 - (cell.v + cell.tall) / SHEET.tall];
    const places = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as const;
    for (const i of [0, 2, 1, 0, 3, 2] as const) {
      position.push(corners[i][0], LIFT, corners[i][1]);
      uv.push(...places[i]);
      color.push(ink.r, ink.g, ink.b);
    }
  }
  const square = (x: number, z: number, size: number) => [
    [x - size / 2, z - size / 2], [x + size / 2, z - size / 2], [x + size / 2, z + size / 2], [x - size / 2, z + size / 2],
  ] as const;

  const { pitch, goal } = arena;
  const lotus = pitch.width * cfg('arenas.markings.circle') * 1.9;
  lay(square(0, 0, lotus), LOTUS, lotusInk);
  const tile = TILE_METRES / 2;
  const columns = Math.floor(pitch.length / 2 / tile);
  const rows = Math.floor(pitch.width / 2 / tile);
  for (let i = -columns; i <= columns; i++) {
    for (let j = -rows; j <= rows; j++) {
      const [x, z] = [i * tile, j * tile];
      if (Math.hypot(x, z) < lotus * 0.52 || Math.abs(z) > halfWidthAt(arena, x) - FLOWER_SIZE * 1.1 || Math.abs(x) > pitch.length / 2 - FLOWER_SIZE * 1.1) continue;
      lay(square(x, z, FLOWER_SIZE), FLOWER, goldInk);
    }
  }

  // Round the edge in equal steps, however long each part of the outline is.
  const outline = pitchOutline(arena).map(({ x, z, outX, outZ }) => ({ x: x + outX * BORDER_FROM, z: z + outZ * BORDER_FROM, outX, outZ }));
  const lengths = outline.map((at, i) => Math.hypot(at.x - (outline[i - 1] ?? at).x, at.z - (outline[i - 1] ?? at).z));
  const round = lengths.reduce((sum, each) => sum + each, 0);
  const steps = Math.round(round / BORDER_EVERY);
  let part = 1;
  let before = 0;
  const ribs = Array.from({ length: steps + 1 }, (_, i) => {
    const wanted = Math.min(round, (i / steps) * round);
    while (part < outline.length - 1 && before + (lengths[part] ?? 0) < wanted) before += lengths[part++] ?? 0;
    const [a, b] = [outline[part - 1], outline[part]];
    if (!a || !b) return { inner: [0, 0], outer: [0, 0] } as const;
    const t = Math.min(1, (wanted - before) / Math.max(1e-6, lengths[part] ?? 1));
    const at = (from: number, to: number) => from + (to - from) * t;
    const [x, z, outX, outZ] = [at(a.x, b.x), at(a.z, b.z), at(a.outX, b.outX), at(a.outZ, b.outZ)];
    const wide = BORDER_TO - BORDER_FROM;
    return { inner: [x, z], outer: [x + outX * wide, z + outZ * wide] } as const;
  });
  for (let i = 0; i < steps; i++) {
    const [a, b] = [ribs[i], ribs[i + 1]];
    if (!a || !b) continue;
    // Not under the goals.
    if (Math.abs(a.inner[0]) > pitch.length / 2 && Math.abs(a.inner[1]) < goal.width / 2 + 0.3) continue;
    lay([a.outer, b.outer, b.inner, a.inner], BORDER, goldInk);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  return geometry;
}

const colors = [
  { label: 'Tiles', default: '#26ab98' },
  { label: 'Edge', default: '#a05840' },
  { label: 'Around the pitch', default: '#2a1a30' },
  { label: 'Lotus', default: '#8ff0c8' },
  { label: 'Gold flowers', default: '#ffdf94' },
] as const;

export default {
  label: 'Jade tiles',
  colors,
  build(arena) {
    const [jade, edge, around, lotusInk, goldInk] = floorInks(arena, colors);
    const inks = { pitch: jade, edge, around };
    const ground = new Mesh(groundGeometry(arena, [], (zone) => inks[zone]), groundMaterial((drawnTiles ??= tiles()).clone()));
    ground.receiveShadow = true;
    ground.renderOrder = ORDER.ground;
    const laid = new Mesh(inlay(arena, lotusInk, goldInk), groundMaterial((drawnGold ??= gold()).clone()));
    laid.material.transparent = true;
    laid.material.depthWrite = false;
    laid.receiveShadow = true;
    laid.renderOrder = -12;
    return new Group().add(ground, laid, pitchMarkings(arena));
  },
} satisfies FloorStyle;
