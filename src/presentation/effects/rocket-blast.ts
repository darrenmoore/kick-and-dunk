import { Color, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { behindBall } from './shared/behind_ball.ts';
import { ringPicture } from './shared/rings.ts';
import { createSparks, vivid } from './shared/sparks.ts';

const RINGS = 3;

/** A ball that breaks the sound barrier along +X: rings of air stand up behind it one after another, and sparks are torn along. */
const rocketBlast: Effect = {
  label: 'Rocket blast',
  seconds: () => cfg('effects.rocketBlast.seconds'),
  shownAt: 'ball',
  closeUp: 2.4,
  build({ random, quality }) {
    const rings = Array.from({ length: RINGS }, () => {
      const ring = behindBall(new Mesh(new PlaneGeometry(2, 2).rotateY(Math.PI / 2), new MeshBasicMaterial({ map: ringPicture(), side: DoubleSide })));
      return ring;
    });
    const sparks = createSparks(Math.round(cfg('effects.rocketBlast.sparks') * (quality === 'low' ? 0.4 : 1)), { drag: 3.4, fall: 6 });
    behindBall(sparks.object);
    const [gold, hot] = [new Color('#ffc531'), new Color('#ff7a1a')];
    let power = 1;
    return {
      object: new Group().add(...rings, sparks.object),
      start({ color, strength }) {
        power = MathUtils.lerp(0.65, 1, strength);
        const bright = vivid(color);
        rings.forEach(({ material }, i) => material.color.copy([gold, bright, new Color('#ffffff')][i % 3] ?? gold));
        const fastest = cfg('effects.rocketBlast.sparkSpeed') * power;
        sparks.start((i, speed, ink) => {
          const angle = random() * Math.PI * 2;
          const out = random() * 0.55;
          speed.set(0.35 + random() * 0.9, Math.sin(angle) * out + 0.12, Math.cos(angle) * out).multiplyScalar(fastest);
          ink.copy([gold, hot, bright][i % 3] ?? gold);
        });
      },
      draw(age) {
        const { seconds, size, sparkSize } = cfg('effects.rocketBlast');
        rings.forEach((ring, i) => {
          const share = MathUtils.clamp((age - i * 0.045) / (seconds - RINGS * 0.045), 0, 1);
          const open = 1 - (1 - share) ** 3;
          ring.visible = share > 0 && share < 1;
          ring.position.x = 0.25 + i * 1.15 + open * 0.3;
          ring.scale.setScalar(size * power * (1 - i * 0.2) * MathUtils.lerp(0.25, 1, open));
          ring.material.opacity = (1 - share) ** 1.3;
        });
        sparks.draw({ age, size: sparkSize, brightness: Math.max(0, 1 - age / seconds) ** 0.8 });
      },
    };
  },
};
export default rocketBlast;
