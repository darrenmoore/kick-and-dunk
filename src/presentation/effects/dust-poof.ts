import { MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { dustColor } from './shared/dust.ts';
import { createPuffs } from './shared/puffs.ts';

/** A cloud of dust that shoes throw up behind them. Whoever it was runs along +X. */
const dustPoof: Effect = {
  label: 'Poof!',
  seconds: () => cfg('excitement.effects.poof.seconds'),
  shownAt: 'ball',
  closeUp: 1.4,
  build({ random, quality }) {
    const count = cfg('excitement.effects.poof.puffs') * (quality === 'low' ? 0.6 : 1);
    const puffs = createPuffs(Math.round(count), { drag: 5.5, rise: 0.25 });
    let power = 1;
    return {
      object: puffs.object,
      start({ color, strength }) {
        power = MathUtils.lerp(0.65, 1.1, strength);
        const { speed: fastest } = cfg('excitement.effects.poof');
        puffs.start((i, puff) => {
          // A fan of a third of a circle, backwards.
          const angle = Math.PI + (random() - 0.5) * 2.3;
          const fast = fastest * power * (0.35 + random() * 0.75);
          puff.speed.set(Math.cos(angle) * fast, 0.4 + random() * 1.5, Math.sin(angle) * fast * 0.8);
          puff.from.set(-random() * 0.2, 0.05, (random() - 0.5) * 0.45);
          puff.size = 0.5 + random() * 0.65;
          puff.late = (i % 3) * 0.03;
          dustColor(puff.color, color, 0.14, random);
        });
      },
      draw(age) {
        const { seconds, size } = cfg('excitement.effects.poof');
        puffs.draw({ age, seconds, size: size * power });
      },
    };
  },
};
export default dustPoof;
