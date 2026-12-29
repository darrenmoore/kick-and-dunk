import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { fanPlaces } from './shared/fan_places.ts';
import { createPeople } from './shared/people.ts';

/** Fans in the team's shirts who run on from both sides and jump round whoever stands on 0,0,0, in a wave. */
const fans: Effect = {
  label: 'Fans run on',
  seconds: () => cfg('ending.effects.fans.seconds'),
  shownAt: 'goal',
  closeUp: 3,
  build({ random, quality }) {
    const count = cfg(quality === 'low' ? 'ending.effects.fans.manyOnLow' : 'ending.effects.fans.many');
    const people = createPeople(count, random);
    const own = fanPlaces(count, cfg('ending.effects.fans'), random)
      .map((place) => ({ ...place, late: random() * 0.9, beat: random() * 0.12, from: (Math.sign(place.x) || 1) * (7 + random() * 2) }));
    return {
      object: people.object,
      start({ color }) {
        people.dress([color, color, '#ffffff', '#ffc531']);
      },
      draw(age) {
        const { runSeconds, hop, beatSeconds, wave } = cfg('ending.effects.fans');
        const calm = isCalm();
        own.forEach(({ x, z, late, size, beat, from }, i) => {
          const come = calm ? 1 : Math.min(1, Math.max(0, (age - late) / runSeconds));
          const there = 1 - (1 - come) ** 2;
          const nowX = from + (x - from) * there;
          // A wave that goes from one side to the other.
          const t = age / beatSeconds + beat - x * wave;
          const up = Math.abs(Math.sin(t * Math.PI)) * (calm ? 0.35 : 1);
          const turn = come < 1 ? -Math.sign(from) * 1.1 : Math.atan2(-x, 6) * 0.7;
          people.put(i, nowX, up * hop, z, come > 0 ? size : 0, turn, come < 1 ? Math.sin(age * 16 + i) * 0.14 : Math.sin(t * Math.PI) * 0.08, 0.93 + up * 0.12);
        });
        people.placed();
      },
    };
  },
};
export default fans;
