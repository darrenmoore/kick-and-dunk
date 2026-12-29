import { ClampToEdgeWrapping, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { backdrop } from './shared/backdrop.ts';
import { BAY, paintBay } from './shared/bay.ts';
import { drawn, ORDER } from './shared/build.ts';

const SHARP = 4096;

/** The far side of a bay: round granite mountains, a hill of painted houses and white hotels along the beach. */
export default definePiece({
  label: 'Round mountains by the bay',
  settings: {
    rock: { kind: 'color', label: 'Rock', default: '#8a8a96' },
    jungle: { kind: 'color', label: 'Trees', default: '#2f9a50' },
    haze: { kind: 'color', label: 'Far away', default: '#74c2d6' },
    light: { kind: 'color', label: 'Sunlight', default: '#ffdc8c' },
    shade: { kind: 'color', label: 'Shadows', default: '#2f4a86' },
    depth: { kind: 'number', label: 'How far back', default: 0.9, min: 0.6, max: 0.94, step: 0.01 },
  },
  build({ arena, settings, quality }) {
    const { z, scale, halfWidth, horizon } = backdrop(arena, settings.depth);
    const dots = quality === 'low' ? SHARP / 2 : SHARP;
    const map = drawn(dots, Math.round((dots * BAY.height) / BAY.width), (pen) => {
      const size = pen.canvas.width / BAY.width;
      pen.setTransform(size, 0, 0, size, pen.canvas.width / 2, pen.canvas.height);
      paintBay(pen, settings);
    }, { crowded: true });
    // Past its ends a screen that is wider still sees the last hill go on.
    map.wrapS = ClampToEdgeWrapping;
    const [wide, tall] = [Math.max(halfWidth * 2, BAY.width * scale), BAY.height * scale];
    const cloth = new PlaneGeometry(wide, tall).translate(0, horizon + tall / 2, z);
    const uv = cloth.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, ((uv.getX(i) - 0.5) * wide) / (BAY.width * scale) + 0.5);
    // It is seen straight on, so it needs no help with slanted looks, which costs time on every dot.
    map.anisotropy = 1;
    // Solid, and before the ground and the sky, so that what it hides of those is never worked out.
    const object = new Mesh(cloth, new MeshBasicMaterial({ map, alphaTest: 0.5 }));
    object.renderOrder = ORDER.ground - 2;
    return { object };
  },
});
