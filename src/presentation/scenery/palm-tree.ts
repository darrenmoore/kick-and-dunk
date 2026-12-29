import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, SphereGeometry, Vector3,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { atPlaces, joined, mix, moving, painted, toon } from './shared/build.ts';

const FRONDS = 11;
const TEETH = 8;
const TRUNK_PIECES = 8;

/** How far the trunk has leaned at this height, from 0 at the ground to 1 at the top. */
const lean = (t: number) => 0.45 * t * t;

function frond(angle: number, lift: number, length: number, ink: Color): BufferGeometry {
  const spine = (t: number) => new Vector3(
    Math.sin(angle) * length * t,
    length * (lift * t - (0.35 + lift * 0.75) * t * t),
    Math.cos(angle) * length * t,
  );
  const across = new Vector3(Math.cos(angle), 0, -Math.sin(angle));
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  for (const side of [-1, 1]) {
    const shade = ink.clone().multiplyScalar(side > 0 ? 1 : 0.78);
    for (let i = 0; i < TEETH; i++) {
      const from = spine(i / TEETH);
      const to = spine((i + 1) / TEETH);
      const wide = length * 0.27 * Math.sin(((i + 1.1) / (TEETH + 1.1)) * Math.PI) ** 0.7;
      const tip = spine((i + 1.7) / TEETH).addScaledVector(across, side * wide);
      tip.y -= wide * 0.55;
      const corners = side > 0 ? [from, tip, to] : [from, to, tip];
      for (const corner of corners) {
        position.push(corner.x, corner.y, corner.z);
        normal.push(across.x * side * 0.4, 0.9, across.z * side * 0.4);
        color.push(shade.r, shade.g, shade.b);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  return geometry;
}

export default definePiece({
  label: 'Palm tree',
  startsAt: { z: -2.5 },
  settings: {
    height: { kind: 'number', label: 'Height', default: 2.7, min: 1.5, max: 9, step: 0.1 },
    leaves: { kind: 'color', label: 'Leaves', default: '#2a4a5a' },
    trunk: { kind: 'color', label: 'Trunk', default: '#4a2c50' },
    sway: { kind: 'number', label: 'Swaying', default: 1, min: 0, max: 3, step: 0.1 },
  },
  build({ arena, places, settings, quality }) {
    const standing = fromFence(arena, places);
    if (quality === 'low') return { object: new Group() };
    const { height } = settings;
    const plain = (geometry: BufferGeometry, ink: Color | string) => painted(geometry, ink).deleteAttribute('uv');
    const parts: BufferGeometry[] = [];
    for (let i = 0; i < TRUNK_PIECES; i++) {
      const t = i / TRUNK_PIECES;
      const thick = 0.2 - 0.08 * t;
      parts.push(plain(
        new CylinderGeometry(thick * 1.12, thick * 0.82, (height / TRUNK_PIECES) * 1.06, 8, 1)
          .translate(lean(t + 0.5 / TRUNK_PIECES), (t + 0.5 / TRUNK_PIECES) * height, 0),
        mix(settings.trunk, '#000000', i % 2 ? 0.22 : 0),
      ));
    }
    const crown: BufferGeometry[] = [];
    for (let i = 0; i < FRONDS; i++) {
      const upper = i % 2;
      crown.push(frond(
        (i / FRONDS) * Math.PI * 2 + 0.3, upper ? 0.95 : 0.35, upper ? 1.45 : 1.75,
        mix(settings.leaves, upper ? '#ffb070' : '#1a1040', upper ? 0.14 : 0.2),
      ));
    }
    for (const angle of [0.4, 2.3, 4.6]) {
      crown.push(plain(
        new SphereGeometry(0.13, 7, 5).translate(Math.sin(angle) * 0.15, -0.14, Math.cos(angle) * 0.15),
        mix(settings.trunk, '#2a1030', 0.35),
      ));
    }
    parts.push(...crown.map((part) => part.translate(lean(1), height, 0)));

    const material = toon();
    material.side = DoubleSide;
    const top = height.toFixed(2);
    const time = moving(material, `
      float beat = time + instanceMatrix[3].x * 1.7;
      float bend = max(position.y, 0.0) / ${top};
      float leaf = step(${top} * 0.93, position.y) * length(position.xz);
      transformed.x += swaying * (sin(beat * 0.8) * 0.1 * bend * bend + sin(beat * 1.7 + position.z * 2.0) * 0.03 * leaf);
      transformed.y += swaying * sin(beat * 1.5 + position.x * 2.5) * 0.045 * leaf;`,
    { uniforms: { swaying: { value: settings.sway } } });
    return { object: atPlaces(joined(parts), material, standing), update: (seconds) => void (time.value += seconds) };
  },
});
