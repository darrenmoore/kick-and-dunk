import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { createPaper } from './shared/paper.ts';

const PARTY = ['#ffd23f', '#45dcff', '#ff3fb4', '#ffffff'];
/** The last ones set off this much later, in seconds. */
const SPREAD_OUT = 1.1;

/** Paper drifting down over the whole pitch, where it lies for a moment. Half of it is in the team's colour. */
const confettiRain: Effect = {
  label: 'Confetti rain',
  seconds: () => cfg('effects.confettiRain.seconds'),
  shownAt: 'goal',
  closeUp: 4,
  build({ random, quality }) {
    const pieces = cfg(quality === 'low' ? 'effects.confettiRain.piecesOnLow' : 'effects.confettiRain.pieces');
    const paper = createPaper(pieces, random);
    const between = (min: number, max: number) => min + random() * (max - min);

    return {
      object: paper.object,
      start({ color, strength }) {
        const { size, across, deep, from, fall } = cfg('effects.confettiRain');
        paper.start((i, piece) => {
          piece.color.set(i % 2 ? color : PARTY[(i >> 1) % PARTY.length] ?? color);
          piece.from.set(between(-0.5, 0.5) * across, from * between(0.9, 1.2), between(-0.5, 0.5) * deep);
          piece.speed.setScalar(0);
          piece.fall = fall * between(0.75, 1.25);
          // Fewer when it is weak, and never none.
          piece.size = i < pieces * Math.max(0.1, strength) ? size * between(0.7, 1.3) : 0;
          piece.wait = random() * SPREAD_OUT;
        });
      },
      draw: (age) => paper.draw(age, cfg('effects.confettiRain.seconds')),
    };
  },
};
export default confettiRain;
