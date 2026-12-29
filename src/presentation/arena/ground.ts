import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { halfWidthAt } from './outline.ts';
import type { FloorColor } from './piece.ts';

/** The arena's colours for its floor, with the floor's own for any it does not give. */
export const floorInks = <const C extends readonly FloorColor[]>({ floor }: Arena, colors: C) =>
  colors.map((color, i) => new Color(floor.colors[i] ?? color.default)) as { -readonly [K in keyof C]: Color };

/** On the pitch, just past its lines, or further out. */
export type Zone = 'pitch' | 'edge' | 'around';

const CORNER_PIECES = 10;
/** How far the ground runs on past the pitch. Further than any camera here can see. */
const FURTHER = 30;

/**
 * Flat ground under everything, one plain colour per patch, cut along the outline of the pitch.
 * `cuts` are places along X where the colour changes. Texture coordinates are metres.
 */
export function groundGeometry(arena: Arena, cuts: readonly number[], paint: (zone: Zone, x: number) => Color): BufferGeometry {
  const { length, width, corner } = arena.pitch;
  const { beyond } = cfg('arenas.ground');
  const furthestX = length / 2 + FURTHER;
  const furthestZ = width / 2 + FURTHER;

  const xs = new Set([-furthestX, furthestX, ...cuts]);
  for (const more of [0, beyond]) {
    for (let i = 0; i <= CORNER_PIECES; i++) {
      const x = length / 2 - corner + Math.sin((i / CORNER_PIECES) * (Math.PI / 2)) * (corner + more);
      xs.add(x).add(-x);
    }
  }
  const columns = [...xs].sort((a, b) => a - b);

  const position: number[] = [];
  const color: number[] = [];
  const uv: number[] = [];
  const normal: number[] = [];
  columns.forEach((from, i) => {
    const to = columns[i + 1];
    if (to === undefined || to - from < 1e-6) return;
    const middle = (from + to) / 2;
    // Taken just inside the column, so a side of the pitch's square edge belongs to the right one.
    const inside = (to - from) * 1e-4;
    const edges = [from + inside, to - inside].map((x) => {
      const pitch = halfWidthAt(arena, x);
      const past = halfWidthAt(arena, x, beyond);
      return [-furthestZ, -past, -pitch, pitch, past, furthestZ];
    });
    (['around', 'edge', 'pitch', 'edge', 'around'] as const).forEach((zone, band) => {
      const [a = [], b = []] = edges;
      const [a0 = 0, a1 = 0, b0 = 0, b1 = 0] = [a[band], a[band + 1], b[band], b[band + 1]];
      if (a1 - a0 < 1e-6 && b1 - b0 < 1e-6) return;
      const ink = paint(zone, middle);
      for (const [x, z] of [[from, a0], [from, a1], [to, b0], [to, b0], [from, a1], [to, b1]] as const) {
        position.push(x, 0, z);
        color.push(ink.r, ink.g, ink.b);
        uv.push(x, z);
        normal.push(0, 1, 0);
      }
    });
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return geometry;
}
