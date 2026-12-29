import { cfg } from '../../../content/config.ts';
import { FIREWORKS_NEED, setOffFireworks } from '../fireworks.ts';
import type { Party } from '../party.ts';

/** Both teams jump about together, with a party that is a little smaller than for a win. */
export default {
  label: 'All friends',
  ending: 'drew',
  still: true,
  view: () => cfg('ending.parties.friends'),
  places: {
    mine: { clip: 'cheer', face: 'laughing', at: { x: -0.72, z: 5.7 }, turn: 0.3 },
    mates: [{ clip: 'cheer', face: 'happy', at: { x: -2.5, z: 3.5 }, turn: 0.35 }, { clip: 'cheer', face: 'happy', at: { x: -0.42, z: 1.6 }, turn: 0.1 }],
    others: [
      { clip: 'cheer', face: 'laughing', at: { x: 0.72, z: 5.7 }, turn: -0.3 },
      { clip: 'cheer', face: 'happy', at: { x: 2.5, z: 3.5 }, turn: -0.35 },
      { clip: 'cheer', face: 'happy', at: { x: 0.55, z: 1.3 }, turn: -0.1 },
    ],
  },
  needs: FIREWORKS_NEED,
  begin(stage) {
    // A draw is friendly, so it starts with the second biggest.
    setOffFireworks(stage, 1);
    stage.in(4, () => {
      for (const who of [stage.mine, ...stage.mates, ...stage.others]) stage.play('starJumps', who);
    });
  },
} satisfies Party;
