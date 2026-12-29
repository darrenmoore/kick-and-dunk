import {
  Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, RepeatWrapping, RGFormat, ShaderMaterial,
  SphereGeometry, Vector2,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { backdrop } from './shared/backdrop.ts';
import { joined, ORDER, repeatable } from './shared/build.ts';

const RADIUS = 400;
const WIDTH = 1024;
const HEIGHT = 256;
/** How many metres beside the fence one picture of clouds covers. It has to fit a whole number of times. */
const CLOUDS_COVER = 24;

// Always the same, and slow to work out, so kept for the next time an arena is built.
let pixels: Uint8Array<ArrayBuffer> | undefined;

/** Clouds in red and stars in green. It joins up with itself left to right, so it can drift for ever. */
function cloudsAndStars(): Uint8Array<ArrayBuffer> {
  const random = repeatable(7);
  const data = new Uint8Array(WIDTH * HEIGHT * 2);
  const clouds = new Float32Array(WIDTH * HEIGHT);
  // Wide and shallow, so the clouds come out as long streaks.
  for (const [across, up, weight] of [[5, 15, 0.5], [11, 31, 0.27], [23, 60, 0.14], [47, 100, 0.09]] as const) {
    const grid = Array.from({ length: across * (up + 2) }, () => random(0, 1));
    const at = (x: number, y: number) => grid[y * across + (x % across)] ?? 0;
    const smooth = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < HEIGHT; y++) {
      const gy = (y / HEIGHT) * up;
      const j = Math.floor(gy);
      const fy = smooth(gy - j);
      for (let x = 0; x < WIDTH; x++) {
        const gx = (x / WIDTH) * across;
        const i = Math.floor(gx);
        const fx = smooth(gx - i);
        const low = at(i, j) * (1 - fx) + at(i + 1, j) * fx;
        const high = at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx;
        clouds[y * WIDTH + x] = (clouds[y * WIDTH + x] ?? 0) + (low * (1 - fy) + high * fy) * weight;
      }
    }
  }
  const least = clouds.reduce((a, b) => Math.min(a, b));
  const most = clouds.reduce((a, b) => Math.max(a, b));
  clouds.forEach((amount, i) => (data[i * 2] = ((amount - least) / (most - least)) * 255));
  for (let n = 0; n < 260; n++) {
    const i = Math.floor(random(0, WIDTH * HEIGHT)) * 2 + 1;
    data[i] = random(90, 255);
  }
  return data;
}

function skyPicture(): DataTexture {
  pixels ??= cloudsAndStars();
  const texture = new DataTexture(pixels, WIDTH, HEIGHT, RGFormat);
  texture.wrapS = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export default definePiece({
  label: 'Sky',
  settings: {
    top: { kind: 'color', label: 'High up', default: '#7a44ac' },
    middle: { kind: 'color', label: 'In between', default: '#f0708c' },
    bottom: { kind: 'color', label: 'Low down', default: '#ffa040' },
    clouds: { kind: 'color', label: 'Clouds', default: '#7c3f9e' },
    cloudiness: { kind: 'number', label: 'How cloudy', default: 0.6, min: 0, max: 1, step: 0.05 },
    sun: { kind: 'color', label: 'Sun or moon', default: '#ffd23e' },
    sunSize: { kind: 'number', label: 'Sun size', default: 1.5, min: 0, max: 3, step: 0.1 },
    sunAcross: { kind: 'number', label: 'Sun left or right', default: 0.1, min: -1, max: 1, step: 0.05 },
    sunHeight: { kind: 'number', label: 'Sun height', default: 0.3, min: -0.5, max: 3, step: 0.05 },
    stars: { kind: 'switch', label: 'Stars', default: false },
    raise: { kind: 'number', label: 'Colours higher up, in metres', default: 0, min: 0, max: 4, step: 0.05 },
  },
  build({ arena, settings }) {
    const { camera } = arena;
    const { z, horizon, scale, halfWidth } = backdrop(arena, 0.96);
    const forward = camera.distance - z;
    const down = Math.atan2(camera.height - horizon, forward);
    // Angles that look one metre high beside the fence.
    const metre = scale / Math.hypot(forward, camera.height - horizon);
    const material = new ShaderMaterial({
      side: DoubleSide,
      uniforms: {
        map: { value: skyPicture() },
        top: { value: new Color(settings.top) },
        middle: { value: new Color(settings.middle) },
        bottom: { value: new Color(settings.bottom) },
        clouds: { value: new Color(settings.clouds) },
        cloudiness: { value: settings.cloudiness },
        sun: { value: new Color(settings.sun) },
        sunSize: { value: settings.sunSize * 0.5 },
        sunAt: { value: new Vector2((settings.sunAcross * halfWidth * 0.75) / scale, settings.sunHeight) },
        stars: { value: settings.stars ? 1 : 0 },
        raise: { value: settings.raise },
        down: { value: down },
        metre: { value: metre },
        turns: { value: Math.round((Math.PI * 2) / metre / CLOUDS_COVER) / (Math.PI * 2) },
        drift: { value: 0 },
      },
      vertexShader: `
        varying vec3 from;
        void main() {
          from = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D map;
        uniform vec3 top, middle, bottom, clouds, sun;
        uniform vec2 sunAt;
        uniform float cloudiness, sunSize, stars, raise, down, metre, turns, drift;
        varying vec3 from;
        void main() {
          vec3 ray = normalize(from);
          // Across and up from the horizon, in metres beside the fence.
          vec2 at = vec2(atan(ray.x, -ray.z), asin(ray.y) + down) / metre;
          float up = clamp((at.y - raise) / 2.1, 0.0, 1.0);
          vec3 color = mix(bottom, middle, smoothstep(0.06, 0.5, up));
          color = mix(color, top, smoothstep(0.3, 1.0, up));

          float away = length(at - sunAt);
          float warm = sunSize * exp(-away / (2.2 * sunSize + 0.01));
          color += sun * warm * 0.55;

          vec2 cell = vec2(atan(ray.x, -ray.z) * turns, clamp(at.y / 7.0, 0.0, 0.99));
          // The usual way to choose a blur level goes wrong at the seam behind the camera.
          vec2 dx = vec2(dFdx(ray.x) * turns, dFdx(at.y) / 7.0);
          vec2 dy = vec2(dFdy(ray.x) * turns, dFdy(at.y) / 7.0);
          float edge = mix(0.85, 0.3, cloudiness);
          float thick = textureGrad(map, cell + vec2(drift, 0.0), dx, dy).r;
          float below = textureGrad(map, cell + vec2(drift, -0.013), dx, dy).r;
          float painted = 1.0 - smoothstep(0.6, 0.95, cell.y);
          float cloud = smoothstep(edge, edge + 0.07, thick) * smoothstep(0.0, 0.07, up) * painted;
          float lit = clamp((thick - below) * 9.0, 0.0, 1.0);
          vec3 puff = mix(clouds, mix(bottom, middle, clamp(up * 2.2, 0.0, 1.0)) * 1.08, lit * 0.75);
          puff = mix(puff, clouds * 0.82, smoothstep(edge + 0.09, edge + 0.13, thick) * 0.6);

          float star = textureGrad(map, cell, dx, dy).g;
          color += stars * painted * smoothstep(0.1, 0.5, star) * smoothstep(0.15, 0.5, up);
          float soft = max(fwidth(away), 0.001);
          float disc = 1.0 - smoothstep(sunSize - soft, sunSize + soft, away);
          vec3 face = mix(sun, sun + vec3(0.1, 0.12, 0.05), smoothstep(-sunSize, sunSize, at.y - sunAt.y));
          color = mix(color, face, disc);
          color = mix(color, puff, cloud * mix(0.9, 0.45, disc));
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    // The ground would show above the horizon, so a wall of the same sky stands in front of the far part of it.
    const wall = new PlaneGeometry(halfWidth * 2, camera.height).translate(0, horizon - camera.height / 2, -forward);
    const object = new Mesh(joined([new SphereGeometry(RADIUS, 48, 24), wall]), material);
    object.position.set(0, camera.height, camera.distance);
    object.renderOrder = ORDER.sky;
    object.frustumCulled = false;
    const drift = material.uniforms.drift;
    return { object, update: (seconds) => void (drift && (drift.value += seconds * 0.0006)) };
  },
});
