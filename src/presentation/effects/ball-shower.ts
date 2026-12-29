import { Group, MathUtils, SphereGeometry } from 'three';
import { cfg } from '../../content/config.ts';
import type { Random } from '../../core/random.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { footballPicture } from '../match/football.ts';
import { ballMaterial } from './shared/ball_material.ts';
import { basketballPicture } from './shared/basketball.ts';
import { createMany } from './shared/many.ts';

/** How high something is that fell from `high` and has bounced, `t` seconds after it was let go. */
export function bounced(t: number, high: number, gravity: number, keeps: number): number {
  const falls = Math.sqrt((2 * high) / gravity);
  if (t < falls) return high - (gravity * t * t) / 2;
  let since = t - falls;
  let up = gravity * falls * keeps;
  for (let i = 0; i < 7; i++) {
    const lasts = (2 * up) / gravity;
    if (since < lasts) return up * since - (gravity * since * since) / 2;
    since -= lasts;
    up *= keeps;
  }
  return 0;
}

interface Drop { x: number; z: number; wait: number; high: number; away: number; aside: number; spin: number; size: number }

function drops(count: number, random: Random): Drop[] {
  const { across, near, far, every, keepClear } = cfg('ending.effects.ballShower');
  return Array.from({ length: count }, (_, i) => {
    const z = far + (near - far) * random();
    const wide = (((i * 0.618) % 1) - 0.5) * across;
    // Not in front of her face.
    const x = z > keepClear.z ? Math.sign(wide || 1) * (keepClear.x + Math.abs(wide) * 0.7) : wide;
    return {
      x, z, wait: ((i + random()) / count) * every, high: 5.5 + random() * 3,
      // Outwards, so that they do not all end up at her feet.
      away: (Math.sign(x || 1) * 0.35 + (random() - 0.5) * 0.7), aside: (random() - 0.7) * 0.8, spin: (random() - 0.5) * 9, size: 0.85 + random() * 0.3,
    };
  });
}

/** Footballs and basketballs that rain down, bounce and roll away, on and on. 0,0,0 is the ground in the middle. */
const ballShower: Effect = {
  label: 'Shower of balls',
  seconds: () => cfg('ending.effects.ballShower.seconds'),
  shownAt: 'goal',
  closeUp: 4,
  build({ random, quality }) {
    const count = Math.round(cfg(quality === 'low' ? 'ending.effects.ballShower.manyOnLow' : 'ending.effects.ballShower.many') / 2);
    const ball = () => new SphereGeometry(1, 14, 10);
    const kinds = [footballPicture(), basketballPicture()].map((map) => ({ many: createMany(ball(), ballMaterial(map), count, { shadows: true }), own: drops(count, random) }));
    return {
      object: new Group().add(...kinds.map(({ many }) => many.object)),
      start() {},
      draw(age) {
        const { radius, gravity, keeps, every, footballs } = cfg('ending.effects.ballShower');
        const calm = isCalm();
        kinds.forEach(({ many, own }, kind) => {
          own.forEach(({ x, z, wait, high, away, aside, spin, size }, i) => {
            const since = age - wait;
            // Each comes back as another one when its time is over.
            const t = since < 0 ? -1 : since % every;
            const r = radius * size * (kind ? 1.12 : footballs);
            if (t < 0 || (calm && i % 2)) return many.put(i, 0, -5, 0, 0);
            const nowX = x + away * t;
            const nowZ = z + aside * t;
            const gone = MathUtils.clamp((every - t) / 0.5, 0, 1);
            many.put(i, nowX, r + bounced(t, high, gravity, keeps), nowZ, r * gone, { x: spin * t * 0.6, z: (-away * t) / r + spin });
          });
          many.placed();
        });
      },
    };
  },
};
export default ballShower;
