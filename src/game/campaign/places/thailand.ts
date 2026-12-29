import { joined } from '../../../presentation/scenery/shared/build.ts';
import { ball, box, cone, post } from '../blocks.ts';
import type { PlaceLook } from '../place.ts';

const GOLD = '#ffc52e', ROOF = '#ff6a2b', EDGE = '#1fae6a', WHITE = '#fff6df';

/** A golden temple by the river, with lanterns in the air. */
export default {
  color: '#ff9a1f',
  flag: '<path fill="#e8323c" d="M0 0h60v40H0z" /><path fill="#fff" d="M0 6.700h60v26.600H0z" /><path fill="#2f3c9e" d="M0 13.300h60v13.400H0z" />',
  picture: `
    <path fill="#ffd94a" d="M-3.500-24 0-49 3.500-24Z" /><path fill="#1fae6a" d="M-27-3Q-9-10-5-29H5Q9-10 27-3Z" /><path fill="#ff6a2b" d="M-22-5Q-7-11-3-26H3Q7-11 22-5Z" />
    <path fill="#1fae6a" d="M-42 15Q-17 7-11-9H11Q17 7 42 15Z" /><path fill="#ff6a2b" d="M-35 12Q-14 5-9-6H9Q14 5 35 12Z" />
    <path fill="#fff1c9" d="M-29 15H29V34H-29Z" /><path fill="#ffc52e" d="M-27 15h5v19h-5ZM-13 15h5v19h-5ZM8 15h5v19H8ZM22 15h5v19h-5ZM-36 34H36V41H-36Z" /><path fill="#a13a1c" d="M-5 34V23Q0 16 5 23V34Z" />
    <path fill="#ffb02e" d="M-41-26q5-5 10 0l-2 11h-6ZM30-33q5-5 10 0l-2 11h-6Z" />`,
  build: () => joined([
    box(1.7, 0.12, 1.2, GOLD), box(1.5, 0.1, 1, WHITE, { y: 0.12 }),
    box(1.1, 0.42, 0.7, WHITE, { y: 0.22 }),
    ...[-0.6, -0.3, 0.3, 0.6].flatMap((x) => [0.42, -0.42].map((z) => post(0.05, 0.44, GOLD, { x, y: 0.22, z, sides: 8 }))),
    box(0.22, 0.32, 0.05, '#a13a1c', { y: 0.22, z: 0.35 }),
    // Three roofs, each smaller than the one below, with a green edge under the orange.
    ...[[0.98, 0.64, 0.3], [0.72, 0.88, 0.28], [0.46, 1.1, 0.28]].flatMap(([wide = 1, y = 0, high = 0.3]) => [
      cone(wide * 1.06, high, EDGE, { y: y - 0.03, sides: 4, turn: Math.PI / 4, deep: 0.72 }),
      cone(wide * 0.98, high, ROOF, { y: y + 0.03, sides: 4, turn: Math.PI / 4, deep: 0.72 }),
    ]),
    cone(0.1, 0.62, GOLD, { y: 1.3, sides: 10 }), ball(0.1, GOLD, { y: 1.34 }),
    ...[-1.02, 1.02].flatMap((x) => [post(0.2, 0.12, GOLD, { x }), ball(0.2, GOLD, { x, y: 0.24 }), cone(0.13, 0.6, GOLD, { x, y: 0.34, sides: 10 })]),
    ...[[-0.95, 1.35, 0.3], [0.85, 1.6, 0.1], [1.2, 1.15, 0.35]].flatMap(([x = 0, y = 0, z = 0]) => [
      post(0.08, 0.2, '#ff9d2e', { top: 0.11, x, y, z, sides: 10 }), ball(0.065, '#fff3a0', { x, y, z, high: 0.6 }),
    ]),
  ]),
} satisfies PlaceLook;
