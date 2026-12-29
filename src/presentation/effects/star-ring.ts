import { Color, Mesh, PlaneGeometry, ShaderMaterial, MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { vivid } from './shared/sparks.ts';

/** A ring of light on the ground with rays flying out of it, for something really good. It lies under everybody. */
const starRing: Effect = {
  label: 'Ring with rays',
  seconds: () => cfg('excitement.effects.starRing.seconds'),
  shownAt: 'ball',
  closeUp: 2,
  build({ random }) {
    const uniforms = {
      share: { value: 0 }, turn: { value: 0 }, cover: { value: 0 }, ink: { value: new Color() }, gold: { value: new Color('#ffd23f') },
    };
    const ring = new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      // From far away the grass would show through it in stripes.
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -10,
      vertexShader: `
        varying vec2 at;
        void main() {
          at = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float share, turn, cover;
        uniform vec3 ink, gold;
        varying vec2 at;
        void main() {
          float out1 = length(at);
          float open = 1.0 - pow(1.0 - share, 3.0);
          float radius = 0.2 + 0.5 * open;
          float thin = 0.055 * (1.0 - share * 0.7);
          float line = 1.0 - smoothstep(thin * 0.6, thin, abs(out1 - radius));
          float spill = exp(-abs(out1 - radius) * 14.0) * 0.45;
          // Sixteen rays, long and short in turns.
          float slice = atan(at.y, at.x) / 6.28319 * 16.0 + turn;
          float side = abs(fract(slice) - 0.5) * 2.0;
          float even = mod(floor(slice), 2.0);
          float from = radius + 0.05 + share * 0.05;
          float to = from + mix(0.12, 0.26, even) * (1.0 - share * 0.4);
          float along = (out1 - from) / (to - from);
          float ray = step(0.0, along) * step(along, 1.0) * (1.0 - smoothstep(0.32, 0.4, side + along * 0.3));
          vec3 color = mix(mix(ink, gold, even), vec3(1.0), line * 0.55);
          gl_FragColor = vec4(color, cover * max(max(line, ray), spill) * (1.0 - smoothstep(0.95, 1.0, out1)));
          #include <colorspace_fragment>
        }`,
    }));
    ring.position.y = 0.035;
    // Before the marks under the players and the ball, or it would paint over them.
    ring.renderOrder = -3;
    let power = 1;
    return {
      object: ring,
      start({ color, strength }) {
        power = MathUtils.lerp(0.7, 1, strength);
        uniforms.ink.value.copy(vivid(color));
        uniforms.turn.value = random();
      },
      draw(age) {
        const { seconds, size } = cfg('excitement.effects.starRing');
        const share = age / seconds;
        ring.scale.setScalar(size * power);
        uniforms.share.value = share;
        uniforms.cover.value = Math.min(1, (1 - share) * 2);
      },
    };
  },
};
export default starRing;
