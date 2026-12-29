import { BufferAttribute, BufferGeometry, Group, MathUtils, Points, ShaderMaterial } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { pictureDots } from './shared/pictures.ts';
import { createSparks } from './shared/sparks.ts';

const MOST = 900;
const CLIMB = 3.4, ROCKET_DRAG = 7;

/** A firework that bursts into a picture: a star, a heart, a crown, a ball, a shirt number or a team's animal. 0,0,0 is its middle. */
const skyPicture: Effect = {
  label: 'Picture in the sky',
  seconds: () => cfg('ending.effects.skyPicture.seconds'),
  shownAt: 'goal',
  closeUp: 3.4,
  build({ random, quality }) {
    const way = new BufferAttribute(new Float32Array(MOST * 3), 3);
    const ink = new BufferAttribute(new Float32Array(MOST * 3), 3);
    const own = new BufferAttribute(new Float32Array(Array.from({ length: MOST }, () => random())), 1);
    const geometry = new BufferGeometry().setAttribute('position', way).setAttribute('ink', ink).setAttribute('own', own);
    const uniforms = {
      open: { value: 0 }, fallen: { value: 0 }, size: { value: 0 }, cover: { value: 0 }, time: { value: 0 }, dotsHigh: { value: 1 }, across: { value: 1 },
    };
    const dots = new Points(geometry, new ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float open, fallen, size, cover, time, dotsHigh, across;
        attribute vec3 ink;
        attribute float own;
        varying vec4 light;
        void main() {
          vec3 at = position * across * open;
          // Each hangs a little loose, and they let go one after another.
          at.xy += 0.012 * across * vec2(sin(time * 3.0 + own * 40.0), cos(time * 2.6 + own * 70.0));
          float drop = max(0.0, fallen - own * 0.35);
          at.y -= drop * drop * 2.6;
          float glitter = 0.88 + 0.12 * sin(time * 7.0 + own * 60.0);
          light = vec4(mix(ink, vec3(1.0), 0.25 * (1.0 - open)), cover * glitter * (1.0 - smoothstep(0.2, 1.0, fallen + own * 0.3)));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
          gl_PointSize = size * length(modelMatrix[0].xyz) * dotsHigh * projectionMatrix[1][1] / gl_Position.w;
        }`,
      fragmentShader: `
        varying vec4 light;
        void main() {
          float out1 = length(gl_PointCoord - 0.5) * 2.0;
          float core = smoothstep(0.66, 0.5, out1);
          float halo = smoothstep(1.0, 0.3, out1) * 0.3;
          gl_FragColor = vec4(mix(light.rgb, vec3(1.0), core * 0.18), light.a * max(core, halo));
          #include <colorspace_fragment>
        }`,
    }));
    dots.frustumCulled = false;
    dots.onBeforeRender = (renderer) => void (uniforms.dotsHigh.value = renderer.domElement.height / 2);
    const rocket = createSparks(1, { drag: ROCKET_DRAG, fall: 0 });
    rocket.object.position.y = -CLIMB;
    const ring = createSparks(40, { drag: 2.6, fall: 1.2 });
    let power = 1;
    const apart = quality === 'low' ? 5.6 : 4.6;

    return {
      object: new Group().add(dots, rocket.object, ring.object),
      start({ color, strength, picture = 'star' }) {
        power = MathUtils.lerp(0.7, 1, strength);
        const found = pictureDots(picture, color, apart).slice(0, MOST);
        found.forEach(({ x, y, color: own }, i) => {
          way.setXYZ(i, x, y, 0);
          ink.setXYZ(i, own.r, own.g, own.b);
        });
        way.needsUpdate = ink.needsUpdate = true;
        geometry.setDrawRange(0, found.length);
        rocket.start((_, speed, light) => {
          speed.set(0, CLIMB * ROCKET_DRAG, 0);
          light.set('#ffe9b0');
        });
        ring.start((i, speed, light) => {
          const around = (i / 40) * Math.PI * 2;
          speed.set(Math.cos(around), Math.sin(around), 0).multiplyScalar(2.6 * 1.9 * power);
          light.set(i % 2 ? '#ffffff' : '#ffe27a');
        });
      },
      draw(age) {
        const { seconds, size, dotSize, riseSeconds, openSeconds, fallSeconds } = cfg('ending.effects.skyPicture');
        const since = age - riseSeconds;
        rocket.draw({ age, size: 0.32, brightness: since < 0 ? 0.9 : 0 });
        ring.draw({ age: since, size: 0.16, brightness: isCalm() ? 0 : Math.max(0, 1 - since / 0.8) });
        dots.visible = since >= 0;
        uniforms.open.value = 1 - (1 - MathUtils.clamp(since / openSeconds, 0, 1)) ** 3;
        uniforms.fallen.value = Math.max(0, 1 - (seconds - age) / fallSeconds);
        uniforms.size.value = dotSize * power * (quality === 'low' ? 1.25 : 1);
        uniforms.cover.value = Math.min(1, since * 6);
        uniforms.time.value = isCalm() ? 0 : age;
        uniforms.across.value = size * power;
      },
    };
  },
};
export default skyPicture;
