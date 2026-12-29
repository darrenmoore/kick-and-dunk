import { joined } from '../../../presentation/scenery/shared/build.ts';
import { ball, box, palm, post, ring } from '../blocks.ts';
import type { PlaceLook } from '../place.ts';

const GOLD = '#ffc52e', PALE = '#ffe98a', DEEP = '#f29a12';

/** Home, on an island of its own, with the giant cup. */
export default {
  color: '#a34bff',
  flag: '<path fill="#5a2cb8" d="M0 0h60v40H0z" /><path fill="#ff4fb4" d="M0 40 60 0V13L20 40Z" /><path fill="#ffd23f" d="m30 6 4.200 8.900 9.800 1.300-7.200 6.700 1.900 9.700L30 27.900l-8.700 4.700 1.900-9.700-7.200-6.700 9.800-1.300Z" />',
  picture: `
    <path fill="none" stroke="#f29a12" stroke-width="7" d="M-22-30H-38Q-38-6-15-3M22-30H38Q38-6 15-3" /><path fill="#ffc52e" d="M-26-41H26Q27-4 6 6V20H-6V6Q-27-4-26-41Z" /><path fill="#ffe98a" d="M-19-36H-9Q-10-12-3-2-19-8-19-36Z" />
    <path fill="#fff" d="m1-32 4.300 9 9.900 1.200-7.300 6.800 1.900 9.800L1-10l-8.800 4.800 1.900-9.800-7.300-6.800 9.900-1.200Z" /><path fill="#ffc52e" d="M-15 20H15L18 29H-18Z" /><path fill="#7a35f0" d="M-25 29H25V42H-25Z" />`,
  build: () => joined([
    post(1.15, 0.12, '#ffe09a', { top: 1.02, sides: 26 }), post(0.92, 0.06, '#5fd86a', { top: 0.86, y: 0.11, sides: 26 }),
    box(0.8, 0.2, 0.8, '#7a35f0', { y: 0.17 }), box(0.62, 0.1, 0.62, '#ff4fb4', { y: 0.37 }),
    post(0.26, 0.1, GOLD, { y: 0.47, top: 0.2 }), post(0.09, 0.26, DEEP, { y: 0.55 }), ball(0.13, GOLD, { y: 0.7 }),
    post(0.16, 0.5, GOLD, { top: 0.48, y: 0.78, sides: 22 }), post(0.48, 0.24, GOLD, { top: 0.52, y: 1.27, sides: 22 }), post(0.55, 0.07, PALE, { y: 1.5, sides: 22 }),
    ring(0.24, 0.055, DEEP, { x: -0.56, y: 1.2, arc: Math.PI * 2 }), ring(0.24, 0.055, DEEP, { x: 0.56, y: 1.2 }),
    ball(0.34, '#ffffff', { y: 1.66 }), ball(0.09, '#241c44', { y: 1.72, z: 0.29 }), ball(0.09, '#241c44', { x: 0.27, y: 1.66, z: 0.14 }), ball(0.09, '#241c44', { x: -0.27, y: 1.68, z: 0.14 }), ball(0.09, '#241c44', { y: 1.95, z: 0.13 }),
    ...palm({ x: -0.86, z: 0.3, size: 0.9 }), ...palm({ x: 0.84, z: 0.2, size: 1 }),
  ]),
} satisfies PlaceLook;
