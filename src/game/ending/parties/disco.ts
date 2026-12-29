import { cfg } from '../../../content/config.ts';
import type { Party } from '../party.ts';

/** The lights go down, a mirror ball comes down, and the court is a dance floor. */
export default {
  label: 'Disco',
  ending: 'won',
  view: () => cfg('ending.parties.disco'),
  street: () => cfg('ending.parties.disco.street'),
  places: {
    mine: { clip: 'armsFolded', face: 'cheeky', at: { x: 0, z: 5.3 }, turn: 0 },
    // In a line on both sides, as a dance group stands.
    mates: [
      { clip: 'armsFolded', face: 'cheeky', at: { x: -1.55, z: 4.1 }, turn: 0.1 },
      { clip: 'armsFolded', face: 'cheeky', at: { x: 1.6, z: 4.1 }, turn: -0.1 },
      { clip: 'armsFolded', face: 'cheeky', at: { x: -3.05, z: 2.6 }, turn: 0.15 },
      { clip: 'armsFolded', face: 'cheeky', at: { x: 3.15, z: 2.6 }, turn: -0.15 },
    ],
    others: [{ clip: 'clap', face: 'happy', at: { x: -1.5, z: 0.6 }, turn: 0.1 }, { clip: 'clap', face: 'happy', at: { x: 1.55, z: 0.5 }, turn: -0.1 }],
  },
  needs: { 'disco-floor': 1, 'mirror-ball': 2, 'light-beams': 2, 'confetti-rain': 1 },
  begin(stage) {
    const { x, y, z } = cfg('ending.parties.disco.balls');
    stage.effect('disco-floor', { x: 0, y: 0, z: 3 });
    for (const way of [-1, 1]) stage.effect('mirror-ball', { x: way * x, y, z });
    stage.in(1.1, stage.dance);
    stage.every(9, () => stage.cheer());
    stage.every(3.3, (time) => {
      if (stage.effects > 0 && !stage.calm) stage.effect('light-beams', { x: 0, y: 0, z: -5.6 }, { color: time % 2 ? '#ff4fd8' : '#4fd8ff', strength: 1 });
    });
  },
} satisfies Party;
