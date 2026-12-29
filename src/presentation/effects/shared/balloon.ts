import { type BufferGeometry, ConeGeometry, CylinderGeometry, SphereGeometry } from 'three';
import { joined, painted } from '../../scenery/shared/build.ts';

/** Bright, and none of them grey next to a purple sky. */
export const BALLOONS = ['#ff4fa3', '#ffc531', '#35c8ff', '#7ee05a', '#ff7a3d', '#a06bff'] as const;

/** One balloon, 1 across, with its knot at 0,0,0 and `string` metres of string under it. It takes the colour it is given. */
export function balloon(string: number, color = '#ffffff'): BufferGeometry {
  const body = new SphereGeometry(0.5, 14, 11).scale(1, 1.18, 1).translate(0, 0.64, 0);
  // Narrower towards the knot.
  const at = body.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const low = Math.max(0, 0.45 - at.getY(i));
    at.setX(i, at.getX(i) * (1 - low * 0.55));
    at.setZ(i, at.getZ(i) * (1 - low * 0.55));
  }
  body.computeVertexNormals();
  const parts = [painted(body, color), painted(new ConeGeometry(0.075, 0.1, 6).translate(0, 0.03, 0), color)];
  if (string > 0) parts.push(painted(new CylinderGeometry(0.012, 0.012, string, 4).translate(0, -string / 2, 0), '#ffffff'));
  return joined(parts);
}
