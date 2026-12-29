import { cfg } from '../../../content/config.ts';
import type { Party } from '../party.ts';

/** The giant cup drops into her hands. Only for every fifth win. */
export default {
  label: 'The giant cup',
  ending: 'won',
  still: true,
  special: ({ wins }) => wins > 0 && wins % cfg('ending.parties.cup.everyWins') === 0,
  view: () => cfg('ending.parties.cup'),
  street: () => cfg('ending.parties.cup.street'),
  places: {
    // On the right of the card, or the cup would be behind it, and not over the score.
    mine: { clip: 'liftUp', face: 'laughing', at: { x: 1.42, z: 5.9 }, turn: -0.12 },
    mates: [
      { clip: 'cheer', face: 'laughing', at: { x: -1.75, z: 5 }, turn: 0.4 },
      { clip: 'celebrate', face: 'happy', at: { x: -0.3, z: 3.5 }, turn: 0.35 },
      { clip: 'cheer', face: 'happy', at: { x: -3.4, z: 2.9 }, turn: 0.5 },
      { clip: 'celebrate', face: 'laughing', at: { x: 3.7, z: 2.5 }, turn: -0.2 },
    ],
    others: [{ clip: 'clap', face: 'happy', at: { x: -2, z: 1 }, turn: 0.5 }, { clip: 'clap', face: 'happy', at: { x: 1.7, z: 0.6 }, turn: 0.1 }],
  },
  needs: { 'giant-cup': 1, 'floor-rings': 1, 'goal-confetti': 3, 'confetti-rain': 2, fountain: 6, 'light-beams': 1 },
  begin(stage) {
    const { lands } = cfg('ending.parties.cup');
    const { x, z } = this.places.mine.at;
    const gold = { color: '#ffc531' };
    stage.effect('giant-cup', { x: 0, y: cfg('ending.parties.cup.overHands'), z: 0 }, {}, { who: stage.mine, by: 'hands' });
    stage.in(lands, () => {
      stage.sound('dunk');
      stage.cheer();
      if (stage.effects <= 0) return;
      stage.effect('confetti-rain', { x: 0, y: 0, z: 0 }, gold);
      if (stage.calm) return;
      stage.effect('floor-rings', { x, y: 0, z }, gold);
      stage.effect('light-beams', { x: 0, y: 0, z: -6 }, gold);
      for (const [i, at] of [-3.6, 4.4, -0.4].entries()) stage.in(i * 0.25, () => stage.effect('goal-confetti', { x: at, y: 0, z: 0.5 }, { ...gold, strength: 0.7 }));
      for (let i = 0; i < 6; i++) stage.in(0.1 + i * 0.1, () => stage.effect('fountain', { x: (i - 2.5) * 2.2, y: 0, z: -5 }, { ...gold, strength: 0.8 }));
    });
    // Her team cannot stop admiring it.
    stage.in(2.4, () => { for (const who of stage.mates) stage.play('clap', who); });
    stage.in(4.8, () => { for (const who of stage.mates) stage.play('starJumps', who); });
    stage.every(4.6, (time) => {
      if (!time) return;
      if (stage.effects > 0) stage.effect('confetti-rain', { x: 0, y: 0, z: 0 }, { ...gold, strength: stage.calm ? 0.3 : 0.7 });
      stage.cheer();
    });
  },
} satisfies Party;
