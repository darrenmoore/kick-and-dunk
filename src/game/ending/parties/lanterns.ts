import { cfg } from '../../../content/config.ts';
import type { Party } from '../party.ts';

/** Paper lanterns are let go all round the pitch, and rise into the evening while everybody dances under them. */
export default {
  label: 'Paper lanterns',
  ending: 'won',
  view: () => cfg('ending.parties.lanterns'),
  street: () => cfg('ending.parties.lanterns.street'),
  places: {
    mine: { clip: 'cheer', face: 'laughing', at: { x: 0, z: 5.5 }, turn: 0 },
    mates: [
      { clip: 'celebrate', face: 'laughing', at: { x: -2, z: 4.3 }, turn: 0.2 },
      { clip: 'cheer', face: 'happy', at: { x: 2, z: 4.1 }, turn: -0.2 },
      { clip: 'cheer', face: 'happy', at: { x: -3.7, z: 2.4 }, turn: 0.3 },
      { clip: 'celebrate', face: 'laughing', at: { x: 3.7, z: 2.2 }, turn: -0.3 },
    ],
    others: [{ clip: 'waveHello', face: 'happy', at: { x: -1.15, z: 1.2 }, turn: 0.1 }, { clip: 'clap', face: 'happy', at: { x: 1.2, z: 1 }, turn: -0.1 }],
  },
  needs: { 'paper-lanterns': 1 },
  begin(stage) {
    stage.effect('paper-lanterns', { x: 0, y: 0, z: 0 });
    stage.dance();
    stage.cheer();
    stage.sound('crowd-wow');
  },
} satisfies Party;
