import { cfg } from '../../../content/config.ts';
import type { Party } from '../party.ts';

/** How much of the way is left, from 1 to 0, for something that sets off quickly and slides to a stop. */
const left = (seconds: number, late: number) => (1 - Math.min(1, Math.max(0, (seconds - late) / cfg('ending.parties.kneeSlide.slideSeconds')))) ** 2.2;
const LATE = [0.75, 0.95, 1.25, 1.4];

/**
 * She comes sliding in on her knees from the far end, sparks flying on both sides, and her team slides in after her, each a little further
 * over, until they are in one long line behind her. She is on the right, where nothing is over her when they all turn somersaults.
 */
export default {
  label: 'Knee slide',
  ending: 'won',
  view: () => cfg('ending.parties.kneeSlide'),
  street: () => cfg('ending.parties.kneeSlide.street'),
  places: {
    mine: { clip: 'kneeSlide', face: 'laughing', at: { x: 1.3, z: 5.9 }, turn: -0.16 },
    mates: [
      { clip: 'kneeSlide', face: 'laughing', at: { x: -0.2, z: 4.9 }, turn: 0 },
      { clip: 'kneeSlide', face: 'laughing', at: { x: -1.45, z: 3.9 }, turn: 0.12 },
      { clip: 'kneeSlide', face: 'happy', at: { x: -2.6, z: 2.8 }, turn: 0.2 },
      { clip: 'kneeSlide', face: 'happy', at: { x: -3.75, z: 1.6 }, turn: 0.28 },
    ],
    others: [{ clip: 'clap', face: 'happy', at: { x: 0.9, z: 0.4 }, turn: -0.1 }, { clip: 'clap', face: 'happy', at: { x: 4.1, z: 0.6 }, turn: -0.35 }],
  },
  moves({ side, i }, seconds, calm) {
    if (side === 'others' || calm) return undefined;
    const { at } = side === 'mine' ? this.places.mine : this.places.mates[i] ?? this.places.mine;
    const far = left(seconds, side === 'mine' ? 0 : LATE[i] ?? 1.5) * cfg('ending.parties.kneeSlide.comesFrom');
    // A bit of a swerve on the way.
    return { z: at.z - far, x: at.x + Math.sin(far * 0.55) * 0.35 };
  },
  needs: { fountain: 10, 'dust-puff': 6, 'goal-confetti': 4, 'confetti-rain': 2, 'floor-rings': 1 },
  begin(stage) {
    const { slideSeconds, comesFrom, standAfter } = cfg('ending.parties.kneeSlide');
    const { x, z } = this.places.mine.at;
    if (stage.effects > 0 && !stage.calm) {
      // One on each side just as she comes past.
      for (let i = 0; i < 5; i++) {
        const share = i / 5;
        const at = z - comesFrom * (1 - share);
        const when = slideSeconds * (1 - (1 - share) ** (1 / 2.2));
        for (const way of [-1, 1]) {
          stage.in(when, () => stage.effect('fountain', { x: x * share + way * (1.4 + share * 0.3), y: 0, z: at }, { color: way < 0 ? '#ffc531' : stage.color, strength: 0.6 + share * 0.4 }));
        }
        stage.in(when + 0.06, () => stage.effect('dust-puff', { x, y: 0.1, z: at }, { color: '#ffffff' }));
      }
      stage.in(slideSeconds * 0.55, () => stage.effect('floor-rings', { x, y: 0, z: z - 1 }));
    }
    stage.sound('tackle');
    stage.in(slideSeconds * 0.5, stage.cheer);
    stage.in(standAfter, () => {
      for (const who of [stage.mine, ...stage.mates]) stage.play('backflip', who);
    });
    // Half a second into it, so that they land in the dance.
    stage.in(standAfter + cfg('animation.seconds.backflip') * 0.96, stage.dance);
    stage.every(4.4, (time) => {
      if (stage.effects <= 0) return;
      stage.in(time ? 0 : 0.9, () => stage.effect('confetti-rain', { x: 0, y: 0, z: 1 }, { strength: stage.calm ? 0.3 : 1 }));
      if (stage.calm) return;
      for (const way of [-1, 1]) stage.in(time ? 0.4 : 1.4, () => stage.effect('goal-confetti', { x: way * 4.2, y: 0, z: 2.5 }, { strength: 0.75 }));
    });
  },
} satisfies Party;
