import { MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { dustColor } from './shared/dust.ts';
import { createPuffs } from './shared/puffs.ts';

const ARMS = 3;

/** A little whirlwind on the ground: three arms of dust that spin outwards. */
const dustWhirl: Effect = {
  label: 'Whirl of dust',
  seconds: () => cfg('excitement.effects.whirl.seconds'),
  shownAt: 'ball',
  closeUp: 1.6,
  build({ random, quality }) {
    const each = Math.round(cfg('excitement.effects.whirl.puffsInArm') * (quality === 'low' ? 0.7 : 1));
    const puffs = createPuffs(each * ARMS, { drag: 3.2, rise: 0.5 });
    let power = 1;
    let way = 1;
    return {
      object: puffs.object,
      start({ color, strength }) {
        power = MathUtils.lerp(0.65, 1.1, strength);
        way = random() < 0.5 ? -1 : 1;
        const { speed } = cfg('excitement.effects.whirl');
        const turn = random() * Math.PI;
        puffs.start((i, puff) => {
          const along = Math.floor(i / ARMS) / each;
          const angle = turn + ((i % ARMS) / ARMS) * Math.PI * 2 - way * along * 1.5 + (random() - 0.5) * 0.9;
          // Few of them, big and small and never quite in line, or an arm looks like a caterpillar.
          const fast = speed * power * (1 - along * 0.75) * (0.7 + random() * 0.55);
          puff.speed.set(Math.cos(angle) * fast, 0.2 + along * 1.4, Math.sin(angle) * fast);
          puff.size = (1.1 - along * 0.5) * (0.45 + random() * 0.8);
          dustColor(puff.color, color, 0.14, random);
        });
      },
      draw(age) {
        const { seconds, size, spin } = cfg('excitement.effects.whirl');
        puffs.draw({ age, seconds, size: size * power, whirl: spin * way });
      },
    };
  },
};
export default dustWhirl;
