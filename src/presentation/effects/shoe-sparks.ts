import { Color, MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { behindBall } from './shared/behind_ball.ts';
import { createSparks, vivid } from './shared/sparks.ts';

/** Sparks that fly off a shoe on the ground, backwards. Whoever it is runs along +X. */
const shoeSparks: Effect = {
  label: 'Sparks at her shoes',
  seconds: () => cfg('excitement.effects.shoeSparks.seconds'),
  shownAt: 'ball',
  closeUp: 1,
  build({ random }) {
    const sparks = createSparks(cfg('excitement.effects.shoeSparks.sparks'), { drag: 3, fall: 9 });
    behindBall(sparks.object);
    // Nearly white, because orange is lost on a wooden floor.
    const hot = new Color('#fff4c2');
    let power = 1;
    return {
      object: sparks.object,
      start({ color, strength }) {
        power = MathUtils.lerp(0.6, 1, strength);
        const fastest = cfg('excitement.effects.shoeSparks.speed') * power;
        const bright = vivid(color);
        sparks.start((i, speed, ink) => {
          const angle = Math.PI + (random() - 0.5) * 1.5;
          const fast = fastest * (0.4 + random() * 0.7);
          speed.set(Math.cos(angle) * fast, 1 + random() * 3, Math.sin(angle) * fast);
          ink.copy(i % 2 ? hot : bright);
        });
      },
      draw(age) {
        const { seconds, size } = cfg('excitement.effects.shoeSparks');
        sparks.draw({ age, size: size * power, brightness: Math.max(0, 1 - (age / seconds) ** 2) });
      },
    };
  },
};
export default shoeSparks;
