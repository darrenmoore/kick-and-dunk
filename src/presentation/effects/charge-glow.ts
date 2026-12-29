import {
  AdditiveBlending, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial,
} from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { glow } from '../scenery/shared/build.ts';
import { behindBall } from './shared/behind_ball.ts';
import { once } from './shared/once.ts';
import { ringPicture } from './shared/rings.ts';
import { vivid } from './shared/sparks.ts';

const RINGS = 4;
const glowPicture = once(() => glow().map);

/** Something big is coming: rings of light are drawn in to her feet, the ground lights up, and sparks stream upwards all round her. */
const chargeGlow: Effect = {
  label: 'Charging up',
  seconds: () => cfg('effects.chargeGlow.seconds'),
  shownAt: 'ball',
  closeUp: 1.8,
  build({ random, quality }) {
    const rings = Array.from({ length: RINGS }, () => {
      const ring = new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: ringPicture(), transparent: true, depthWrite: false }));
      ring.position.y = 0.04;
      ring.renderOrder = -3;
      return ring;
    });
    const light = new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: glowPicture(), transparent: true, blending: AdditiveBlending, depthWrite: false }));
    light.position.y = 0.03;
    light.renderOrder = -4;

    // Thin flames of light. They stand up and face the camera, which never turns while the ball is in play.
    const count = Math.round(cfg('effects.chargeGlow.wisps') * (quality === 'low' ? 0.5 : 1));
    const sheet = new PlaneGeometry(1, 1);
    const geometry = new InstancedBufferGeometry().setIndex(sheet.index).setAttribute('position', sheet.getAttribute('position'));
    geometry.instanceCount = count;
    const wisps = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    geometry.setAttribute('wisp', wisps);
    const uniforms = { age: { value: 0 }, cover: { value: 0 }, ink: { value: new Color() }, gold: { value: new Color('#ffd23f') } };
    const streams = behindBall(new Mesh(geometry, new ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float age;
        attribute vec4 wisp;
        varying vec2 at;
        varying float share, kind;
        void main() {
          // Angle, how far out, when it begins, how long it is.
          share = fract(age * 1.7 + wisp.z);
          float turn = wisp.x + age * 3.0;
          float out1 = wisp.y * (1.0 - share * 0.35);
          vec3 place = vec3(cos(turn) * out1, 0.05 + share * 1.9, sin(turn) * out1);
          place.y += position.y * wisp.w;
          place.x += position.x * 0.075;
          at = position.xy + 0.5;
          kind = step(0.5, fract(wisp.z * 7.0));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
        }`,
      fragmentShader: `
        uniform float cover;
        uniform vec3 ink, gold;
        varying vec2 at;
        varying float share, kind;
        void main() {
          float thin = 1.0 - abs(at.x - 0.5) * 2.0;
          float solid = smoothstep(0.0, 0.55, thin) * smoothstep(0.0, 0.25, at.y) * (1.0 - at.y * 0.55) * sin(share * 3.14159);
          gl_FragColor = vec4(mix(mix(ink, gold, kind), vec3(1.0), thin * thin * 0.5), solid * cover);
          #include <colorspace_fragment>
        }`,
    })));
    streams.frustumCulled = false;
    let power = 1;

    return {
      object: new Group().add(light, ...rings, streams),
      start({ color, strength }) {
        power = MathUtils.lerp(0.7, 1, strength);
        const bright = vivid(color);
        uniforms.ink.value.copy(bright);
        light.material.color.copy(bright).lerp(uniforms.gold.value, 0.5);
        rings.forEach(({ material }, i) => material.color.copy(i % 2 ? uniforms.gold.value : bright));
        for (let i = 0; i < count; i++) wisps.setXYZW(i, ((i + random()) / count) * Math.PI * 2, 0.45 + random() * 0.5, random(), 0.35 + random() * 0.5);
        wisps.needsUpdate = true;
      },
      draw(age) {
        const { seconds, size } = cfg('effects.chargeGlow');
        const share = MathUtils.clamp(age / seconds, 0, 1);
        const gone = MathUtils.smoothstep(share, 0.86, 1);
        rings.forEach((ring, i) => {
          // One after another, and quicker towards the end.
          const along = (share * 2.6 + i / RINGS) % 1;
          ring.scale.setScalar(MathUtils.lerp(size, 0.45, along ** 0.8) * power);
          ring.material.opacity = Math.sin(along * Math.PI) * Math.min(1, share * 8) * (1 - gone) * 0.95;
        });
        light.scale.setScalar((1 + share * 1.1) * power);
        light.material.opacity = Math.min(1, 0.35 + share) * (1 - gone);
        uniforms.age.value = age;
        uniforms.cover.value = Math.min(1, 0.45 + share) * (1 - gone) * power;
      },
    };
  },
};
export default chargeGlow;
