import {
  BufferGeometry, Color, CustomBlending, DoubleSide, Float32BufferAttribute, MeshBasicMaterial, OneFactor,
  OneMinusSrcAlphaFactor, Vector3,
} from 'three';

/** One step along a line: where it is, which way is across it, and its colour there. */
export interface Step { at: Vector3; across: Vector3; color: Color; strength?: number }

/** One edge of a strip: metres across from the line, how much light it gives, and how much it hides. */
export type Edge = readonly [offset: number, light: number, cover: number];

/** Triangles being collected into one mesh. Colours carry light in rgb and cover in alpha. */
export class Strips {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly ends: number[] = [];
  private readonly indices: number[] = [];

  /** `end` marks which end of the pitch what follows belongs to, for materials that react to a score. */
  add(steps: readonly Step[], edges: readonly Edge[], end = 0): void {
    const first = this.positions.length / 3;
    const point = new Vector3();
    for (const { at, across, color, strength = 1 } of steps) {
      for (const [offset, light, cover] of edges) {
        point.copy(at).addScaledVector(across, offset);
        this.positions.push(point.x, point.y, point.z);
        const lit = light * (cover ? 1 : strength);
        this.colors.push(color.r * lit, color.g * lit, color.b * lit, cover);
        this.ends.push(end);
      }
    }
    for (let i = 0; i < steps.length - 1; i++) {
      for (let j = 0; j < edges.length - 1; j++) {
        const a = first + i * edges.length + j;
        const b = a + edges.length;
        this.indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }

  /** A flat many-sided shape, given its corners in order round a middle that can see all of them. */
  fill(middle: Vector3, corners: readonly Vector3[], color: Color, end = 0): void {
    const first = this.positions.length / 3;
    for (const { x, y, z } of [middle, ...corners]) {
      this.positions.push(x, y, z);
      this.colors.push(color.r, color.g, color.b, 1);
      this.ends.push(end);
    }
    corners.forEach((_, i) => this.indices.push(first, first + 1 + i, first + 1 + ((i + 1) % corners.length)));
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 4));
    geometry.setAttribute('end', new Float32BufferAttribute(this.ends, 1));
    geometry.setIndex(this.indices);
    return geometry;
  }
}

/** A plain painted line. */
export const solid = (width: number): Edge[] => [[-width / 2, 1, 1], [width / 2, 1, 1]];

/**
 * A neon line: a solid middle with light fading out on both sides. Round a tight bend, keep `inside` below
 * the radius of the bend, or the light overlaps itself.
 */
export function neon(width: number, outside: number, strength: number, inside = outside): Edge[] {
  const half = width / 2;
  const side = (reach: number): Edge[] => [
    [half, 1, 1], [half, strength * 0.55, 0], [half + reach * 0.18, strength * 0.28, 0],
    [half + reach * 0.45, strength * 0.09, 0], [half + reach, 0, 0],
  ];
  return [...side(inside).map(([offset, light, cover]): Edge => [-offset, light, cover]).reverse(), ...side(outside)];
}

/**
 * Draws strips. Anything with cover 1 hides what is behind it and anything with cover 0 only adds its
 * light, so a neon line and its glow are one draw.
 */
export const neonMaterial = () => new MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
});
