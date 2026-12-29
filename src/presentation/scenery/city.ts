import {
  BufferGeometry, Color, Float32BufferAttribute, Mesh, RepeatWrapping, ShaderMaterial,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { backdrop } from './shared/backdrop.ts';
import { css, drawn, mix, repeatable } from './shared/build.ts';

const CELLS = 16;
/** A window with its gap, in metres beside the fence. */
const WINDOW = 0.062;

function windows(color: string, lit: number) {
  const random = repeatable(3);
  const texture = drawn(CELLS * 16, CELLS * 16, (pen) => {
    pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height);
    const inks = [color, color, css(mix(color, '#ffffff', 0.5)), css(mix(color, '#8fd0ff', 0.75))];
    for (let y = 0; y < CELLS; y++) {
      for (let x = 0; x < CELLS; x++) {
        const on = random(0, 1) < lit;
        pen.globalAlpha = on ? random(0.65, 1) : 0.1;
        pen.fillStyle = inks[Math.floor(random(0, inks.length))] ?? color;
        pen.fillRect(x * 16 + 3, y * 16 + 3, 10, 9);
      }
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

export default definePiece({
  label: 'City',
  settings: {
    buildings: { kind: 'color', label: 'Buildings', default: '#5b3a92' },
    haze: { kind: 'color', label: 'Mist', default: '#d0609a' },
    windows: { kind: 'color', label: 'Windows', default: '#ffc27a' },
    lit: { kind: 'number', label: 'Windows lit', default: 0.45, min: 0, max: 1, step: 0.05 },
    height: { kind: 'number', label: 'Height', default: 1, min: 0.3, max: 3, step: 0.1 },
  },
  build({ arena, settings, quality }) {
    const random = repeatable(11);
    const position: number[] = [];
    const color: number[] = [];
    const uv: number[] = [];
    const lit: number[] = [];

    function depth(near: number, tint: Color, mist: Color, tallest: number, gap: number) {
      const { z, horizon, scale, halfWidth } = backdrop(arena, near);
      // x and y are metres beside the fence, from the middle and from the horizon.
      function wall(x0: number, x1: number, y0: number, y1: number, ink: Color, windowed: boolean) {
        const u = Math.floor(random(0, CELLS));
        const across = Math.max(1, Math.round((x1 - x0) / WINDOW));
        for (const [cx, cy] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
          const y = cy ? y1 : y0;
          position.push((cx ? x1 : x0) * scale, horizon + y * scale, z);
          const { r, g, b } = mist.clone().lerp(ink, Math.min(1, Math.max(0, (y + 0.15) / (tallest * 0.7))));
          color.push(r, g, b);
          uv.push((u + cx * across) / CELLS, (u + y / WINDOW) / CELLS);
          lit.push(windowed ? 1 : 0);
        }
      }
      function block(x: number, width: number, y0: number, y1: number) {
        // Lit on the side towards the middle, where the sun is.
        const corner = x + width * (x < 0 ? 0.7 : 0.3);
        const bright = mix(css(tint), '#ffffff', 0.09);
        const dark = tint.clone().multiplyScalar(0.72);
        wall(x, corner, y0, y1, x < 0 ? dark : bright, true);
        wall(corner, x + width, y0, y1, x < 0 ? bright : dark, true);
      }
      const reach = halfWidth / scale;
      for (let x = -reach; x < reach;) {
        const width = random(0.28, 0.62);
        const tall = random(0, 1);
        const height = settings.height * tallest * (0.22 + 0.78 * tall ** 2.6);
        block(x, width, -1.2, height);
        if (tall > 0.55) {
          block(x + width * 0.2, width * 0.6, height, height * 1.12);
          if (tall > 0.8) wall(x + width * 0.48, x + width * 0.53, height * 1.12, height * 1.12 + 0.25, tint, false);
        }
        x += width + random(0, gap);
      }
    }
    const far = mix(settings.buildings, settings.haze, 0.5);
    if (quality === 'high') depth(0.92, far, new Color(settings.haze), 1.15, 0.12);
    depth(0.87, new Color(settings.buildings), mix(settings.haze, settings.buildings, 0.45), 1.45, 0.9);

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.setAttribute('lit', new Float32BufferAttribute(lit, 1));
    const object = new Mesh(geometry, new ShaderMaterial({
      vertexColors: true,
      uniforms: { map: { value: windows(settings.windows, settings.lit) } },
      vertexShader: `
        attribute float lit;
        varying vec3 wall;
        varying vec3 place;
        void main() {
          wall = color;
          place = vec3(uv, lit);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D map;
        varying vec3 wall;
        varying vec3 place;
        void main() {
          vec4 light = texture2D(map, place.xy);
          gl_FragColor = vec4(mix(wall, light.rgb, light.a * place.z), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    return { object };
  },
});
