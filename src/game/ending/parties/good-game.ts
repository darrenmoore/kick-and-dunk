import { cfg } from '../../../content/config.ts';
import type { Party } from '../party.ts';

/** Seconds into it: the winner sets off, is there, and their hands meet. */
const times = () => cfg('ending.parties.goodGame.times');

/** One of the winners runs over for a high five, and it is a good evening after all. */
export default {
  label: 'High five from the winners',
  ending: 'lost',
  still: true,
  view: () => cfg('ending.parties.goodGame'),
  street: () => cfg('ending.parties.goodGame.street'),
  places: {
    mine: { clip: 'armsFolded', face: 'fedUp', at: { x: -0.5, z: 5.7 }, turn: 0.35 },
    mates: [
      { clip: 'armsFolded', face: 'fedUp', at: { x: -2.35, z: 4.2 }, turn: 0.35 },
      { clip: 'armsFolded', face: 'fedUp', at: { x: -0.14, z: 2 }, turn: 0.05 },
    ],
    others: [
      { clip: 'run', face: 'happy', at: { x: 0.52, z: 5.7 }, turn: -0.35 },
      { clip: 'run', face: 'happy', at: { x: 2.3, z: 4.1 }, turn: -0.35 },
    ],
  },
  moves({ side, i }, seconds, calm) {
    const { sets, there } = times();
    if (side !== 'others') return undefined;
    const { at, turn } = this.places.others[i] ?? this.places.mine;
    const left = calm ? 0 : 1 - Math.min(1, Math.max(0, (seconds - sets - i * 0.25) / (there - sets)));
    // In from the right, and turned that way until they are there.
    return { x: at.x + left * 5.2, z: at.z - left * 1.4, turn: left > 0.02 ? -1.25 : turn };
  },
  needs: { 'spark-hit': 2, 'kick-burst': 1, 'confetti-rain': 1, 'floor-rings': 1 },
  begin(stage) {
    const { there, slap } = times();
    const [star, other] = stage.others;
    const contact = cfg('animation.seconds.highFive') * 0.46;
    for (const who of stage.others) if (stage.calm) stage.play('waveHello', who);
    stage.in(there, () => {
      if (star) stage.play('waveHello', star);
      stage.face('shocked', stage.mine);
    });
    stage.in(there + 0.25, () => other && stage.play('clap', other));
    stage.in(slap - contact, () => {
      stage.play('highFive', stage.mine);
      if (star) stage.play('highFiveRight', star);
      stage.face('happy', stage.mine);
    });
    stage.in(slap, () => {
      const { x, y, z } = cfg('ending.parties.goodGame.hands');
      stage.sound('pass');
      if (stage.effects > 0) {
        stage.effect('kick-burst', { x, y, z }, { color: '#ffd23f', strength: stage.calm ? 0 : 0.6 });
        if (!stage.calm) stage.effect('spark-hit', { x, y, z }, { color: '#ffd23f', strength: 1 });
      }
    });
    stage.in(slap + 0.6, () => {
      stage.sound('crowd-cheer');
      stage.cheer();
      stage.face('laughing', stage.mine);
      stage.play('waveHello', stage.mine);
      if (star) stage.play('clap', star);
      for (const who of stage.mates) {
        stage.play('clap', who);
        stage.face('happy', who);
      }
      if (stage.effects > 0) stage.effect('confetti-rain', { x: 0, y: 0, z: 1 }, { strength: 0.25 });
    });
  },
} satisfies Party;
