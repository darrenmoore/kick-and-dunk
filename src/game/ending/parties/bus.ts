import { cfg } from '../../../content/config.ts';
import { busAt } from '../../../presentation/effects/shared/drive.ts';
import { mostBehind } from '../story.ts';
import type { Party } from '../party.ts';

/** Round the town on an open-top bus, with everybody at their windows. After a big win, a comeback, or a third win running. */
export default {
  label: 'Open-top bus',
  ending: 'won',
  special({ story, inARow }) {
    const { inARow: row, margin, behind } = cfg('ending.parties.bus.after');
    return inARow >= row || story.ours - story.theirs >= margin || mostBehind(story) >= behind;
  },
  view: () => cfg('ending.parties.bus'),
  street: () => cfg('ending.parties.bus.street'),
  places: {
    mine: { clip: 'waveHello', face: 'laughing', at: { x: 0, z: 4.9 }, turn: 0 },
    mates: [
      { clip: 'cheer', face: 'laughing', at: { x: -1.35, z: 4.75 }, turn: 0.1 },
      { clip: 'waveHello', face: 'happy', at: { x: 1.4, z: 4.75 }, turn: -0.1 },
      { clip: 'cheer', face: 'happy', at: { x: -2.6, z: 4.6 }, turn: 0.2 },
      { clip: 'cheer', face: 'laughing', at: { x: 2.65, z: 4.6 }, turn: -0.2 },
    ],
    // There was room for everybody.
    others: [{ clip: 'waveHello', face: 'happy', at: { x: -2.0, z: 3.95 }, turn: 0.15 }, { clip: 'waveHello', face: 'happy', at: { x: 2.05, z: 3.95 }, turn: -0.15 }],
  },
  moves(who, seconds, calm) {
    const { at } = who.side === 'mine' ? this.places.mine : this.places[who.side][who.i] ?? this.places.mine;
    const { x, y } = busAt(seconds, calm);
    return { x: at.x + x, y: cfg('ending.effects.bus.deck') + y };
  },
  needs: { bus: 1, street: 1, 'confetti-rain': 2, 'goal-confetti': 2 },
  begin(stage) {
    const { z } = cfg('ending.parties.bus.road');
    stage.effect('street', { x: 0, y: 0, z: cfg('ending.parties.bus.houses.z') });
    stage.effect('bus', { x: 0, y: 0, z });
    stage.in(1.2, () => stage.sound('crowd-roar'));
    stage.in(2.4, stage.dance);
    stage.every(4.2, (time) => {
      if (stage.effects <= 0) return;
      stage.effect('confetti-rain', { x: 0, y: 1.6, z: -0.8 }, { strength: stage.calm ? 0.25 : 0.8 });
      if (stage.calm) return;
      stage.effect('goal-confetti', { x: time % 2 ? 4.6 : -4.6, y: 1.6, z: 2.4 }, { strength: 0.6 });
    });
  },
} satisfies Party;
