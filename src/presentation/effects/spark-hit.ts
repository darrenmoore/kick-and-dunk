import { Color, MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { behindBall } from './shared/behind_ball.ts';
import { createSparks, vivid } from './shared/sparks.ts';

const DRAG = 5;

/** Sparks off something hard: the fence, a post or the rim. */
const sparkHit: Effect = {
  label: 'Spark hit',
  seconds: () => cfg('effects.sparkHit.seconds'),
  shownAt: 'ball',
  closeUp: 1,
  build({ random }) {
    const sparks = createSparks(cfg('effects.sparkHit.sparks'), { drag: DRAG, fall: 12 });
    behindBall(sparks.object);
    const gold = new Color('#ffcf4a');
    let power = 1;
    return {
      object: sparks.object,
      start({ color, strength }) {
        power = MathUtils.lerp(0.4, 1, strength);
        const fastest = cfg('effects.sparkHit.sparkSpeed') * power * DRAG * 0.4;
        const bright = vivid(color);
        sparks.start((i, speed, ink) => {
          speed.set(random() - 0.5, random() * 0.8 - 0.1, random() - 0.5).normalize().multiplyScalar(fastest * (0.4 + random() * 0.8));
          ink.copy(bright).lerp(gold, i % 3 ? 0.8 : 0.2);
        });
      },
      draw(age) {
        const { seconds, sparkSize } = cfg('effects.sparkHit');
        sparks.draw({ age, size: sparkSize * power, brightness: Math.max(0, 1 - age / seconds) });
      },
    };
  },
};
export default sparkHit;
