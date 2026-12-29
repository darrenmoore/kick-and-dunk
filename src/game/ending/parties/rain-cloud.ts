import { cfg } from '../../../content/config.ts';
import type { Party } from '../party.ts';

/** A little cloud is in a mood over her head. It does not last: the rainbow comes, and they all jump about in the puddles. */
export default {
  label: 'Rain cloud',
  ending: 'lost',
  still: true,
  gloomy: true,
  view: () => cfg('ending.parties.rainCloud'),
  street: () => cfg('ending.gloom'),
  places: {
    mine: { clip: 'sulk', face: 'fedUp', at: { x: 0, z: 5.8 }, turn: 0.12 },
    mates: [
      { clip: 'armsFolded', face: 'fedUp', at: { x: -2.1, z: 3.9 }, turn: 0.3 },
      { clip: 'sulk', face: 'fedUp', at: { x: 2.1, z: 4.4 }, turn: -0.35 },
      { clip: 'armsFolded', face: 'fedUp', at: { x: -1.9, z: 1.2 }, turn: 0.2 },
    ],
    others: [
      { clip: 'waveHello', face: 'happy', at: { x: 1.55, z: 0.7 }, turn: -0.2 },
      { clip: 'waveHello', face: 'happy', at: { x: 2.7, z: -0.4 }, turn: -0.3 },
    ],
  },
  needs: { rain: 1, 'rain-cloud': 1, rainbow: 1, splash: 5, 'floor-rings': 2 },
  begin(stage) {
    const { x, z } = this.places.mine.at;
    const { hopeAfter, standAfter } = cfg('ending.parties.rainCloud');
    if (stage.effects > 0) {
      stage.effect('rain-cloud', { x, y: 0, z });
      if (!stage.calm) stage.effect('rain', { x: 0, y: 0, z: 2 });
    }
    stage.in(hopeAfter, () => {
      if (stage.effects > 0) stage.effect('rainbow', { x: 0, y: -1.6, z: -5.8 });
      stage.brighten();
      stage.play('lookUp', stage.mine);
      stage.face('happy', stage.mine);
      for (const who of stage.mates) stage.face('happy', who);
    });
    // The first one up is her, and then nobody wants to sit there any more.
    stage.in(standAfter, () => {
      stage.sound('crowd-cheer');
      stage.cheer();
      [stage.mine, ...stage.mates].forEach((who, i) => stage.in(i * 0.25, () => {
        stage.play('cheer', who);
        stage.face('laughing', who);
      }));
    });
    // Every time she comes down, and now and then somebody else does.
    const jump = cfg('animation.seconds.cheer');
    stage.in(standAfter + jump, () => stage.every(jump * 2, (time) => {
      if (stage.effects <= 0 || stage.calm) return;
      stage.effect('splash', { x, y: 0, z: z + 0.1 });
      if (time < 3) stage.sound('bounce');
      const { at } = this.places.mates[time % 2] ?? this.places.mine;
      stage.in(jump * 0.4, () => stage.effect('splash', { x: at.x, y: 0, z: at.z }, { strength: 0.7 }));
    }));
  },
} satisfies Party;
