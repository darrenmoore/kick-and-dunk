import { cfg } from '../../../content/config.ts';
import { rollAcross } from '../../../presentation/effects/shared/roll.ts';
import type { Party } from '../party.ts';

/** She comes rolling in on top of a giant football, running to stay on, and a teammate on a giant basketball the other way. */
export default {
  label: 'On a giant ball',
  ending: 'won',
  view: () => cfg('ending.parties.giantBall'),
  street: () => cfg('ending.parties.giantBall.street'),
  places: {
    // Beside the card, because so much is under her that she is high up.
    mine: { clip: 'run', face: 'laughing', at: { x: -1.95, z: 4.7 }, turn: 0 },
    mates: [
      { clip: 'run', face: 'laughing', at: { x: 1.95, z: 4.4 }, turn: 0 },
      { clip: 'cheer', face: 'happy', at: { x: 0, z: 3.1 }, turn: 0 },
      { clip: 'cheer', face: 'laughing', at: { x: -0.95, z: 1.6 }, turn: 0.1 },
      { clip: 'cheer', face: 'happy', at: { x: 1.05, z: 1.4 }, turn: -0.1 },
    ],
    // Between the balls, or one of them would be in the way.
    others: [{ clip: 'clap', face: 'happy', at: { x: 1.75, z: -0.8 }, turn: -0.15 }, { clip: 'clap', face: 'happy', at: { x: -1.7, z: -0.6 }, turn: 0.15 }],
  },
  moves({ side, i }, seconds) {
    const { radius } = cfg('ending.effects.giantBall');
    if (side === 'others' || (side === 'mates' && i > 0)) return undefined;
    const way = side === 'mine' ? 1 : -1;
    const at = side === 'mine' ? this.places.mine.at : (this.places.mates[0] ?? this.places.mine).at;
    // Running the other way from where it rolls, and looking out of the picture enough to see her face.
    const speed = (rollAcross(seconds + 0.05) - rollAcross(seconds - 0.05)) * 10;
    return { x: at.x + way * rollAcross(seconds), y: radius * 2 + Math.sin(seconds * 9) * 0.02, turn: -way * Math.max(-0.8, Math.min(0.8, speed * 0.7)) };
  },
  needs: { 'giant-ball': 2, 'confetti-rain': 2, 'goal-confetti': 2, fountain: 5 },
  begin(stage) {
    stage.effect('giant-ball', { x: 0, y: 0, z: 0 }, {}, { who: stage.mine, by: 'feet' });
    const [first, ...rest] = stage.mates;
    if (first) stage.effect('giant-ball', { x: 0, y: 0, z: 0 }, { picture: 'basketball' }, { who: first, by: 'feet' });
    stage.sound('bounce');
    stage.cheer();
    stage.in(3, () => {
      stage.dance();
      // These two have enough to do.
      stage.play('run', stage.mine);
      stage.in(1, () => first && stage.play('run', first));
    });
    if (rest.length) stage.in(1, () => stage.face('shocked', rest[0]));
    stage.every(4.3, (time) => {
      if (stage.effects <= 0) return;
      stage.effect('confetti-rain', { x: 0, y: 0, z: 0 }, { strength: stage.calm ? 0.25 : 0.7 });
      if (stage.calm) return;
      if (time % 2) stage.effect('goal-confetti', { x: 0, y: 0, z: -1 }, { strength: 0.8 });
      else for (let i = 0; i < 5; i++) stage.in(i * 0.12, () => stage.effect('fountain', { x: (i - 2) * 2.4, y: 0, z: -4 }, { color: i % 2 ? '#ffc531' : stage.color, strength: 0.8 }));
    });
  },
} satisfies Party;
