import { MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { createPaper } from './shared/paper.ts';

const PARTY = ['#ffd23f', '#45dcff', '#ff3fb4', '#ffffff', '#3ddc84'];

/** Paper shot up in front of the goal, which then flutters down. A third of it is in the team's colour. */
const goalConfetti: Effect = {
  label: 'Goal confetti',
  seconds: () => cfg('effects.goalConfetti.seconds'),
  shownAt: 'goal',
  closeUp: 2.7,
  build({ random, quality }) {
    const paper = createPaper(cfg(quality === 'low' ? 'effects.goalConfetti.piecesOnLow' : 'effects.goalConfetti.pieces'), random);
    const between = (min: number, max: number) => min + random() * (max - min);

    return {
      object: paper.object,
      start({ color, strength }) {
        const { size, upSpeed, spread, fall } = cfg('effects.goalConfetti');
        const power = MathUtils.lerp(0.6, 1, strength);
        paper.start((i, piece) => {
          const way = random() * Math.PI * 2;
          const out = Math.sqrt(random()) * spread * power;
          piece.color.set(i % 3 === 0 ? color : PARTY[Math.floor(random() * PARTY.length)] ?? color);
          piece.from.set(between(-0.3, 0.3), between(0, 0.3), between(-1, 1));
          piece.speed.set(Math.cos(way) * out, between(0.45, 1) * upSpeed * power, Math.sin(way) * out);
          piece.fall = fall * between(0.7, 1.3);
          piece.size = size * between(0.7, 1.3);
        });
      },
      draw: (age) => paper.draw(age, cfg('effects.goalConfetti.seconds')),
    };
  },
};
export default goalConfetti;
