import { joined } from '../../../presentation/scenery/shared/build.ts';
import { ball, cone, palm, post } from '../blocks.ts';
import type { PlaceLook } from '../place.ts';

/** The round mountains by the bay, a beach and palm trees. */
export default {
  color: '#19b85a',
  flag: '<path fill="#12a350" d="M0 0h60v40H0z" /><path fill="#ffdc2e" d="M30 4 55 20 30 36 5 20Z" /><circle cx="30" cy="20" r="8.500" fill="#26408f" /><path fill="none" stroke="#fff" stroke-width="1.800" d="M22 18.500Q31 16.500 38 23" />',
  picture: `
    <circle cx="22" cy="-26" r="14" fill="#ffd23f" /><path fill="#1f9d58" d="M-6 32Q4-6 22-8 40-6 48 32Z" /><path fill="#2fc46b" d="M-48 32Q-42-16-24-33-13-42-4-29 12-6 14 32Z" /><path fill="#6fe58f" d="M-37 8Q-31-16-22-25-16-29-13-23-24-10-28 10Z" />
    <path fill="#ffe09a" d="M-48 27Q0 19 48 27V36H-48Z" /><path fill="#35c4f5" d="M-48 34q8-5 16 0t16 0 16 0 16 0 16 0 16 0V43H-48Z" />
    <path fill="none" stroke="#a8703a" stroke-width="4.500" d="M27 32Q24 14 29-1" /><path fill="#0f8a45" d="M29-3Q17-13 9-1 19-4 29-1 20 2 18 12 25 3 30 0 37 4 40 12 39 1 31-2 41-5 48 1 41-13 29-3Z" />`,
  build: () => joined([
    post(1.12, 0.1, '#ffe09a', { top: 1.02, wide: 1.1, sides: 26 }),
    ball(0.5, '#2fc46b', { x: -0.3, y: 0.42, z: -0.3, high: 1.85, wide: 0.95 }), ball(0.46, '#22a65a', { x: 0.42, y: 0.18, z: -0.42, high: 1.35, wide: 1.25 }), ball(0.36, '#1f9d58', { x: -0.86, y: 0.12, z: -0.26, high: 1.2 }),
    // A little cable car up to the top.
    post(0.06, 0.12, '#ffffff', { x: -0.3, y: 1.32, z: -0.3, sides: 8 }), post(0.01, 1.02, '#40406a', { x: -0.26, y: 1.4, z: -0.3, sides: 5, lean: -2.16 }), ball(0.09, '#ff4d6a', { x: 0.12, y: 1.08, z: -0.3, wide: 1.3 }),
    ...palm({ x: 0.72, z: 0.32, size: 1.05 }), ...palm({ x: -0.8, z: 0.42, size: 0.85 }),
    post(0.02, 0.44, '#ffffff', { x: 0.12, z: 0.55, sides: 6 }), cone(0.34, 0.18, '#ff4fa3', { x: 0.12, y: 0.38, z: 0.55, sides: 12 }), cone(0.17, 0.095, '#ffe14a', { x: 0.12, y: 0.475, z: 0.55, sides: 12 }),
    ball(0.1, '#ffffff', { x: -0.28, y: 0.2, z: 0.75 }),
  ]),
} satisfies PlaceLook;
