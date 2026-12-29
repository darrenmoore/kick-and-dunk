import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { toon } from '../scenery/shared/build.ts';
import { BALLOONS, balloon } from './shared/balloon.ts';
import { createMany } from './shared/many.ts';

/** Metres under and over the picture where they turn round. */
const BELOW = 1.5;

/** Balloons rising past everybody, on and on. 0,0,0 is the ground in the middle. Every fourth is in the team's colour. */
const balloons: Effect = {
  label: 'Balloons',
  seconds: () => cfg('ending.effects.balloons.seconds'),
  shownAt: 'goal',
  closeUp: 4,
  build({ random, quality }) {
    const count = cfg(quality === 'low' ? 'ending.effects.balloons.manyOnLow' : 'ending.effects.balloons.many');
    const many = createMany(balloon(0.9), toon(), count, { line: 1.05 });
    const own = Array.from({ length: count }, (_, i) => {
      const { across, near, far, size } = cfg('ending.effects.balloons');
      // Shared out over the width, so that there is never a hole.
      const share = (i + random()) / count;
      const z = far + (near - far) * random();
      return { x: (((share * 7) % 1) - 0.5) * across, z, from: random(), size: size * (0.75 + random() * 0.5), fast: 0.75 + random() * 0.5, sway: random() * 6.3 };
    });
    return {
      object: many.object,
      start({ color }) {
        own.forEach((_, i) => many.tint(i, i % 4 ? BALLOONS[i % BALLOONS.length] ?? color : color));
      },
      draw(age) {
        const { speed, high, keepClear } = cfg('ending.effects.balloons');
        const still = isCalm() ? 0.45 : 1;
        own.forEach(({ x, z, from, size, fast, sway }, i) => {
          // The first of them start low, so that they come up from the ground and are not simply there.
          const risen = age * speed * fast * still - from * high * 0.8;
          const y = risen < 0 ? -BELOW : (risen % (high + BELOW)) - BELOW;
          const side = Math.sin(age * 0.7 * still + sway) * 0.22;
          // Never between her and the camera.
          const clear = z > keepClear.z && Math.abs(x) < keepClear.x ? Math.sign(x || 1) * (keepClear.x + Math.abs(x)) : x;
          many.put(i, clear + side, y, z, risen < 0 ? 0 : size, { z: Math.cos(age * 0.7 * still + sway) * -0.14 });
        });
        many.placed();
      },
    };
  },
};
export default balloons;
