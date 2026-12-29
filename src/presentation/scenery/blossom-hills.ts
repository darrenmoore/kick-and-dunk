import { Color, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping } from 'three';
import { definePiece } from '../arena/piece.ts';
import { backdrop } from './shared/backdrop.ts';
import { blossomInks, type BlossomInks, NEAREST_FIRST, puff } from './shared/blossom.ts';
import { css, drawn, mix, repeatable } from './shared/build.ts';

const WIDTH = 2048;
const HEIGHT = 512;
/** Metres beside the fence that one picture covers, and how far under the horizon it starts. */
const COVERS = 22;
const TALL = (COVERS * HEIGHT) / WIDTH;
const BELOW = 1.9;

const bump = (x: number, middle: number, wide: number) => Math.exp(-(((x - middle) / wide) ** 2));

/** The top of the hills. Low in the middle and on the left, so that a train and a mountain show behind them. */
const crest = (x: number) => -0.12 + 0.95 * bump(x, 7.8, 2.4) + 0.5 * bump(x, -11.4, 1.5) + 0.5 * bump(x, 11.4, 1.5) + 0.05 * Math.sin(x * 1.9);

export default definePiece({
  label: 'Hills with blossom',
  settings: {
    grass: { kind: 'color', label: 'Hills', default: '#6fbf62' },
    trees: { kind: 'color', label: 'Dark trees', default: '#2f7d5c' },
    blossom: { kind: 'color', label: 'Blossom', default: '#ff9cc6' },
    roofs: { kind: 'color', label: 'Roofs', default: '#4a6484' },
    depth: { kind: 'number', label: 'How far back', default: 0.74, min: 0.3, max: 0.85, step: 0.01 },
  },
  build({ arena, settings, quality }) {
    const { z, horizon, scale, halfWidth } = backdrop(arena, settings.depth);
    const share = quality === 'low' ? 0.5 : 1;
    const map = drawn(WIDTH * share, HEIGHT * share, (pen) => {
      const random = repeatable(29);
      const unit = (WIDTH * share) / COVERS;
      pen.setTransform(unit, 0, 0, unit, (WIDTH * share) / 2, (TALL - BELOW) * unit);
      // From here on both are metres beside the fence: x from the middle, y down from the horizon.
      const pink = blossomInks(settings.blossom);
      const white = blossomInks(css(mix(settings.blossom, '#ffffff', 0.6)));
      const green = (ink: string | Color): BlossomInks => {
        const main = new Color(ink);
        return { shade: main.clone().lerp(new Color('#123a52'), 0.45), main, light: main.clone().lerp(new Color('#f4ff9a'), 0.5) };
      };
      const pine = green(settings.trees);
      const bush = green(css(mix(settings.trees, settings.grass, 0.6)));

      const ground = pen.createLinearGradient(0, -0.9, 0, 0.9);
      ground.addColorStop(0, css(mix(settings.grass, '#f6ffb0', 0.4)));
      ground.addColorStop(0.55, settings.grass);
      ground.addColorStop(1, css(mix(settings.grass, settings.trees, 0.45)));
      pen.fillStyle = ground;
      pen.beginPath();
      pen.moveTo(-11, BELOW);
      for (let x = -11; x <= 11; x += 0.05) pen.lineTo(x, -crest(x));
      pen.lineTo(11, BELOW);
      pen.fill();

      // Rows of tea bushes, following the shape of the hill.
      for (let row = 1; row < 9; row++) {
        pen.strokeStyle = css(mix(settings.grass, settings.trees, 0.5));
        pen.globalAlpha = 0.5;
        pen.lineWidth = 0.035;
        pen.setLineDash([0.12, 0.03]);
        pen.beginPath();
        for (let x = -11; x <= 11; x += 0.1) pen.lineTo(x, -crest(x) * (1 - row * 0.09) + row * 0.1);
        pen.stroke();
      }
      pen.setLineDash([]);
      pen.globalAlpha = 1;

      const cedar = (x: number, y: number, tall: number) => {
        for (let i = 0; i < 5; i++) {
          const wide = tall * (0.11 + i * 0.055);
          const top = y - tall + i * tall * 0.17;
          pen.fillStyle = css(pine.shade);
          pen.beginPath();
          pen.moveTo(x, top);
          pen.lineTo(x + wide, top + tall * 0.33);
          pen.lineTo(x - wide, top + tall * 0.33);
          pen.fill();
          pen.fillStyle = css(pine.main.clone().lerp(pine.light, 0.25));
          pen.beginPath();
          pen.moveTo(x, top);
          pen.lineTo(x + wide * 0.1, top + tall * 0.3);
          pen.lineTo(x - wide, top + tall * 0.33);
          pen.fill();
        }
      };
      const house = (x: number, y: number, size: number) => {
        pen.fillStyle = '#fff3dc';
        pen.fillRect(x - size * 0.5, y - size * 0.45, size, size * 0.45);
        pen.fillStyle = '#7a5238';
        for (const at of [-0.5, -0.17, 0.12, 0.43]) pen.fillRect(x + size * at, y - size * 0.45, size * 0.07, size * 0.45);
        const roof = pen.createLinearGradient(x - size * 0.7, 0, x + size * 0.7, 0);
        roof.addColorStop(0, css(mix(settings.roofs, '#ffffff', 0.4)));
        roof.addColorStop(1, settings.roofs);
        pen.fillStyle = roof;
        pen.beginPath();
        pen.moveTo(x - size * 0.75, y - size * 0.4);
        pen.quadraticCurveTo(x - size * 0.42, y - size * 0.55, x - size * 0.36, y - size * 0.92);
        pen.lineTo(x + size * 0.36, y - size * 0.92);
        pen.quadraticCurveTo(x + size * 0.42, y - size * 0.55, x + size * 0.75, y - size * 0.4);
        pen.fill();
        pen.fillStyle = css(mix(settings.roofs, '#101830', 0.4));
        pen.fillRect(x - size * 0.4, y - size * 0.97, size * 0.8, size * 0.09);
      };

      // Further things first. Everything stands on the hill where it is.
      const on = (x: number, lower: number) => -crest(x) + lower;
      for (const [x, tall] of [[-10.6, 0.7], [-10.2, 0.55], [-9.7, 0.45], [5.6, 0.55], [6, 0.7], [9.3, 0.75], [9.75, 0.62], [10.2, 0.5], [3.2, 0.3], [-3.4, 0.28]] as const) cedar(x, on(x, 0.12), tall);
      for (const [x, y, r, light] of [
        [4.6, 0.02, 0.2, 0], [5.1, 0.03, 0.24, 1], [6.5, 0.08, 0.28, 0], [6.95, 0.02, 0.24, 1], [8.5, 0.02, 0.28, 0], [8.95, 0.1, 0.3, 1], [10.6, 0.1, 0.26, 0],
        [-10.9, 0.1, 0.28, 0], [-9.2, 0.1, 0.25, 1], [-8.7, 0.12, 0.2, 0], [-6.4, 0.1, 0.16, 0], [-6.1, 0.08, 0.18, 1], [-1.7, 0.1, 0.17, 0], [-1.4, 0.12, 0.15, 1], [1.9, 0.1, 0.18, 0], [2.25, 0.12, 0.16, 1],
      ] as const) puff(pen, random, x, on(x, y), r, light ? white : pink, 60);
      for (const [x, lower, size] of [[-7.7, 0.38, 0.4], [-7.1, 0.44, 0.34], [-4.4, 0.36, 0.36], [3.6, 0.4, 0.4], [4.2, 0.46, 0.33], [9.9, 0.78, 0.38]] as const) house(x, on(x, lower), size);

      // A hedge along the foot, green and flowering, up to where the garden begins.
      for (let row = 0; row < 4; row++) {
        for (let x = -11.2; x < 11.2; x += random(0.2, 0.38)) {
          const y = 0.42 + row * 0.17 + 0.09 * Math.sin(x * 2.1 + row * 2) + (x > 5 && x < 10 ? -0.12 : 0);
          const flowers = Math.sin(x * 1.3 + row * 1.9) + random(-0.5, 0.5) > 0.55;
          puff(pen, random, x, y, random(0.15, 0.26), flowers ? (random(0, 1) > 0.35 ? pink : white) : bush, 34);
        }
      }
      pen.fillStyle = css(bush.shade);
      pen.fillRect(-11, 1.1, COVERS, BELOW);
    });
    map.wrapS = RepeatWrapping;
    const strip = new PlaneGeometry(halfWidth * 2, TALL * scale).translate(0, horizon + (TALL / 2 - BELOW) * scale, z);
    const uv = strip.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + ((uv.getX(i) - 0.5) * halfWidth * 2) / (COVERS * scale));
    map.anisotropy = 1;
    const object = new Mesh(strip, new MeshBasicMaterial({ map, alphaTest: 0.5 }));
    object.renderOrder = NEAREST_FIRST.hills;
    return { object };
  },
});
