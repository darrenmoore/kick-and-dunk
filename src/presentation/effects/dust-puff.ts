import { Color, MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { createSparks } from './shared/sparks.ts';

/** A puff of dust off the ground: a tackle, a tumble, a keeper landing. */
const dustPuff: Effect = {
  label: 'Dust puff',
  seconds: () => cfg('effects.dustPuff.seconds'),
  shownAt: 'ball',
  closeUp: 1,
  build({ random }) {
    // Falling upwards a little, as dust does.
    const dust = createSparks(cfg('effects.dustPuff.puffs'), { drag: 6, fall: -1.5 });
    const pale = new Color('#efe3cf');
    let power = 1;
    return {
      object: dust.object,
      start({ strength }) {
        power = MathUtils.lerp(0.6, 1, strength);
        const fastest = cfg('effects.dustPuff.speed') * power;
        dust.start((_, speed, ink) => {
          const angle = random() * Math.PI * 2;
          speed.set(Math.cos(angle), 0.15 + random() * 0.35, Math.sin(angle)).multiplyScalar(fastest * (0.5 + random() * 0.5));
          ink.copy(pale);
        });
      },
      draw(age) {
        const { seconds, size, cover } = cfg('effects.dustPuff');
        const share = age / seconds;
        dust.draw({ age, size: size * power * (0.5 + share * 0.7), brightness: cover * (1 - share) });
      },
    };
  },
};
export default dustPuff;
