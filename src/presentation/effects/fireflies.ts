import { BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';

const INKS = ['#ffe27a', '#ffd0f0', '#a8e8ff', '#ffffff'];

/** Little warm lights that come out of the ground and drift about. Quiet, for a quiet moment. 0,0,0 is the ground in the middle. */
const fireflies: Effect = {
  label: 'Fireflies',
  seconds: () => cfg('ending.effects.fireflies.seconds'),
  shownAt: 'goal',
  closeUp: 3,
  build({ random, quality }) {
    const count = cfg(quality === 'low' ? 'ending.effects.fireflies.manyOnLow' : 'ending.effects.fireflies.many');
    const { across, deep, high } = cfg('ending.effects.fireflies');
    const at = new Float32Array(count * 3);
    const own = new Float32Array(count);
    const ink = new Float32Array(count * 3);
    const color = new Color();
    for (let i = 0; i < count; i++) {
      at.set([(random() - 0.5) * across, 0.15 + random() ** 1.5 * high, (random() - 0.5) * deep], i * 3);
      own[i] = random();
      color.set(INKS[i % INKS.length] ?? '#ffffff').toArray(ink, i * 3);
    }
    const uniforms = { time: { value: 0 }, cover: { value: 0 }, size: { value: 0 }, dotsHigh: { value: 1 } };
    const object = new Points(
      new BufferGeometry().setAttribute('position', new BufferAttribute(at, 3)).setAttribute('own', new BufferAttribute(own, 1)).setAttribute('ink', new BufferAttribute(ink, 3)),
      new ShaderMaterial({
        uniforms, transparent: true, depthWrite: false,
        vertexShader: `
          uniform float time, cover, size, dotsHigh;
          attribute float own;
          attribute vec3 ink;
          varying vec4 light;
          void main() {
            float turn = own * 40.0;
            vec3 here = position + vec3(sin(time * 0.35 + turn), sin(time * 0.5 + turn * 1.7) * 0.4, cos(time * 0.3 + turn * 2.3)) * 0.45;
            // They come one after another, and each glows and dims in its own time.
            float there = smoothstep(own * 2.5, own * 2.5 + 1.2, cover);
            light = vec4(ink, there * (0.45 + 0.55 * sin(time * (0.6 + own) + turn)));
            gl_Position = projectionMatrix * modelViewMatrix * vec4(here, 1.0);
            gl_PointSize = size * (0.6 + own) * dotsHigh * projectionMatrix[1][1] / gl_Position.w;
          }`,
        fragmentShader: `
          varying vec4 light;
          void main() {
            float out1 = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(mix(light.rgb, vec3(1.0), smoothstep(0.3, 0.0, out1)), max(0.0, light.a) * (smoothstep(0.32, 0.12, out1) + 0.35 * smoothstep(1.0, 0.0, out1)));
            #include <colorspace_fragment>
          }`,
      }),
    );
    object.frustumCulled = false;
    object.onBeforeRender = (renderer) => void (uniforms.dotsHigh.value = renderer.domElement.height / 2);
    return {
      object,
      start() {},
      draw(age) {
        uniforms.time.value = age * (isCalm() ? 0.4 : 1);
        uniforms.cover.value = age;
        uniforms.size.value = cfg('ending.effects.fireflies.size');
      },
    };
  },
};
export default fireflies;
