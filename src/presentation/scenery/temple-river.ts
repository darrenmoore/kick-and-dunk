import {
  BufferGeometry, Color, Float32BufferAttribute, Group, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping,
  ShaderMaterial,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { backdrop, farSide, sides } from './shared/backdrop.ts';
import { drawn, ORDER } from './shared/build.ts';
import { BANK, paintBank } from './shared/temples.ts';

const SHARP = 4096;
/** Just above the ground, which carries on underneath. */
const WATER = 0.03;
/** From the fence to the water. */
const QUAY = 0.3;
const CHEER_SECONDS = 7;

/** A river round three sides of the pitch, and golden temples on its far bank, with their lights in the water. */
export default definePiece({
  label: 'River and temples',
  settings: {
    gold: { kind: 'color', label: 'Gold', default: '#f2a93c' },
    roof: { kind: 'color', label: 'Roofs', default: '#e0562c' },
    roofEdge: { kind: 'color', label: 'Edge of the roofs', default: '#1f8a5a' },
    shade: { kind: 'color', label: 'Shadows', default: '#5a2a5c' },
    trees: { kind: 'color', label: 'Trees', default: '#1c2a44' },
    lights: { kind: 'color', label: 'Lamps', default: '#ffa838' },
    water: { kind: 'color', label: 'Water', default: '#0f2a5c' },
    skyLow: { kind: 'color', label: 'Low sky in the water', default: '#c0607a' },
    skyHigh: { kind: 'color', label: 'High sky in the water', default: '#2a4aa8' },
    depth: { kind: 'number', label: 'How far back', default: 0.76, min: 0.4, max: 0.9, step: 0.01 },
  },
  build({ arena, settings, quality }) {
    const { z, scale, halfWidth } = backdrop(arena, settings.depth);
    const low = quality === 'low';
    const dots = low ? SHARP / 2 : SHARP;
    const map = drawn(dots, Math.round((dots * BANK.height) / BANK.width), (pen) => {
      const size = pen.canvas.width / BANK.width;
      pen.setTransform(size, 0, 0, -size, pen.canvas.width / 2, pen.canvas.height);
      paintBank(pen, settings);
    });
    map.wrapS = RepeatWrapping;
    // It faces us, so looking more than once for each dot only costs time.
    map.anisotropy = 1;
    map.magFilter = LinearFilter;
    const wide = (BANK.width / 100) * scale;
    const tall = (BANK.height / 100) * scale;

    const shine = { value: 1 };
    const bank = new PlaneGeometry(halfWidth * 2, tall).translate(0, tall / 2, z);
    const uv = bank.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, ((uv.getX(i) - 0.5) * halfWidth * 2) / wide + 0.5);
    const lit = new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    lit.onBeforeCompile = (shader) => {
      shader.uniforms.shine = shine;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float shine;')
        // Only what is already bright gets brighter, so that lamps flare up and trees stay dark.
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 1.0 + (shine - 1.0) * diffuseColor.r;');
    };
    const town = new Mesh(bank, lit);
    town.renderOrder = ORDER.behindFence - 4;

    const fence = farSide(arena);
    const side = Math.max(...sides(arena).map(({ x }) => x)) + QUAY;
    const reach = Math.max(halfWidth, side + 1);
    const near = arena.pitch.width / 2 + 4;
    const position: number[] = [];
    for (const [x0, x1, z0, z1] of [[-reach, reach, z - 0.5, fence - QUAY], [-reach, -side, fence - QUAY, near], [side, reach, fence - QUAY, near]] as const) {
      for (const [x, at] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]] as const) position.push(x, WATER, at);
    }
    const surface = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3));
    const time = { value: 0 };
    const river = new Mesh(surface, new ShaderMaterial({
      uniforms: {
        map: { value: map }, time, shine,
        water: { value: new Color(settings.water) },
        skyLow: { value: new Color(settings.skyLow) },
        skyHigh: { value: new Color(settings.skyHigh) },
        lamp: { value: new Color(settings.lights) },
        bankZ: { value: z },
        across: { value: wide },
        tall: { value: tall },
        edge: { value: [side, fence - QUAY] },
      },
      vertexShader: `
        varying vec3 at;
        void main() {
          at = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      // What the water shows is the picture of the bank, looked up where the line of sight goes after it bounces.
      fragmentShader: `
        uniform sampler2D map;
        uniform vec3 water, skyLow, skyHigh, lamp;
        uniform float time, bankZ, across, tall, shine;
        uniform vec2 edge;
        varying vec3 at;
        void main() {
          float away = (cameraPosition.z - bankZ) / (cameraPosition.z - at.z);
          float up = cameraPosition.y * (away - 1.0);
          // Long flat waves, which look closer together further away.
          float far = at.z * 5.5;
          float wave = sin(far * 1.9 + at.x * 0.7 + time * 1.1) + sin(far * 3.7 - at.x * 1.1 - time * 1.7) * 0.6
            + sin(far * 7.3 + at.x * 2.3 + time * 2.3) * 0.35;
          float small = sin(far * 5.0 + at.x * 5.0 + time * 1.3) * sin(at.x * 3.1 - far * 2.0 - time * 0.9);
          float x = cameraPosition.x + (at.x - cameraPosition.x) * away + wave * 0.03 * (1.0 + up);
          float y = up * 1.75 + wave * 0.05;
          vec4 bank = texture2D(map, vec2(x / across + 0.5, clamp(y / tall, 0.004, 0.99)), 1.6);
          vec3 sky = mix(skyLow, skyHigh, smoothstep(0.15, 3.0, y));
          vec3 color = mix(water, sky, clamp(0.42 + 0.13 * wave, 0.0, 1.0));
          color = mix(color, bank.rgb * shine * 0.92, bank.a * smoothstep(tall, tall * 0.8, y) * (0.7 - 0.12 * wave));
          float glint = smoothstep(0.62, 0.95, small) * smoothstep(3.5, 0.3, y);
          color += lamp * glint * 0.4 * shine;
          color += vec3(0.55, 0.65, 0.9) * smoothstep(1.55, 1.95, wave) * 0.10;
          float shore = min(max(abs(at.x) - edge.x, edge.y - at.z), 1.2);
          color *= 0.5 + 0.5 * smoothstep(0.0, 0.55, shore);
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    // Before the ground, so that the ground underneath is never worked out.
    river.renderOrder = ORDER.ground - 1;

    let cheer = 0;
    return {
      object: new Group().add(town, river),
      update(seconds) {
        time.value += seconds;
        cheer = Math.max(0, cheer - seconds / CHEER_SECONDS);
        shine.value = 1 + 0.03 * Math.sin(time.value * 1.3) + cheer * 0.38;
      },
      onScore: () => void (cheer = 1),
    };
  },
});
