import { MathUtils, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';

/** What a burning ball leaves on the ground: a black streak along +X whose edges go on glowing for a while. */
const scorch: Effect = {
  label: 'Scorched ground',
  seconds: () => cfg('effects.scorch.seconds'),
  shownAt: 'ball',
  closeUp: 3,
  build({ random }) {
    const uniforms = { heat: { value: 1 }, cover: { value: 1 }, drawn: { value: 0 }, seed: { value: 0 } };
    const streak = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0), new ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -5,
      vertexShader: `
        varying vec2 at;
        void main() {
          at = vec2(position.x, position.z * 2.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float heat, cover, drawn, seed;
        varying vec2 at;
        float rough(float x) { return sin(x * 31.0 + seed) * 0.5 + sin(x * 71.0 + seed * 3.0) * 0.3 + sin(x * 133.0) * 0.2; }
        void main() {
          // Wide where she hit it, and drawn out to a point.
          float wide = (1.0 - at.x) * smoothstep(0.0, 0.05, at.x) * (0.72 + 0.2 * rough(at.x + step(0.0, at.y) * 0.37));
          float in1 = wide - abs(at.y);
          float solid = smoothstep(0.0, 0.1, in1) * step(at.x, drawn);
          float edge = 1.0 - smoothstep(0.05, 0.3, in1);
          float core = 1.0 - smoothstep(0.0, 0.5, abs(at.y) / max(0.05, wide));
          vec3 ember = mix(vec3(1.0, 0.18, 0.02), vec3(1.0, 0.85, 0.3), heat);
          float glows = clamp(edge * heat * 1.4 + core * max(0.0, heat - 0.45) * 1.8, 0.0, 1.0);
          vec3 color = mix(vec3(0.03, 0.02, 0.04), ember, glows);
          gl_FragColor = vec4(color, solid * cover * mix(0.62, 1.0, glows));
          #include <colorspace_fragment>
        }`,
    }));
    streak.position.y = 0.02;
    streak.renderOrder = -5;
    return {
      object: streak,
      start({ strength }) {
        const { length, width } = cfg('effects.scorch');
        streak.scale.set(length * MathUtils.lerp(0.6, 1, strength), 1, width);
        uniforms.seed.value = random() * 6;
      },
      draw(age) {
        const { seconds, coolSeconds } = cfg('effects.scorch');
        uniforms.heat.value = Math.max(0, 1 - age / coolSeconds);
        uniforms.drawn.value = Math.min(1, age / 0.12);
        uniforms.cover.value = Math.min(1, (seconds - age) / (seconds * 0.5));
      },
    };
  },
};
export default scorch;
