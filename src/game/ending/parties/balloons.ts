import { cfg } from '../../../content/config.ts';
import type { Party } from '../party.ts';

/** How high somebody is who began to float `late` seconds after the others. Up, and then bobbing about there. */
function floating(seconds: number, late: number, calm: boolean): number {
  const { liftAfter, riseSeconds, high } = cfg('ending.parties.balloons');
  const since = Math.max(0, seconds - liftAfter - late);
  const risen = 1 - (1 - Math.min(1, since / riseSeconds)) ** 2;
  const bob = Math.sin(since * 1.3) * 0.12 * Math.min(1, since / 2);
  return high * risen + bob * (calm ? 0.4 : 1);
}

/** Everybody gets a bunch of balloons, and is carried off by it, high over the street in the sunshine. */
export default {
  label: 'Carried off by balloons',
  ending: 'won',
  still: true,
  view: () => cfg('ending.parties.balloons'),
  street: () => cfg('ending.parties.balloons.street'),
  places: {
    mine: { clip: 'cheer', face: 'laughing', at: { x: 0, z: 5.7 }, turn: 0 },
    mates: [
      { clip: 'cheer', face: 'laughing', at: { x: -2.2, z: 4.6 }, turn: 0.2 },
      { clip: 'cheer', face: 'happy', at: { x: 2.3, z: 4.4 }, turn: -0.2 },
      { clip: 'cheer', face: 'happy', at: { x: -4.1, z: 1.8 }, turn: 0.3 },
      { clip: 'cheer', face: 'laughing', at: { x: 4.1, z: 1.6 }, turn: -0.3 },
    ],
    others: [{ clip: 'waveHello', face: 'happy', at: { x: -1.3, z: 0.4 }, turn: 0.1 }, { clip: 'waveHello', face: 'happy', at: { x: 1.4, z: 0.2 }, turn: -0.1 }],
  },
  moves({ side, i }, seconds, calm) {
    if (side === 'others') return undefined;
    if (side === 'mine') return { y: floating(seconds, 0, calm), turn: Math.sin(seconds * 0.6) * 0.16 };
    // Some a little higher than her and some lower.
    const other = [0.35, -0.45, 0.8, 0.1][i] ?? 0;
    const y = floating(seconds, 0.35 + i * 0.3, calm);
    return { y: Math.max(0, y + other * Math.min(1, y)), turn: (i % 2 ? -0.2 : 0.2) + Math.sin(seconds * 0.5 + i * 2) * 0.25 };
  },
  follows: (seconds, calm) => ({ x: 0, y: floating(seconds, 0.1, calm), z: 0 }),
  needs: { 'balloon-bunch': 5, balloons: 1, 'dust-puff': 5 },
  begin(stage) {
    stage.effect('balloons', { x: 0, y: 0, z: 0 });
    [stage.mine, ...stage.mates].forEach((who, i) => stage.in(0.15 + i * 0.12, () => {
      stage.effect('balloon-bunch', { x: 0, y: 0, z: 0 }, {}, { who, by: 'rightHand' });
      stage.play('hangOn', who);
      stage.sound('flick');
    }));
    stage.cheer();
  },
} satisfies Party;
