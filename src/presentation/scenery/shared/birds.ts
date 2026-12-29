import { type BufferGeometry, ConeGeometry, CylinderGeometry, Float32BufferAttribute, SphereGeometry } from 'three';
import { wood } from './boats.ts';

const ball = (rx: number, ry: number, rz: number, ink: string, round = 8) => wood(new SphereGeometry(1, round, Math.max(5, round - 3)).scale(rx, ry, rz), ink);

/** Marks what a bird can move by itself: 0 is its body, 1 its head. */
function part(geometry: BufferGeometry, head: 0 | 1): BufferGeometry {
  return geometry.setAttribute('head', new Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count).fill(head), 1));
}

/** Where its neck is, for turning the head. */
export const NECK = 0.62;

/** A toucan sitting up, one metre high, looking to +X. Its parts still have to be joined. */
export function toucan(): BufferGeometry[] {
  const beak = (long: number, thick: number, ink: string, up: number, out: number) =>
    ball(long, thick, 0.085, ink, 10).rotateZ(-0.16).translate(out, up, 0);
  const body = [
    ball(0.2, 0.34, 0.19, '#241c3c', 10).rotateZ(0.24).translate(-0.02, 0.36, 0),
    // Its tail hangs down behind.
    wood(new ConeGeometry(0.1, 0.36, 6).scale(1, 1, 0.5).rotateZ(-0.95).translate(-0.27, 0.13, 0), '#241c3c'),
    ball(0.1, 0.05, 0.08, '#ff3a3a').translate(-0.14, 0.12, 0),
    ...[-1, 1].map((side) => ball(0.13, 0.25, 0.05, '#3a3264').rotateZ(0.32).translate(-0.08, 0.36, side * 0.165)),
    ...[-0.05, 0.07].map((x) => wood(new CylinderGeometry(0.022, 0.03, 0.09, 5).translate(x + 0.02, 0.045, 0.06), '#3f8fe0')),
  ];
  const head = [
    ball(0.17, 0.17, 0.155, '#241c3c').translate(0.06, 0.75, 0),
    ball(0.13, 0.18, 0.165, '#fff8e0').rotateZ(0.2).translate(0.11, 0.62, 0),
    ball(0.06, 0.05, 0.12, '#ff5a3a', 6).translate(0.15, 0.47, 0),
    beak(0.3, 0.095, '#ff8a14', 0.735, 0.42),
    beak(0.24, 0.045, '#ffd42e', 0.785, 0.38),
    ball(0.075, 0.07, 0.092, '#241c3c').translate(0.68, 0.672, 0),
    ...[-1, 1].flatMap((side) => [
      ball(0.066, 0.066, 0.03, '#2f9af0').translate(0.1, 0.78, side * 0.142),
      ball(0.036, 0.036, 0.02, '#14102a', 6).translate(0.105, 0.78, side * 0.17),
      ball(0.012, 0.012, 0.01, '#ffffff', 5).translate(0.118, 0.795, side * 0.188),
    ]),
  ];
  return [...body.map((each) => part(each, 0)), ...head.map((each) => part(each, 1))];
}
