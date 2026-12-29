import { BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, SphereGeometry, Vector3 } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { wood } from './shared/boats.ts';
import { atPlaces, joined, mix, moving, toon } from './shared/build.ts';

const FRONDS = 13;
const LEAFLETS = 11;
const TRUNK_PIECES = 11;
const DANCE = 4.5;

/** Where the middle of the trunk is at this height, from 0 at the ground to 1 at the top. It grew towards the sea, then up. */
const bend = (t: number, high: number) => new Vector3(high * 0.34 * Math.sin(t * 1.45) * t, t * high, 0);

/** One feather-shaped leaf that hangs down at its end, with a gap here and there where the wind has torn it. */
function frond(angle: number, lift: number, long: number, ink: Color, tip: Color): BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const out = new Vector3(Math.sin(angle), 0, Math.cos(angle));
  const across = new Vector3(Math.cos(angle), 0, -Math.sin(angle));
  const spine = (t: number) => out.clone().multiplyScalar(long * (t - 0.16 * t * t * (1 + lift))).setY(long * (lift * t - (0.42 + lift * 0.72) * t * t));
  for (const side of [-1, 1]) {
    for (let i = 0; i < LEAFLETS; i++) {
      const t = i / LEAFLETS;
      const from = spine(t);
      const to = spine(t + 0.84 / LEAFLETS);
      const wide = long * 0.3 * Math.sin(Math.min(1, t * 0.86 + 0.16) * Math.PI) ** 0.6;
      const end = spine(Math.min(1.12, t + 2.4 / LEAFLETS)).addScaledVector(across, side * wide);
      end.y -= wide * 0.62;
      const shade = ink.clone().lerp(tip, t * 0.34).multiplyScalar(side > 0 ? 1.12 : 0.74);
      for (const corner of side > 0 ? [from, end, to] : [from, to, end]) {
        position.push(corner.x, corner.y, corner.z);
        // Lighter where the sun shines through the ends.
        const lit = corner === end ? shade.clone().lerp(tip, 0.3) : shade;
        color.push(lit.r, lit.g, lit.b);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 0.9 : 0.3)), 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  return geometry.setIndex(Array.from({ length: position.length / 3 }, (_, i) => i));
}

/** Leans over the beach with its coconuts, sways in the sea wind, and dances when somebody scores. */
export default definePiece({
  label: 'Coconut palm',
  startsAt: { z: -2 },
  settings: {
    height: { kind: 'number', label: 'Height', default: 2.6, min: 1, max: 6, step: 0.1 },
    leaves: { kind: 'color', label: 'Leaves', default: '#1fae4c' },
    tips: { kind: 'color', label: 'Ends of the leaves', default: '#c2f04a' },
    trunk: { kind: 'color', label: 'Trunk', default: '#b5835a' },
  },
  build({ arena, places, settings }) {
    const { height } = settings;
    const parts: BufferGeometry[] = [];
    for (let i = 0; i < TRUNK_PIECES; i++) {
      const [a, b] = [bend(i / TRUNK_PIECES, height), bend((i + 1) / TRUNK_PIECES, height)];
      const thick = 0.115 - 0.045 * (i / TRUNK_PIECES) + (i === 0 ? 0.04 : 0);
      parts.push(wood(new CylinderGeometry(thick * 1.13, thick * 0.9, a.distanceTo(b) * 1.08, 6, 1, true)
        .rotateZ(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2).translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0), mix(settings.trunk, '#4a2a4a', i % 2 ? 0.3 : 0)));
    }
    const top = bend(1, height);
    const size = Math.min(1, 0.45 + height * 0.2);
    for (let i = 0; i < FRONDS; i++) {
      const upper = i % 3;
      parts.push(frond((i / FRONDS) * Math.PI * 2 + 0.2, [0.2, 0.62, 1.05][upper] ?? 0.5, ([1.5, 1.4, 1.15][upper] ?? 1.4) * size,
        mix(settings.leaves, upper ? settings.tips : '#0f4a5a', upper * 0.12 + 0.1), new Color(settings.tips)).translate(top.x, top.y, 0));
    }
    for (let i = 0; i < 5; i++) {
      const angle = i * 1.26 + 0.5;
      parts.push(wood(new SphereGeometry(0.1 * size, 6, 4).scale(1, 1.15, 1).translate(top.x + Math.sin(angle) * 0.14 * size, top.y - 0.12 * size - (i % 2) * 0.05, Math.cos(angle) * 0.14 * size), i % 2 ? '#8fb83a' : '#a8642e'));
    }
    const material = toon();
    material.side = DoubleSide;
    const dance = { value: 0 };
    const high = height.toFixed(2);
    const time = moving(material, `
      float beat = time + instanceMatrix[3].x * 0.35;
      float up = max(position.y, 0.0) / ${high};
      vec2 from = position.xz - vec2(${top.x.toFixed(3)}, 0.0);
      float leaf = smoothstep(${high} * 0.55, ${high} * 0.9, position.y) * length(from);
      transformed.x += up * up * (0.05 * sin(beat * 0.9) + dance * 0.24 * sin(beat * 7.0)) + 0.03 * leaf * sin(beat * 1.9 + position.z * 2.0);
      transformed.y += leaf * (0.06 * sin(beat * 1.6 + position.x * 2.4) + dance * 0.2 * abs(sin(beat * 7.0 + 0.6)));`, { uniforms: { dance } });
    let party = 0;
    return {
      object: atPlaces(joined(parts), material, fromFence(arena, places)),
      update(seconds) {
        time.value += seconds;
        party = Math.max(0, party - seconds);
        dance.value += (Math.min(1, party) - dance.value) * Math.min(1, seconds * 5);
      },
      onScore: () => void (party = DANCE),
    };
  },
});
