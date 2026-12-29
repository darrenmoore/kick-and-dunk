import {
  type BufferGeometry, type CanvasTexture, type Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, Vector3,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { wood } from './shared/boats.ts';
import { atPlaces, css, drawn, glow, joined, mix, moving, ORDER, placeMatrix, plane, repeatable, toon } from './shared/build.ts';

/** A thousand leaves in heaps: evening blue on top, and warm underneath where the lanterns are. */
function canopy(ink: string, light: string): CanvasTexture {
  return drawn(1024, 512, (pen) => {
    const random = repeatable(29);
    const heaps = Array.from({ length: 34 }, (_, i) => {
      const out = Math.sqrt((i + 0.5) / 34);
      const angle = i * 2.4;
      return { x: 512 + Math.cos(angle) * out * 385, y: 272 + Math.sin(angle) * out * 150 - (1 - out) * 55, r: random(72, 112) };
    }).sort((a, b) => a.y - b.y);
    const shadow = css(mix(ink, '#101a40', 0.72));
    for (const { x, y, r } of heaps) {
      pen.fillStyle = shadow;
      pen.beginPath();
      pen.ellipse(x, y + 8, r * 0.95, r * 0.68, 0, 0, 7);
      pen.fill();
      for (let n = 0; n < 150; n++) {
        const angle = random(0, Math.PI * 2);
        const out = Math.sqrt(random(0, 1));
        const [dx, dy] = [Math.cos(angle) * out, Math.sin(angle) * out];
        const top = (-dy + 1) / 2;
        const under = Math.max(0, dy - 0.35) * Math.max(0, (y - 170) / 230);
        const shade = mix(css(mix(ink, '#101a40', 0.62 - top * 0.62)), top > 0.72 ? '#a8d878' : light, top > 0.72 ? random(0, 0.38) : under * random(0.5, 1.3));
        pen.fillStyle = css(shade);
        pen.save();
        pen.translate(x + dx * r, y + dy * r * 0.72);
        pen.rotate(angle * 0.5 + random(-0.6, 0.6));
        pen.beginPath();
        pen.ellipse(0, 0, random(8, 14), random(4, 7), 0, 0, 7);
        pen.fill();
        pen.restore();
      }
    }
  });
}

/** A wide old tree with roots hanging from its branches, and little lanterns among them. */
export default definePiece({
  label: 'Banyan tree',
  startsAt: { x: -12, z: -1.8 },
  settings: {
    leaves: { kind: 'color', label: 'Leaves', default: '#2f7a4c' },
    trunk: { kind: 'color', label: 'Trunk', default: '#6a4348' },
    lanterns: { kind: 'color', label: 'Lanterns', default: '#ffb03a' },
    height: { kind: 'number', label: 'Height', default: 3, min: 1.5, max: 8, step: 0.1 },
    wide: { kind: 'number', label: 'How wide', default: 2.5, min: 1, max: 6, step: 0.1 },
  },
  build({ arena, places, settings, quality }) {
    const standing = fromFence(arena, places);
    const random = repeatable(19);
    const { height, wide } = settings;
    const parts: BufferGeometry[] = [];
    const limb = (from: Vector3, to: Vector3, thick: number, thin: number, ink: Color | string) => {
      const way = to.clone().sub(from);
      const part = new CylinderGeometry(thin, thick, way.length(), 7).translate(0, way.length() / 2, 0);
      part.rotateX(Math.acos(Math.max(-1, Math.min(1, way.y / way.length())))).rotateY(Math.atan2(way.x, way.z));
      parts.push(wood(part.translate(from.x, from.y, from.z), ink));
    };
    const crown = height * 0.66;
    const dark = mix(settings.trunk, '#1a1030', 0.35);
    // A little island of its own, because it may stand in water.
    parts.push(wood(new SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(wide * 0.42, 0.16, wide * 0.3), mix(settings.leaves, settings.trunk, 0.45)));
    // Many thin trunks grown into one.
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const [x, z] = [Math.cos(angle), Math.sin(angle)];
      limb(new Vector3(x * 0.34, 0, z * 0.3), new Vector3(x * 0.12, crown * 0.7, z * 0.1), 0.13, 0.13, i % 2 ? settings.trunk : dark);
      limb(new Vector3(x * 0.1, crown * 0.62, z * 0.1), new Vector3(x * wide * 0.62, crown + 0.12, z * wide * 0.4), 0.11, 0.05, i % 2 ? dark : settings.trunk);
    }
    for (let i = 0; i < 22; i++) {
      const angle = random(0, Math.PI * 2);
      const out = random(0.35, 0.88) * wide;
      const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out * 0.62];
      const low = random(0, 1) > 0.75 ? 0 : random(0.25, 0.7) * crown;
      limb(new Vector3(x, crown + 0.2, z), new Vector3(x + random(-0.05, 0.05), low, z), 0.02, 0.012, mix(settings.trunk, '#c09a80', 0.25));
    }
    const lights: BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2 + 0.3;
      const out = wide * (i % 2 ? 0.86 : 0.55);
      const [x, y, z] = [Math.cos(angle) * out, crown - random(0.12, 0.55), Math.sin(angle) * out * 0.6 + 0.1];
      limb(new Vector3(x, crown + 0.2, z), new Vector3(x, y, z), 0.008, 0.008, '#3a2030');
      parts.push(wood(new SphereGeometry(0.095, 9, 7).scale(1, 1.2, 1).translate(x, y - 0.08, z), '#ffe9a0'));
      lights.push(plane(0.85, 0.85, settings.lanterns).translate(x, y - 0.08, z + 0.1));
    }
    const [across, up] = [wide * 2.5, (height - crown) * 1.9];
    const leaves = new PlaneGeometry(across, up, 6, 4).translate(0, crown - 0.12 * up + up / 2 - 0.1, 0.35);
    const material = toon();
    const top = height.toFixed(2);
    const sway = `
      float beat = time * 0.9 + instanceMatrix[3].x;
      float bend = max(position.y, 0.0) / ${top};
      transformed.x += 0.05 * bend * bend * sin(beat);
      transformed.y += 0.02 * bend * sin(beat * 1.6 + position.x * 2.0);`;
    const leafy = new MeshBasicMaterial({ map: canopy(settings.leaves, settings.lanterns), alphaTest: 0.5 });
    const times = [moving(material, sway), moving(leafy, sway)];
    const straight = standing.map((place) => ({ ...place, turn: 0 }));
    const object = new Group().add(atPlaces(joined(parts), material, standing), atPlaces(leaves, leafy, straight));
    if (quality === 'high') {
      const shine = joined(lights);
      const halo = new Mesh(joined(standing.map((place) => shine.clone().applyMatrix4(placeMatrix({ ...place, turn: 0 })))), glow('#ffffff', 0.6));
      shine.dispose();
      halo.renderOrder = ORDER.glow;
      object.add(halo);
    }
    return { object, update: (seconds) => times.forEach((time) => (time.value += seconds)) };
  },
});
