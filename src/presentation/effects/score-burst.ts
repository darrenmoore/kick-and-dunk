import { AdditiveBlending, Color, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { glow } from '../scenery/shared/build.ts';
import { once } from './shared/once.ts';
import { behindBall } from './shared/behind_ball.ts';
import { createSparks, vivid } from './shared/sparks.ts';

const glowPicture = once(() => glow().map);

/** The bang when the ball goes in: the ground lights up under it, and sparks fly. */
const scoreBurst: Effect = {
  label: 'Score burst',
  seconds: () => cfg('effects.scoreBurst.seconds'),
  shownAt: 'goal',
  closeUp: 3,
  build({ random, quality }) {
    const sparks = createSparks(Math.round(cfg('effects.scoreBurst.sparks') * (quality === 'low' ? 0.4 : 1)), { drag: 3.2, fall: 5 });
    behindBall(sparks.object);
    // Flat on the ground, so that the ball and everybody stay in front of the light.
    const light = new Mesh(
      new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ map: glowPicture(), transparent: true, blending: AdditiveBlending, depthWrite: false }),
    );
    light.position.y = 0.05;
    light.renderOrder = -3;
    const white = new Color('#ffffff');
    const gold = new Color('#ffd23f');
    let power = 1;

    return {
      object: new Group().add(light, sparks.object),
      start({ color, strength }) {
        power = MathUtils.lerp(0.55, 1, strength);
        const bright = vivid(color);
        light.material.color.copy(bright).lerp(white, 0.2);
        const fastest = cfg('effects.scoreBurst.sparkSpeed') * power;
        sparks.start((i, speed, ink) => {
          const angle = random() * Math.PI * 2;
          const up = random();
          speed.set(Math.cos(angle) * Math.sqrt(1 - up * up), up + 0.25, Math.sin(angle) * Math.sqrt(1 - up * up))
            .multiplyScalar(fastest * (0.45 + random() * 0.75));
          ink.copy(i % 2 ? gold : bright);
        });
      },
      draw(age) {
        const { seconds, glowSize, sparkSize } = cfg('effects.scoreBurst');
        const share = age / seconds;
        light.scale.setScalar(glowSize * power * (0.5 + 0.5 * Math.min(1, age / 0.08)));
        light.material.opacity = Math.max(0, 1 - share * 1.5) ** 2;
        sparks.draw({ age, size: sparkSize, brightness: Math.max(0, 1 - share) ** 0.8 });
      },
    };
  },
};
export default scoreBurst;
