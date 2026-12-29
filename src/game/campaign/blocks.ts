import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { painted } from '../../presentation/scenery/shared/build.ts';

/** Toy bricks for what stands on the globe. Join them with `joined()`. */

interface Where { x?: number; y?: number; z?: number; lean?: number; tip?: number; turn?: number; wide?: number; high?: number; deep?: number }

function put(geometry: BufferGeometry, color: string, { x = 0, y = 0, z = 0, lean = 0, tip = 0, turn = 0, wide = 1, high = 1, deep = 1 }: Where): BufferGeometry {
  return painted(geometry.scale(wide, high, deep).rotateX(tip).rotateZ(lean).rotateY(turn).translate(x, y, z), color);
}

/** Its middle at `x`, `z` and its foot at `y`. */
export const box = (wide: number, high: number, deep: number, color: string, where: Where = {}) => put(new BoxGeometry(wide, high, deep).translate(0, high / 2, 0), color, where);
export const post = (radius: number, high: number, color: string, { top = radius, sides = 14, ...where }: Where & { top?: number; sides?: number } = {}) =>
  put(new CylinderGeometry(top, radius, high, sides).translate(0, high / 2, 0), color, where);
export const cone = (radius: number, high: number, color: string, { sides = 18, ...where }: Where & { sides?: number } = {}) =>
  put(new ConeGeometry(radius, high, sides).translate(0, high / 2, 0), color, where);
/** Its middle at `x`, `y`, `z`. */
export const ball = (radius: number, color: string, where: Where = {}) => put(new SphereGeometry(radius, 16, 12), color, where);
export const ring = (radius: number, thick: number, color: string, { arc = Math.PI * 2, ...where }: Where & { arc?: number } = {}) =>
  put(new TorusGeometry(radius, thick, 8, 24, arc), color, where);

export function palm({ x = 0, y = 0, z = 0, size = 1 }: { x?: number; y?: number; z?: number; size?: number } = {}): BufferGeometry[] {
  const top = { x: x + 0.12 * size, y: y + 0.86 * size, z };
  return [
    post(0.055 * size, 0.9 * size, '#a8703a', { top: 0.035 * size, sides: 8, x, y, z, lean: -0.14 }),
    ...Array.from({ length: 6 }, (_, i) => {
      const turn = (i / 6) * Math.PI * 2;
      return ball(0.24 * size, i % 2 ? '#3fcf5a' : '#27b04c', {
        wide: 1.25, high: 0.24, deep: 0.5, lean: -0.42, turn, x: top.x + Math.cos(turn) * 0.24 * size, y: top.y - 0.03 * size, z: top.z - Math.sin(turn) * 0.24 * size,
      });
    }),
    ball(0.06 * size, '#7a4a24', { x: top.x, y: top.y - 0.07 * size, z: top.z + 0.06 * size }),
  ];
}
