import type { Arena } from '../../content/arena.ts';

export interface OutlinePoint {
  x: number;
  z: number;
  /** Straight out from the pitch. */
  outX: number;
  outZ: number;
}

const CORNER_PIECES = 14;

/** Once round the edge of the pitch, back to where it started. */
export function pitchOutline({ pitch: { length, width, corner } }: Arena): OutlinePoint[] {
  const x = length / 2 - corner;
  const z = width / 2 - corner;
  const points = [[x, z], [-x, z], [-x, -z], [x, -z]].flatMap(([cx = 0, cz = 0], quarter) =>
    Array.from({ length: CORNER_PIECES + 1 }, (_, i) => {
      const angle = (quarter + i / CORNER_PIECES) * (Math.PI / 2);
      const outX = Math.cos(angle);
      const outZ = Math.sin(angle);
      return { x: cx + outX * corner, z: cz + outZ * corner, outX, outZ };
    }));
  return [...points, ...points.slice(0, 1)];
}

/** Half the width of the pitch at x, allowing for its corners and `beyond` metres more all round. 0 past the ends. */
export function halfWidthAt({ pitch: { length, width, corner } }: Arena, x: number, beyond = 0): number {
  const radius = corner + beyond;
  const into = Math.abs(x) - (length / 2 - corner);
  if (into > radius) return 0;
  return width / 2 - corner + (into > 0 ? Math.sqrt(radius * radius - into * into) : radius);
}
