import { BufferAttribute, BufferGeometry, Group, Points, ShaderMaterial } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { createSparks } from './shared/sparks.ts';

const DOTS = 90;

/** A star that sails past with a long tail, and bursts into a few sparks at the end. 0,0,0 is the middle of its way, from left to right. */
const shootingStar: Effect = {
  label: 'Shooting star',
  seconds: () => cfg('ending.effects.shootingStar.seconds'),
  shownAt: 'goal',
  closeUp: 3,
  build({ random }) {
    const geometry = new BufferGeometry()
      .setAttribute('position', new BufferAttribute(new Float32Array(DOTS * 3), 3))
      .setAttribute('own', new BufferAttribute(new Float32Array(Array.from({ length: DOTS }, (_, i) => i / (DOTS - 1))), 1))
      .setAttribute('loose', new BufferAttribute(new Float32Array(Array.from({ length: DOTS }, () => random() - 0.5)), 1));
    const uniforms = { gone: { value: 0 }, across: { value: 0 }, away: { value: 0 }, tail: { value: 0 }, size: { value: 0 }, cover: { value: 0 }, dotsHigh: { value: 1 } };
    const star = new Points(geometry, new ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float gone, across, away, tail, size, cover, dotsHigh;
        attribute float own, loose;
        varying vec4 light;
        void main() {
          // Each dot of the tail is where the front was a moment ago.
          float share = max(0.0, gone - own * tail);
          vec3 at = vec3((share - 0.5) * across, loose * own * 0.35, (share - 0.5) * away + sin(share * 3.14) * -0.5 + loose * own * 0.3);
          vec3 ink = own < 0.12 ? vec3(1.0, 0.98, 0.85) : mix(vec3(1.0, 0.78, 0.25), vec3(0.35, 0.65, 1.0), own);
          light = vec4(ink, cover * step(own * tail, gone) * pow(1.0 - own, 1.4));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
          gl_PointSize = size * mix(1.0, 0.25, sqrt(own)) * dotsHigh * projectionMatrix[1][1] / gl_Position.w;
        }`,
      fragmentShader: `
        varying vec4 light;
        void main() {
          float out1 = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(light.rgb, light.a * (smoothstep(0.5, 0.2, out1) + 0.3 * smoothstep(1.0, 0.0, out1)));
          #include <colorspace_fragment>
        }`,
    }));
    star.frustumCulled = false;
    star.onBeforeRender = (renderer) => void (uniforms.dotsHigh.value = renderer.domElement.height / 2);
    const burst = createSparks(26, { drag: 3, fall: 0.8 });
    return {
      object: new Group().add(star, burst.object),
      start() {
        burst.start((i, speed, ink) => {
          const around = random() * Math.PI * 2;
          speed.set(Math.cos(around), 0.3 + random() * 0.6, Math.sin(around)).multiplyScalar(1.5 + random() * 2.5);
          ink.set(i % 3 ? '#ffe27a' : '#a8e8ff');
        });
      },
      draw(age) {
        const { flySeconds, across, away, tail, size } = cfg('ending.effects.shootingStar');
        // Slower when it should be calm, and without the burst.
        const fly = flySeconds * (isCalm() ? 1.6 : 1);
        const share = age / fly;
        uniforms.gone.value = Math.min(1 + tail, share);
        uniforms.across.value = across;
        uniforms.away.value = away;
        uniforms.tail.value = tail;
        uniforms.size.value = size;
        uniforms.cover.value = Math.min(1, age * 6) * Math.max(0, Math.min(1, (1 + tail - share) / tail));
        burst.object.position.set(across / 2, 0, away / 2);
        const since = age - fly;
        burst.draw({ age: since, size: 0.17, brightness: isCalm() ? 0 : Math.max(0, 1 - since / 0.9) });
      },
    };
  },
};
export default shootingStar;
