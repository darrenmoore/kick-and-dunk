import { cfg } from '../../../content/config.ts';
import type { Party } from '../party.ts';

/** The fans run on from both sides, and she is carried on their hands, up and down in their wave. */
export default {
  label: 'The fans run on',
  ending: 'won',
  view: () => cfg('ending.parties.fans'),
  street: () => cfg('ending.parties.fans.street'),
  places: {
    mine: { clip: 'cheer', face: 'laughing', at: { x: 0, z: 4.6 }, turn: 0 },
    mates: [
      { clip: 'cheer', face: 'laughing', at: { x: -2.1, z: 3.9 }, turn: 0.25 },
      { clip: 'cheer', face: 'happy', at: { x: 2.15, z: 3.8 }, turn: -0.25 },
      { clip: 'cheer', face: 'happy', at: { x: -3.7, z: 2 }, turn: 0.3 },
      { clip: 'cheer', face: 'laughing', at: { x: 3.8, z: 1.9 }, turn: -0.3 },
    ],
    others: [],
  },
  moves({ side, i }, seconds, calm) {
    const { liftAfter, high, throwHigh } = cfg('ending.parties.fans');
    const { beatSeconds } = cfg('ending.effects.fans');
    const up = Math.min(1, Math.max(0, (seconds - liftAfter - (side === 'mine' ? 0 : 0.3 + i * 0.2)) / 0.5));
    const bump = Math.abs(Math.sin((seconds / beatSeconds + (side === 'mine' ? 0 : 0.5)) * Math.PI)) * throwHigh * (calm ? 0.2 : 1);
    return { y: up * (2 - up) * high + (up < 1 ? 0 : bump) };
  },
  needs: { fans: 1, 'confetti-rain': 2, 'goal-confetti': 2 },
  begin(stage) {
    stage.effect('fans', { x: 0, y: 0, z: 3.9 });
    stage.in(0.3, () => stage.sound('crowd-roar'));
    stage.in(0.5, () => stage.face('shocked', stage.mine));
    stage.in(1.7, () => stage.face('laughing', stage.mine));
    stage.in(3, stage.dance);
    stage.every(4.2, (time) => {
      stage.cheer();
      if (stage.effects <= 0 || !time) return;
      stage.effect('confetti-rain', { x: 0, y: 0, z: 1 }, { strength: stage.calm ? 0.25 : 0.8 });
      if (!stage.calm) stage.effect('goal-confetti', { x: time % 2 ? 4.4 : -4.4, y: 0, z: 1 }, { strength: 0.7 });
    });
  },
} satisfies Party;
