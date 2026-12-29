import { cfg } from '../../../content/config.ts';
import type { Party } from '../party.ts';

/** It rains footballs and basketballs, and they dance in it. */
export default {
  label: 'Raining balls',
  ending: 'won',
  view: () => cfg('ending.parties.ballShower'),
  street: () => cfg('ending.parties.ballShower.street'),
  places: {
    mine: { clip: 'cheer', face: 'laughing', at: { x: 0, z: 5.2 }, turn: 0 },
    mates: [
      { clip: 'cheer', face: 'laughing', at: { x: -1.75, z: 4 }, turn: 0.25 },
      { clip: 'cheer', face: 'happy', at: { x: 1.8, z: 3.9 }, turn: -0.25 },
      { clip: 'cheer', face: 'laughing', at: { x: -3.3, z: 2.4 }, turn: 0.35 },
      { clip: 'cheer', face: 'happy', at: { x: 3.4, z: 2.3 }, turn: -0.35 },
    ],
    others: [{ clip: 'clap', face: 'happy', at: { x: -1.5, z: 1.9 }, turn: 0.2 }, { clip: 'clap', face: 'happy', at: { x: 1.55, z: 1.8 }, turn: -0.2 }],
  },
  needs: { 'ball-shower': 1, 'spark-hit': 3 },
  begin(stage) {
    stage.effect('ball-shower', { x: 0, y: 0, z: 0 });
    // The first few are heard, and then it would only be noise.
    for (let i = 0; i < 7; i++) stage.in(1.1 + i * 0.23, () => stage.sound('bounce'));
    stage.in(0.9, () => stage.face('shocked', stage.mine));
    stage.in(1.7, stage.dance);
    stage.every(6, stage.cheer);
  },
} satisfies Party;
