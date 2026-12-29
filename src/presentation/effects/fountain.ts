import { Color, MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { createSparks, vivid } from './shared/sparks.ts';

/** A jet of sparks straight up out of the ground, as at the edge of a stage. */
const fountain: Effect = {
  label: 'Spark fountain',
  seconds: () => cfg('effects.fountain.seconds'),
  shownAt: 'goal',
  closeUp: 2.6,
  build({ random, quality }) {
    const sparks = createSparks(Math.round(cfg('effects.fountain.sparks') * (quality === 'low' ? 0.4 : 1)), { drag: 1.2, fall: 15 });
    const white = new Color('#fff3c4');

    return {
      object: sparks.object,
      start({ color, strength }) {
        const bright = vivid(color);
        const fastest = cfg('effects.fountain.sparkSpeed') * MathUtils.lerp(0.65, 1, strength);
        sparks.start((i, speed, ink) => {
          const angle = random() * Math.PI * 2;
          const out = random() * 0.24;
          // From slow to fast, so that it is a column all the way up and not a puff.
          speed.set(Math.cos(angle) * out, 0.35 + 0.65 * Math.sqrt(random()), Math.sin(angle) * out).multiplyScalar(fastest);
          ink.copy(i % 3 ? bright : white);
        });
      },
      draw(age) {
        const { seconds, sparkSize } = cfg('effects.fountain');
        sparks.draw({ age, size: sparkSize, brightness: Math.min(1, (1 - age / seconds) * 1.6), sparkle: 0.5 });
      },
    };
  },
};
export default fountain;
