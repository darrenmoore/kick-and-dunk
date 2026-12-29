import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';

/** A dance floor of glowing tiles whose colours melt into each other in time, and soft spots of light going round. 0,0,0 is the middle. */
const discoFloor: Effect = {
  label: 'Disco floor',
  seconds: () => cfg('ending.effects.discoFloor.seconds'),
  shownAt: 'goal',
  closeUp: 3,
  build() {
    const uniforms = { time: { value: 0 }, grown: { value: 0 }, tile: { value: 1 }, reach: { value: 1 }, brightness: { value: 1 } };
    const floor = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
      // It lies so close to the court that the graphics card could not tell which is in front, and it went on and off in stripes.
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -10,
      vertexShader: `
        varying vec2 at;
        void main() {
          at = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float time, grown, tile, reach, brightness;
        varying vec2 at;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        vec3 party(float n) { return clamp(abs(fract(n + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
        void main() {
          vec2 cell = floor(at / tile);
          vec2 inside = fract(at / tile);
          // Each tile goes slowly from one colour to the next, never on and off.
          float beat = time * 0.5 + hash(cell) * 3.0;
          float step1 = floor(beat), melt = smoothstep(0.55, 1.0, fract(beat));
          float one = floor(hash(cell + step1) * 5.0) / 5.0, two = floor(hash(cell + step1 + 1.0) * 5.0) / 5.0;
          vec3 ink = mix(party(one + 0.08), party(two + 0.08), melt);
          float shine = 0.35 + 0.65 * mix(hash(cell * 1.7 + step1), hash(cell * 1.7 + step1 + 1.0), melt);
          // Further away the gaps are thinner than a dot, so they fade out instead of flickering.
          vec2 thin = fwidth(at / tile);
          vec2 gap = smoothstep(0.03 - thin, 0.07 + thin, inside) * smoothstep(0.03 - thin, 0.07 + thin, 1.0 - inside);
          float edge = 0.75 + 0.25 * length(inside - 0.5);
          float far = length(at * vec2(0.8, 1.0));
          float there = smoothstep(far, far + 1.5, grown * (reach + 2.0)) * smoothstep(reach, reach * 0.55, far);
          // Spots from the mirror ball.
          float around = atan(at.y, at.x) + time * 0.25;
          vec2 grid = vec2(around * 5.1, far * 1.3 - 0.4);
          vec2 spot = fract(grid) - 0.5;
          float dot1 = smoothstep(0.26, 0.12, length(spot * vec2(max(0.4, far * 0.25), 1.0))) * step(0.45, hash(floor(grid)));
          gl_FragColor = vec4(ink * shine * edge * gap.x * gap.y * brightness * there + vec3(1.0, 0.95, 1.0) * dot1 * 0.35 * smoothstep(9.0, 2.0, far) * grown, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    floor.position.y = 0.03;
    floor.renderOrder = -3;
    return {
      object: floor,
      start() {},
      draw(age) {
        const { tile, reach, brightness, beatSeconds } = cfg('ending.effects.discoFloor');
        const calm = isCalm();
        uniforms.time.value = (age / beatSeconds) * (calm ? 0.25 : 1);
        uniforms.grown.value = calm ? 1 : Math.min(1, age / 1.6);
        uniforms.tile.value = tile;
        uniforms.reach.value = reach;
        uniforms.brightness.value = brightness;
      },
    };
  },
};
export default discoFloor;
