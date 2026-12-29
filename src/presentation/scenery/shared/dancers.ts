import { type BufferGeometry, CylinderGeometry, Float32BufferAttribute, SphereGeometry, TorusGeometry } from 'three';
import { wood } from './boats.ts';

export interface Dancer {
  skin: string;
  shirt: string;
  shorts: string;
  hair: string;
  /** What they wear on their head. */
  on?: 'straw' | 'curls' | 'bun' | 'cap' | 'plumes';
  accent?: string;
}

export const DANCERS: readonly Dancer[] = [
  { skin: '#9c6240', shirt: '#ffcb22', shorts: '#1f9a58', hair: '#2a1a24', on: 'curls' },
  { skin: '#d99a68', shirt: '#ff3f8a', shorts: '#fff3dc', hair: '#5a2e22', on: 'straw', accent: '#ff3f8a' },
  { skin: '#84502f', shirt: '#17b8b0', shorts: '#ff8a1e', hair: '#1e1420', on: 'cap', accent: '#ffcb22' },
  { skin: '#b87848', shirt: '#7a3ad0', shorts: '#ffcb22', hair: '#2a1a24', on: 'bun', accent: '#ff6fa8' },
  { skin: '#f0c098', shirt: '#ff7a1a', shorts: '#2f6fe0', hair: '#c87a3a', on: 'curls' },
  { skin: '#b8784a', shirt: '#fff3dc', shorts: '#ff2f6e', hair: '#1e1420', on: 'straw', accent: '#17b8b0' },
];

/** How high a shoulder is. Everybody is about 1 metre high. */
export const SHOULDER = 0.56;

/** `arm` is which arm a point belongs to: 0 none, 1 and 2 the two arms. */
export const arm = (geometry: BufferGeometry, which: 0 | 1 | 2): BufferGeometry =>
  geometry.setAttribute('arm', new Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count).fill(which), 1));

/** Somebody standing with their arms out to the front, facing +Z. A big round head, like the players. Still to be joined. */
export function dancer({ skin, shirt, shorts, hair, on, accent = '#ffcb22' }: Dancer, holds?: string): BufferGeometry[] {
  const ball = (r: number, x: number, y: number, z: number, ink: string, round = 8) => wood(new SphereGeometry(r, round, Math.max(4, round - 2)).translate(x, y, z), ink);
  const parts = [
    ...[-0.06, 0.06].map((x) => wood(new CylinderGeometry(0.045, 0.04, 0.24, 6).translate(x, 0.12, 0), skin)),
    wood(new CylinderGeometry(0.115, 0.13, 0.14, 8).translate(0, 0.28, 0), shorts),
    wood(new CylinderGeometry(0.095, 0.13, 0.26, 8).translate(0, 0.46, 0), shirt),
    ball(0.17, 0, 0.77, 0, skin, 9),
    wood(new SphereGeometry(0.183, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.52).rotateX(-0.42).translate(0, 0.785, -0.012), hair),
    ...[-0.062, 0.062].flatMap((x) => [ball(0.032, x, 0.768, 0.146, '#ffffff', 5), ball(0.02, x * 0.94, 0.766, 0.166, '#2a1a30', 5)]),
    // A smile.
    wood(new TorusGeometry(0.045, 0.01, 3, 6, Math.PI).rotateZ(Math.PI).rotateX(-0.2).translate(0, 0.715, 0.158), '#a83a3a'),
  ];
  if (on === 'straw') parts.push(wood(new CylinderGeometry(0.29, 0.31, 0.025, 14).rotateX(-0.12).translate(0, 0.86, 0), '#f2cf7a'), wood(new CylinderGeometry(0.13, 0.17, 0.13, 10).translate(0, 0.92, -0.01), '#f2cf7a'), wood(new CylinderGeometry(0.172, 0.176, 0.035, 10).translate(0, 0.88, -0.005), accent));
  if (on === 'curls') for (let i = 0; i < 9; i++) parts.push(ball(0.085, Math.cos(i * 0.7 - 1.2) * 0.17, 0.86 + Math.sin(i * 1.9) * 0.05, -0.05 + Math.sin(i * 0.7) * 0.06, hair, 5));
  if (on === 'bun') parts.push(ball(0.085, 0, 0.99, -0.04, hair), ball(0.045, 0.1, 0.92, 0.08, accent, 6));
  if (on === 'cap') parts.push(wood(new SphereGeometry(0.19, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.42).translate(0, 0.8, 0), accent), wood(new CylinderGeometry(0.12, 0.12, 0.02, 10).translate(0, 0.86, 0.15), accent));
  const still = parts.map((each) => arm(each, 0));
  for (const which of [1, 2] as const) {
    const x = which === 1 ? -0.14 : 0.14;
    still.push(arm(wood(new CylinderGeometry(0.036, 0.04, 0.25, 6).rotateX(Math.PI / 2 - 0.35).translate(x, SHOULDER - 0.03, 0.12), skin), which));
    if (holds) still.push(arm(wood(new CylinderGeometry(0.014, 0.014, 0.26, 5).rotateX(Math.PI / 2 - 0.1).translate(x, SHOULDER - 0.05, 0.33), '#f4d8a0'), which), arm(ball(0.045, x, SHOULDER - 0.04, 0.46, holds, 7), which));
  }
  return still;
}
