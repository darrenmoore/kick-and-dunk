import { cfg } from '../../../content/config.ts';
import { FIREWORKS_NEED, setOffFireworks } from '../fireworks.ts';
import type { Party } from '../party.ts';

/** The classic: fireworks, fountains, searchlights and paper cannons, big at first and then for as long as she looks. */
export default {
  label: 'Fireworks',
  ending: 'won',
  view: () => cfg('ending.parties.fireworks'),
  places: {
    mine: { clip: 'cheer', face: 'laughing', at: { x: 0, z: 6.2 }, turn: 0 },
    mates: [
      { clip: 'cheer', face: 'laughing', at: { x: -1.95, z: 4 }, turn: 0.3 },
      { clip: 'celebrate', face: 'happy', at: { x: 2.15, z: 3.9 }, turn: -0.3 },
      { clip: 'cheer', face: 'happy', at: { x: -3.6, z: 1.6 }, turn: 0.35 },
      { clip: 'cheer', face: 'laughing', at: { x: 3.7, z: 1.4 }, turn: -0.35 },
    ],
    // Good losers, a little way off.
    others: [{ clip: 'clap', at: { x: 1.7, z: 0.4 }, turn: -0.3 }, { clip: 'clap', at: { x: -1.7, z: 0.2 }, turn: 0.3 }],
  },
  needs: FIREWORKS_NEED,
  begin(stage) {
    setOffFireworks(stage);
    stage.in(2.6, stage.dance);
  },
} satisfies Party;
