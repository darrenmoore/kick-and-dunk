import { joined } from '../../../presentation/scenery/shared/build.ts';
import { ball, box, cone, post } from '../blocks.ts';
import type { PlaceLook } from '../place.ts';

const RED = '#f0372f', PINK = ['#ff9fd0', '#ffc0e0', '#ff86c2'] as const;

const blossom = (x: number, z: number, size: number) => [
  post(0.06 * size, 0.5 * size, '#7a4632', { x, z, sides: 8 }),
  ...([[0, 0.66, 0, 0.27], [-0.2, 0.55, 0.06, 0.2], [0.21, 0.56, 0.02, 0.21], [0.03, 0.55, 0.19, 0.19]] as const)
    .map(([dx, y, dz, radius], i) => ball(radius * size, PINK[i % 3] ?? PINK[0], { x: x + dx * size, y: y * size, z: z + dz * size })),
];

/** The snowy mountain, a red gate and blossom. */
export default {
  color: '#ff5f9e',
  flag: '<path fill="#fff" d="M0 0h60v40H0z" /><circle cx="30" cy="20" r="11.500" fill="#e4203c" />',
  picture: `
    <path fill="#5f86f0" d="M-47 37-15-29Q0-43 15-29L47 37Z" /><path fill="#fff" d="M-24-10-15-29Q0-43 15-29L24-10 14-3 7-14 0-2-7-14-15-3Z" />
    <path fill="#f0372f" d="M-29 3Q0 10 29 3L31 11Q0 17-31 11ZM-22 17H22V22H-22ZM-19 11h7V41h-7ZM12 11h7V41h-7Z" />
    <g fill="#ff9fd0"><circle cx="-38" cy="27" r="10" /><circle cx="-29" cy="35" r="8" /><circle cx="38" cy="27" r="10" /><circle cx="29" cy="35" r="8" /></g><g fill="#ffd0e8"><circle cx="-43" cy="35" r="7" /><circle cx="43" cy="35" r="7" /></g>`,
  build: () => joined([
    post(1.02, 1.0, '#5f86f0', { top: 0.4, z: -0.35, sides: 22 }), post(0.43, 0.5, '#ffffff', { top: 0.17, y: 0.98, z: -0.35, sides: 22 }),
    ...Array.from({ length: 7 }, (_, i) => {
      const turn = (i / 7) * Math.PI * 2;
      return cone(0.15, 0.42, '#ffffff', { x: Math.sin(turn) * 0.42, y: 1.02, z: -0.35 + Math.cos(turn) * 0.42, tip: Math.PI + 0.55, turn, sides: 8 });
    }),
    box(0.1, 0.66, 0.1, RED, { x: -0.3, z: 0.75 }), box(0.1, 0.66, 0.1, RED, { x: 0.3, z: 0.75 }),
    box(0.8, 0.07, 0.08, RED, { y: 0.46, z: 0.75 }), box(1.0, 0.1, 0.14, RED, { y: 0.66, z: 0.75 }), box(1.1, 0.05, 0.17, '#33202e', { y: 0.76, z: 0.75 }),
    ...blossom(-0.95, 0.42, 1.05), ...blossom(0.98, 0.35, 1.15), ...blossom(0.72, 0.9, 0.62),
  ]),
} satisfies PlaceLook;
