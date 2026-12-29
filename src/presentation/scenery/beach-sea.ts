import { BufferGeometry, Color, Float32BufferAttribute, Mesh, ShaderMaterial, Vector2 } from 'three';
import { definePiece } from '../arena/piece.ts';
import { backdrop, farSide, sides } from './shared/backdrop.ts';
import { PROMENADE, SHORE } from './shared/bay.ts';
import { ORDER } from './shared/build.ts';

/** Just above the ground, which carries on underneath. */
const LIFT = 0.03;
const CHEER_SECONDS = 6;

/** A wavy promenade behind the fence, then a curved beach, then a turquoise sea whose waves keep rolling in. */
export default definePiece({
  label: 'Beach and sea',
  settings: {
    deep: { kind: 'color', label: 'Deep water', default: '#0a8fd6' },
    shallow: { kind: 'color', label: 'Shallow water', default: '#2fd8cc' },
    foam: { kind: 'color', label: 'Foam', default: '#ffffff' },
    sand: { kind: 'color', label: 'Sand', default: '#ffdc96' },
    wet: { kind: 'color', label: 'Wet sand', default: '#d8a062' },
    stoneOne: { kind: 'color', label: 'Light stones', default: '#fff2da' },
    stoneTwo: { kind: 'color', label: 'Dark stones', default: '#6f637a' },
    sun: { kind: 'color', label: 'Sun on the water', default: '#fff0a8' },
    sunAcross: { kind: 'number', label: 'Sun left or right', default: -7, min: -12, max: 12, step: 0.5 },
    speed: { kind: 'number', label: 'Speed of the waves', default: 1, min: 0, max: 3, step: 0.1 },
    depth: { kind: 'number', label: 'How far back', default: 0.9, min: 0.6, max: 0.94, step: 0.01 },
  },
  build({ arena, settings }) {
    const { z, halfWidth } = backdrop(arena, settings.depth);
    const fence = farSide(arena);
    const side = Math.max(...sides(arena).map(({ x }) => x));
    const reach = Math.max(halfWidth, side + 1);
    const near = arena.pitch.width / 2 + 6;
    const position: number[] = [];
    for (const [x0, x1, z0, z1] of [[-reach, reach, z - 0.4, fence], [-reach, -side, fence, near], [side, reach, fence, near]] as const) {
      for (const [x, at] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]] as const) position.push(x, LIFT, at);
    }
    const time = { value: 0 };
    const cheer = { value: 0 };
    const inks = Object.fromEntries((['deep', 'shallow', 'foam', 'sand', 'wet', 'stoneOne', 'stoneTwo', 'sun'] as const)
      .map((name) => [name, { value: new Color(settings[name]) }]));
    const object = new Mesh(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)), new ShaderMaterial({
      uniforms: { ...inks, time, cheer, sunAcross: { value: settings.sunAcross }, edge: { value: new Vector2(side, fence) }, bankZ: { value: z } },
      vertexShader: `
        varying vec3 at;
        void main() {
          at = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 deep, shallow, foam, sand, wet, stoneOne, stoneTwo, sun;
        uniform float time, cheer, sunAcross, bankZ;
        uniform vec2 edge;
        varying vec3 at;
        float speck(vec2 p) { return fract(sin(dot(floor(p), vec2(12.99, 78.23))) * 43758.5); }
        void main() {
          float back = edge.y - at.z;
          float walk = max(back, abs(at.x) - edge.x);
          vec3 color;
          if (walk < ${PROMENADE.toFixed(2)}) {
            // Black and white stones laid in waves.
            // Beside the ends of the pitch they run along the boards too.
            float along = abs(at.x) - edge.x > back ? at.z : at.x;
            // There they are larger and paler, because they are seen from the side and next to a goal.
            float beside = along == at.z ? 1.0 : 0.0;
            float band = (walk + 0.2 * (1.0 + beside) * sin(along * (5.2 - 2.6 * beside))) / (0.44 + 0.44 * beside);
            float soft = fwidth(band) + 0.02;
            float dark = smoothstep(0.25 - soft, 0.25 + soft, abs(fract(band) - 0.5));
            color = mix(mix(stoneOne, stoneTwo, 0.22 * beside), stoneTwo, dark * (1.0 - 0.3 * beside)) * (0.95 + 0.07 * speck(at.xz * 14.0));
            float kerb = smoothstep(${(PROMENADE - 0.13).toFixed(2)}, ${(PROMENADE - 0.1).toFixed(2)}, walk);
            color = mix(color, stoneOne * 1.02, kerb);
          } else {
            float t = smoothstep(${SHORE.from.toFixed(1)}, ${SHORE.to.toFixed(1)}, abs(at.x));
            float ragged = 0.05 * sin(at.x * 2.3 + 1.0) + 0.03 * sin(at.x * 5.7);
            float into = back - (${SHORE.middle.toFixed(2)} + ${SHORE.ends.toFixed(2)} * t) + ragged;
            // The last of each wave slides up the sand and back.
            float swash = 0.15 * sin(time * 0.85 + at.x * 0.35) + 0.05 * sin(time * 1.4 - at.x * 0.9) + 0.12 * cheer;
            float depth = into + swash;
            // Seen from this low, what is far away is squeezed together, so waves are longer there.
            float ripple = sin(at.x * 3.1 + at.z * 9.0 + time * 1.2) * sin(at.x * 1.3 - at.z * 14.0 - time * 0.9);
            if (depth < 0.0) {
              float grain = speck(at.xz * 26.0);
              color = sand * (0.95 + 0.08 * grain);
              color *= 1.0 - 0.07 * smoothstep(0.3, 0.9, sin(at.z * 11.0 + sin(at.x * 1.8) * 1.6));
              color = mix(color, wet, smoothstep(-0.34, -0.06, into - 0.14) * 0.75);
              color = mix(color, foam, smoothstep(-0.03, -0.005, depth) * 0.8);
            } else {
              color = mix(shallow * 1.12 + vec3(0.12, 0.1, 0.02), shallow, smoothstep(0.0, 0.45, depth));
              color = mix(color, deep, smoothstep(0.3, 1.6, depth));
              color *= 1.0 + 0.06 * ripple;
              // Rolling waves: a bright front, and lace left behind it.
              float phase = depth / 0.62 + time * 0.23 + 0.2 * sin(at.x * 0.55) + 0.06 * sin(at.x * 2.9 + time * 0.3);
              float roll = fract(phase);
              float whole = floor(phase);
              float gaps = 0.55 + 0.45 * sin(at.x * (0.7 + 0.3 * mod(whole, 3.0)) + whole * 2.4 + time * 0.12);
              float breaking = (1.0 - smoothstep(0.8, 1.6, depth)) * gaps + 0.25 * gaps;
              float front = smoothstep(0.0, 0.05, roll) * (1.0 - smoothstep(0.1, 0.26, roll));
              float lace = (1.0 - smoothstep(0.12, 0.75, roll)) * smoothstep(0.05, 0.55, sin(at.x * 13.0 + ripple * 2.0) * sin(at.z * 37.0 + at.x * 5.0 + time) + 0.25);
              color = mix(color, deep * 0.9, smoothstep(0.86, 1.0, roll) * 0.35 * breaking);
              color = mix(color, foam, clamp(front * breaking * 1.15 + lace * breaking * 0.55, 0.0, 1.0));
              color = mix(color, foam, (1.0 - smoothstep(0.02, 0.09, depth)) * 0.9);
              // Sunlight in a path under the sun, and a glint here and there everywhere.
              float away = (cameraPosition.z - bankZ) / (cameraPosition.z - at.z);
              float path = exp(-pow((at.x * away - sunAcross) / 2.4, 2.0));
              float glint = smoothstep(0.55, 0.95, sin(at.x * 7.0 + time * 1.6 + 2.0 * sin(at.z * 5.0)) * sin(at.z * 23.0 - time * 1.3 + 1.7 * sin(at.x * 2.3)));
              color += sun * (path * (0.14 + 0.7 * glint) + 0.13 * glint) * smoothstep(0.3, 1.0, depth) * (1.0 + 0.8 * cheer);
              color += sun * vec3(0.5, 0.34, 0.1) * smoothstep(1.0, 2.2, depth) * path;
            }
          }
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    // Before the ground, so that the ground underneath is never worked out.
    object.renderOrder = ORDER.ground - 1;
    return {
      object,
      update(seconds) {
        time.value += seconds * settings.speed;
        cheer.value = Math.max(0, cheer.value - seconds / CHEER_SECONDS);
      },
      onScore: () => void (cheer.value = 1),
    };
  },
});
