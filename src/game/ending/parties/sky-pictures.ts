import { cfg } from '../../../content/config.ts';
import type { Party } from '../party.ts';

/**
 * Fireworks that burst into pictures: her team's animal, the number on her shirt, a crown, a star, a ball, a heart. They hang big in the
 * middle, over a dark pitch, and everybody stands on both sides of them to see.
 */
export default {
  label: 'Pictures made of light',
  ending: 'won',
  view: () => cfg('ending.parties.skyPictures'),
  street: () => cfg('ending.parties.skyPictures.street'),
  places: {
    mine: { clip: 'waveHello', face: 'laughing', at: { x: -1.62, z: 5.5 }, turn: 0.35 },
    mates: [
      { clip: 'celebrate', face: 'laughing', at: { x: 1.75, z: 5.1 }, turn: -0.35 },
      { clip: 'cheer', face: 'happy', at: { x: 2.05, z: 2.2 }, turn: -0.3 },
      { clip: 'cheer', face: 'happy', at: { x: -2, z: 1.9 }, turn: 0.3 },
      { clip: 'celebrate', face: 'laughing', at: { x: 3.9, z: 2.6 }, turn: -0.5 },
    ],
    others: [{ clip: 'waveHello', face: 'happy', at: { x: -3.9, z: 1.2 }, turn: 0.4 }, { clip: 'waveHello', face: 'happy', at: { x: 3.2, z: 0.2 }, turn: -0.4 }],
  },
  needs: { 'sky-picture': 2, firework: 4 },
  begin(stage) {
    const { every, at, beside } = cfg('ending.parties.skyPictures.sky');
    const pictures = [`badge-${stage.badge}`, `number-${stage.number}`, 'crown', 'star', 'ball', 'heart'];
    stage.every(every, (time) => {
      if (stage.effects <= 0) return;
      stage.effect('sky-picture', at, { picture: pictures[time % pictures.length] });
      if (time < 5) stage.in(0.45, () => stage.sound('firework'));
      if (time % 2 === 0) stage.cheer();
      // Small ones on both sides meanwhile, so that there is always something going on.
      if (stage.calm) return;
      for (const [i, way] of [-1, 1].entries()) {
        stage.in(every * (0.45 + i * 0.2), () => stage.effect('firework', { x: way * (beside.x + stage.random()), y: beside.y, z: beside.z }, { color: i ? '#ffd23f' : stage.color, strength: 0.4 }));
      }
    });
    stage.in(2.8, stage.dance);
  },
} satisfies Party;
