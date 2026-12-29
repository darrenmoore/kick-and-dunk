import { AdditiveBlending, Color, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Sprite, SpriteMaterial } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { glow } from '../scenery/shared/build.ts';
import { once } from './shared/once.ts';
import { ringPicture } from './shared/rings.ts';
import { createSparks, vivid } from './shared/sparks.ts';

const RINGS = 5;
/** Seconds between one ring and the next. */
const GAP = 0.1;
const GOLD = '#ffc531';
const glowPicture = once(() => glow().map);

/** For a ball through the hoop: golden rings drop out of it one after another, under a fountain of sparks. */
const hoopRings: Effect = {
  label: 'Hoop rings',
  seconds: () => cfg('effects.hoopRings.seconds'),
  shownAt: 'goal',
  closeUp: 2.6,
  build({ random, quality }) {
    const sparks = createSparks(Math.round(cfg('effects.hoopRings.sparks') * (quality === 'low' ? 0.4 : 1)), { drag: 1.4, fall: 11 });
    const light = new Sprite(new SpriteMaterial({ map: glowPicture(), transparent: true, blending: AdditiveBlending, depthWrite: false }));
    // Behind the hoop, so that the ball stays in front of it.
    light.position.set(0, 0, -1.2);
    const rings = Array.from({ length: RINGS }, () => new Mesh(
      new PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ map: ringPicture(), transparent: true, depthWrite: false }),
    ));
    const gold = new Color(GOLD);
    let power = 1;

    return {
      object: new Group().add(light, sparks.object, ...rings),
      start({ color, strength }) {
        power = MathUtils.lerp(0.7, 1, strength);
        const bright = vivid(color);
        light.material.color.copy(gold);
        rings.forEach(({ material }, i) => material.color.copy(i % 2 ? bright : gold));
        const fastest = cfg('effects.hoopRings.sparkSpeed') * power;
        sparks.start((i, speed, ink) => {
          const angle = random() * Math.PI * 2;
          const out = 0.12 + random() * 0.3;
          speed.set(Math.cos(angle) * out, 0.55 + random() * 0.45, Math.sin(angle) * out).multiplyScalar(fastest);
          ink.copy(i % 3 ? gold : bright);
        });
      },
      draw(age) {
        const { seconds, size, drop, sparkSize, glowSize } = cfg('effects.hoopRings');
        const share = age / seconds;
        light.scale.setScalar(glowSize * power * (0.6 + 0.4 * Math.min(1, age / 0.08)));
        light.material.opacity = Math.max(0, 1 - share * 1.6) ** 2;
        rings.forEach((ring, i) => {
          const along = MathUtils.clamp((age - i * GAP) / (seconds - RINGS * GAP), 0, 1);
          ring.visible = along > 0 && along < 1;
          ring.position.y = -drop * along ** 1.5;
          ring.scale.setScalar(size * power * MathUtils.lerp(0.45, 1, 1 - (1 - along) ** 2));
          ring.material.opacity = Math.min(1, (1 - along) * 2);
        });
        sparks.draw({ age, size: sparkSize, brightness: Math.min(1, (1 - share) * 2), sparkle: 0.6 });
      },
    };
  },
};
export default hoopRings;
