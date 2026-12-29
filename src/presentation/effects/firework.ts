import { Color, Group, MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { createSparks, vivid } from './shared/sparks.ts';

const DRAG = 2.4;
/** How far below the burst the rocket sets off, in metres, and how sharply it slows as it gets there. */
const CLIMB = 3;
const ROCKET_DRAG = 9;

/** A rocket goes up and bursts into a ball of falling sparks. 0,0,0 is where it bursts. */
const firework: Effect = {
  label: 'Firework',
  seconds: () => cfg('effects.firework.seconds'),
  shownAt: 'goal',
  closeUp: 3.4,
  build({ random, quality }) {
    const count = Math.round(cfg('effects.firework.sparks') * (quality === 'low' ? 0.45 : 1));
    const sparks = createSparks(count, { drag: DRAG, fall: cfg('effects.firework.fall') });
    const rocket = createSparks(1, { drag: ROCKET_DRAG, fall: 0 });
    rocket.object.position.y = -CLIMB;
    const other = new Color();

    return {
      object: new Group().add(sparks.object, rocket.object),
      start({ color, strength }) {
        const bright = vivid(color);
        const reach = cfg('effects.firework.size') * MathUtils.lerp(0.6, 1, strength);
        other.setHSL(random(), 1, 0.62);
        sparks.start((i, speed, ink) => {
          // Evenly over a ball, so that it is round from wherever it is seen. A smaller one glows inside it.
          const up = 1 - (2 * (i + 0.5)) / count;
          const angle = i * 2.39996 + random() * 0.25;
          const flat = Math.sqrt(1 - up * up);
          const inner = i % 4 === 0;
          speed.set(Math.cos(angle) * flat, up, Math.sin(angle) * flat).multiplyScalar(DRAG * reach * (inner ? 0.5 : 0.92 + random() * 0.16));
          ink.copy(inner ? other : bright);
        });
        rocket.start((_, speed, ink) => {
          speed.set(0, CLIMB * ROCKET_DRAG, 0);
          ink.set('#ffe9b0');
        });
      },
      draw(age) {
        const { seconds, sparkSize, riseSeconds } = cfg('effects.firework');
        const share = (age - riseSeconds) / (seconds - riseSeconds);
        rocket.draw({ age, size: sparkSize * 1.4, brightness: share < 0 ? 0.9 : 0 });
        sparks.draw({ age: age - riseSeconds, size: sparkSize, brightness: Math.min(1, (1 - share) * 1.8), sparkle: share > 0.45 ? 1 : 0 });
      },
    };
  },
};
export default firework;
