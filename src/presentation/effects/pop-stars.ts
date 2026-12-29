import { Color, Group, MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { dustColor } from './shared/dust.ts';
import { createPuffs } from './shared/puffs.ts';
import { vivid } from './shared/sparks.ts';

const GOLD = new Color('#ffd23f');
const WHITE = new Color('#ffffff');

/** A small puff with comic-book stars hopping out of it. Whoever it was runs along +X. */
const popStars: Effect = {
  label: 'Stars at her feet',
  seconds: () => cfg('excitement.effects.stars.seconds'),
  shownAt: 'ball',
  closeUp: 1.6,
  build({ random, quality }) {
    const count = Math.round(cfg('excitement.effects.stars.stars') * (quality === 'low' ? 0.6 : 1));
    const stars = createPuffs(count, { shape: 'star', drag: 3.4, rise: -0.5 });
    const dust = createPuffs(6, { drag: 6, rise: 0.15 });
    let power = 1;
    return {
      object: new Group().add(dust.object, stars.object),
      start({ color, strength }) {
        power = MathUtils.lerp(0.65, 1.1, strength);
        const { speed } = cfg('excitement.effects.stars');
        stars.start((i, puff) => {
          // Mostly backwards, and none where she is going.
          const angle = Math.PI + ((i + 0.5 + (random() - 0.5) * 0.6) / count - 0.5) * 4.2;
          const fast = speed * power * (0.65 + random() * 0.5);
          puff.speed.set(Math.cos(angle) * fast, 2.2 + random() * 2.2, Math.sin(angle) * fast);
          puff.size = 0.6 + random() * 0.6;
          puff.late = (i % 4) * 0.025;
          puff.lean = (random() - 0.5) * 2.4;
          puff.color.copy(i % 3 === 0 ? WHITE : i % 3 === 1 ? GOLD : vivid(color));
        });
        dust.start((_, puff) => {
          const angle = Math.PI + (random() - 0.5) * 3;
          puff.speed.set(Math.cos(angle) * 3.5 * power, 0.3, Math.sin(angle) * 3.5 * power);
          puff.size = 0.5 + random() * 0.4;
          dustColor(puff.color, color, 0, random);
        });
      },
      draw(age) {
        const { seconds, size } = cfg('excitement.effects.stars');
        stars.draw({ age, seconds, size: size * power });
        dust.draw({ age, seconds: seconds * 0.6, size: cfg('excitement.effects.poof.size') * power });
      },
    };
  },
};
export default popStars;
