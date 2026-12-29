import type { BufferGeometry } from 'three';
import { joined } from '../../../presentation/scenery/shared/build.ts';
import { ball, box, cone, post, ring } from '../blocks.ts';
import type { PlaceLook } from '../place.ts';

/** With rows of lit windows on the front and both sides. */
function tower(wide: number, high: number, deep: number, color: string, x: number, z: number): BufferGeometry[] {
  const windows: BufferGeometry[] = [];
  const across = Math.max(2, Math.round(wide / 0.13));
  for (let row = 0; row < Math.floor((high - 0.16) / 0.17); row++) {
    for (let i = 0; i < across; i++) {
      const lit = (row * 3 + i * 5) % 7 > 1 ? '#ffe27a' : '#8fd8ff';
      windows.push(box(0.065, 0.09, 0.02, lit, { x: x + ((i + 0.5) / across - 0.5) * wide * 0.92, y: 0.12 + row * 0.17, z: z + deep / 2 }));
    }
  }
  return [box(wide, high, deep, color, { x, z }), box(wide * 1.08, 0.05, deep * 1.08, '#ffffff', { x, y: high, z }), ...windows];
}

/** Skyscrapers, and a court on a roof. */
export default {
  color: '#3f8dff',
  flag: `<path fill="#fff" d="M0 0h60v40H0z" /><path fill="#e02c3e" d="M0 0h60v5.700H0zM0 11.400h60v5.700H0zM0 22.800h60v5.700H0zM0 34.300h60V40H0z" /><path fill="#2b479f" d="M0 0h27v22.800H0z" />
    <g fill="#fff">${[[5, 5], [13.500, 5], [22, 5], [9, 11.400], [18, 11.400], [5, 17.800], [13.500, 17.800], [22, 17.800]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.700" />`).join('')}</g>`,
  picture: `
    <path fill="#8f6bff" d="M-45 2h21v39h-21Z" /><path fill="#ff7d6b" d="M25-8h20v49H25Z" /><path fill="#3f8dff" d="M-1.500-49h3L4-33h7v10h6V41h-34v-64h6v-10h7Z" /><path fill="#ffb84a" d="M-28 16h13v25h-13ZM15 12h13v29H15Z" />
    <g fill="#fff3a8">${[-10, -2.500, 5].flatMap((x) => [-16, -6, 4, 14, 24].map((y) => `<path d="M${x} ${y}h5v6h-5Z" />`)).join('')}<path d="M-41 8h5v5h-5ZM-33 8h5v5h-5ZM-41 18h5v5h-5ZM30-2h4v5h-4ZM37-2h4v5h-4ZM30 8h4v5h-4ZM37 8h4v5h-4ZM37 18h4v5h-4Z" /></g>
    <path fill="#2b3b8f" d="M-48 37H48V43H-48Z" />`,
  build: () => joined([
    box(2.1, 0.08, 1.4, '#5a6ab8'),
    ...tower(0.5, 1.25, 0.42, '#3f8dff', 0, -0.2), box(0.34, 0.26, 0.3, '#5fa4ff', { y: 1.25, z: -0.2 }), box(0.2, 0.18, 0.18, '#8fc4ff', { y: 1.5, z: -0.2 }), cone(0.06, 0.42, '#ffd23f', { y: 1.66, z: -0.2, sides: 8 }),
    ...tower(0.42, 0.82, 0.4, '#8f6bff', -0.58, -0.12), ...tower(0.4, 1.02, 0.4, '#ff7d6b', 0.58, -0.22),
    ...tower(0.36, 0.5, 0.34, '#ffb84a', -0.32, 0.38), ...tower(0.3, 0.42, 0.3, '#ff9ecb', 0.82, 0.3),
    // A tank of water on a roof, and a hoop on the lowest one.
    post(0.11, 0.18, '#b06a3a', { x: -0.62, y: 0.95, z: -0.12, sides: 10 }), cone(0.14, 0.1, '#7a4426', { x: -0.62, y: 1.13, z: -0.12, sides: 10 }),
    box(0.5, 0.3, 0.42, '#d86a3c', { x: 0.3, z: 0.42 }), post(0.018, 0.4, '#ffffff', { x: 0.48, y: 0.3, z: 0.42, sides: 6 }), box(0.03, 0.17, 0.24, '#ffffff', { x: 0.46, y: 0.6, z: 0.42 }),
    ring(0.07, 0.014, '#ff5a1f', { x: 0.36, y: 0.63, z: 0.42, tip: Math.PI / 2 }), ball(0.06, '#ff8a2b', { x: 0.2, y: 0.38, z: 0.5 }),
  ]),
} satisfies PlaceLook;
