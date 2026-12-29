import { cfg } from '../../../content/config.ts';
import type { Party, Place } from '../party.ts';

/** Heads together and feet outwards, in half a star, so that no face is upside down. `way` is where the feet point, in radians from the camera. */
function lying(way: number): Place {
  const { middle: { x, z }, out } = cfg('ending.parties.starfish');
  return { clip: 'starfish', face: 'fedUp', at: { x: x + Math.sin(way) * out, z: z + Math.cos(way) * out }, turn: way };
}

/** They all flop down on their backs, worn out. Then a shooting star goes by over them, and they cannot stop laughing. Seen from above. */
export default {
  label: 'Flat on their backs',
  ending: 'lost',
  still: true,
  view: () => cfg('ending.parties.starfish'),
  street: () => cfg('ending.parties.starfish.street'),
  get places() {
    const { apart } = cfg('ending.parties.starfish');
    return { mine: lying(0), mates: [lying(apart), lying(-apart), lying(apart * 2), lying(-apart * 2)], others: [] };
  },
  needs: { fireflies: 1, 'dust-puff': 1, 'shooting-star': 1 },
  begin(stage) {
    const { middle: { x, z }, out, wishAfter, laughAfter, starEvery, star } = cfg('ending.parties.starfish');
    stage.effect('fireflies', { x, y: 0, z });
    if (!stage.calm) stage.effect('dust-puff', { x, y: 0.1, z: z + out }, { color: '#ffffff' });
    const everybody = [stage.mine, ...stage.mates];
    stage.in(wishAfter, () => {
      for (const who of everybody) stage.face('shocked', who);
      stage.sound('swish');
      stage.every(starEvery, () => stage.effect('shooting-star', star));
    });
    // One starts, and then it goes round.
    everybody.forEach((who, i) => stage.in(laughAfter + i * 0.3, () => {
      stage.play('giggle', who);
      stage.face('laughing', who);
    }));
    stage.in(laughAfter + 0.3, () => stage.sound('crowd-cheer'));
    // Out of breath for a moment, and off they go again.
    stage.every(7, (time) => {
      if (!time) return;
      everybody.forEach((who, i) => {
        stage.in(i * 0.2, () => { stage.play('starfish', who); stage.face('happy', who); });
        stage.in(2 + i * 0.25, () => { stage.play('giggle', who); stage.face('laughing', who); });
      });
    });
  },
} satisfies Party;
