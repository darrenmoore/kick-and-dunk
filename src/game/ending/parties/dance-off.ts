import { cfg } from '../../../content/config.ts';
import type { Party } from '../party.ts';

/** Nobody won, so they settle it with a dance: her team, then the others, and then everybody together. */
export default {
  label: 'Dance-off',
  ending: 'drew',
  view: () => cfg('ending.parties.danceOff'),
  street: () => cfg('ending.parties.danceOff.street'),
  places: {
    mine: { clip: 'armsFolded', face: 'cheeky', at: { x: -0.78, z: 5.5 }, turn: 0.45 },
    mates: [
      { clip: 'armsFolded', face: 'cheeky', at: { x: -2.2, z: 4.1 }, turn: 0.55 },
      { clip: 'armsFolded', face: 'cheeky', at: { x: -0.45, z: 1.7 }, turn: 0.3 },
    ],
    others: [
      { clip: 'armsFolded', face: 'cheeky', at: { x: 0.78, z: 5.5 }, turn: -0.45 },
      { clip: 'armsFolded', face: 'cheeky', at: { x: 2.2, z: 4.1 }, turn: -0.55 },
      { clip: 'armsFolded', face: 'cheeky', at: { x: 0.6, z: 1.4 }, turn: -0.3 },
    ],
  },
  needs: { 'disco-floor': 1, 'light-beams': 1, 'confetti-rain': 1, 'floor-rings': 2 },
  begin(stage) {
    const { turnSeconds } = cfg('ending.parties.danceOff');
    const ours = [stage.mine, ...stage.mates];
    stage.effect('disco-floor', { x: 0, y: 0, z: 3 });
    const watch = (them: readonly string[]) => {
      for (const who of them) {
        stage.play('clap', who);
        stage.face('happy', who);
      }
    };
    const turns = [
      () => { stage.dance(); watch(stage.others); },
      () => {
        for (const who of stage.others) {
          stage.play('robot', who);
          stage.face('cheeky', who);
        }
        watch(ours);
      },
      () => {
        for (const who of [...ours, ...stage.others]) {
          stage.play('starJumps', who);
          stage.face('laughing', who);
        }
        stage.cheer();
        if (stage.effects > 0) stage.effect('confetti-rain', { x: 0, y: 0, z: 0 }, { strength: stage.calm ? 0.25 : 0.8 });
      },
    ];
    stage.in(1, () => stage.every(turnSeconds, (time) => {
      turns[time % turns.length]?.();
      if (stage.effects <= 0 || stage.calm) return;
      const side = time % turns.length;
      if (side < 2) stage.effect('floor-rings', { x: side ? 1.6 : -1.6, y: 0, z: 4.6 }, { strength: 0.3 });
      else stage.effect('light-beams', { x: 0, y: 0, z: -5.6 });
    }));
  },
} satisfies Party;
