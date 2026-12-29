import { AdditiveBlending, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { cfg } from '../content/config.ts';
import type { Quality } from './arena/piece.ts';

const BIG = 60;

/**
 * A wet floor: everything drawn once more upside down, small and smeared, and added to the ground as light. It costs
 * a second drawing of the scene, which is fine for a few posing players and too much for a match.
 */
export function createShine(quality: Quality, wet = 1) {
  const share = cfg('showcase.shine.sharpness')[quality];
  const shine = new Reflector(new PlaneGeometry(BIG, BIG), {
    textureWidth: Math.round(1280 * share),
    textureHeight: Math.round(720 * share),
    multisample: 0,
    shader: {
      name: 'Shine',
      uniforms: {
        // Reflector fills in these three, and will not work without them.
        color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
        strength: { value: 0 }, blur: { value: new Vector2() },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 seen;
        varying vec3 ground;
        varying vec3 toEye;
        void main() {
          seen = textureMatrix * vec4(position, 1.0);
          vec4 world = modelMatrix * vec4(position, 1.0);
          ground = world.xyz;
          toEye = cameraPosition - world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float strength;
        uniform vec2 blur;
        varying vec4 seen;
        varying vec3 ground;
        varying vec3 toEye;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float patchy(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec2 at = seen.xy / seen.w;
          float wet = 0.55 + 0.45 * patchy(ground.xz * vec2(1.1, 0.7)) + 0.12 * patchy(ground.xz * vec2(9.0, 2.5));
          vec3 light = vec3(0.0);
          float total = 0.0;
          // Smeared mostly up and down, as lights are on a wet street.
          float start = hash(gl_FragCoord.xy) - 0.5;
          for (int i = -4; i <= 4; i++) {
            float n = (float(i) + start) / 4.0;
            float weight = 1.0 - abs(n) * 0.7;
            vec2 off = vec2(n * n * n * blur.x, n * blur.y);
            light += texture2D(tDiffuse, at + off).rgb * weight;
            total += weight;
          }
          light /= total;
          // Low down, a floor is a better mirror.
          float glancing = 1.0 - normalize(toEye).y;
          // Bright things show in a dark floor and dim ones hardly do.
          float bright = max(light.r, max(light.g, light.b));
          gl_FragColor = vec4(light * (0.05 + bright * 1.15) * strength * wet * glancing * glancing, 1.0);
          #include <colorspace_fragment>
        }`,
    },
  });
  shine.rotation.x = -Math.PI / 2;
  // Just over the lines, which are painted on.
  shine.position.y = 0.012;
  const material = shine.material;
  if (material instanceof ShaderMaterial) {
    material.transparent = true;
    material.depthWrite = false;
    material.blending = AdditiveBlending;
    const { strength, blur } = material.uniforms;
    if (strength) strength.value = cfg('showcase.shine.strength') * wet;
    blur?.value.set(cfg('showcase.shine.blur') * 0.15, cfg('showcase.shine.blur'));
  }
  return shine;
}
