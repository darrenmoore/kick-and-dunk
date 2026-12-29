import { MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { dustColor } from './shared/dust.ts';
import { createPuffs } from './shared/puffs.ts';

/** Dust that races out in a ring, as if something heavy had landed. */
const dustRing: Effect = {
  label: 'Ring of dust',
  seconds: () => cfg('excitement.effects.dustRing.seconds'),
  shownAt: 'ball',
  closeUp: 1.6,
  build({ random, quality }) {
    const count = Math.round(cfg('excitement.effects.dustRing.puffs') * (quality === 'low' ? 0.6 : 1));
    const puffs = createPuffs(count, { drag: 6, rise: 0.12 });
    let power = 1;
    return {
      object: puffs.object,
      start({ color, strength }) {
        power = MathUtils.lerp(0.65, 1.1, strength);
        const { speed } = cfg('excitement.effects.dustRing');
        const turn = random() * Math.PI;
        puffs.start((i, puff) => {
          const angle = turn + ((i + random() * 0.5) / count) * Math.PI * 2;
          const fast = speed * power * (0.9 + random() * 0.2);
          puff.speed.set(Math.cos(angle) * fast, 0.15 + random() * 0.3, Math.sin(angle) * fast);
          puff.size = 0.65 + (i % 3) * 0.2;
          dustColor(puff.color, color, 0.14, random);
        });
      },
      draw(age) {
        const { seconds, size } = cfg('excitement.effects.dustRing');
        puffs.draw({ age, seconds, size: size * power });
      },
    };
  },
};
export default dustRing;
