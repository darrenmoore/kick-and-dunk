import { cfg } from '../../content/config.ts';
import type { Random } from '../../core/random.ts';
import type { Point, Stage } from './party.ts';

export interface Bang {
  /** Seconds after the round begins. */
  after: number;
  effect: 'firework' | 'goal-confetti' | 'confetti-rain' | 'light-beams' | 'fountain';
  at: Point;
  color: string;
  strength: number;
}

/** How many of each there are at once, for a party's `needs`. */
export const FIREWORKS_NEED = { firework: 7, 'goal-confetti': 4, 'confetti-rain': 2, fountain: 9, 'light-beams': 1 };

/**
 * What goes off in one round of the classic party. The first is the biggest, and the last kind goes on for as long as
 * she looks at it. `effects` is her setting, from 0 to 1.
 */
export function partyRound(
  round: number, { effects, calm, color, random }: { effects: number; calm: boolean; color: string; random: Random },
): Bang[] {
  const { rounds, roundSeconds, sky, beamsZ, cannonsAt, fountainsAt } = cfg('ending.party');
  const colors = cfg('effects.partyColors');
  const plan = rounds[Math.min(round, rounds.length - 1)];
  if (!plan || effects <= 0) return [];
  const between = (from: number, to: number) => from + random() * (to - from);
  const some = (count: number) => Math.round(count * effects);
  const bangs: Bang[] = [];

  const fireworks = some(calm ? plan.fireworks / 2 : plan.fireworks);
  for (let i = 0; i < fireworks; i++) {
    bangs.push({
      after: ((i + between(0, 0.5)) / fireworks) * roundSeconds,
      effect: 'firework',
      // Beside the card, on one side and then the other.
      at: { x: (i % 2 ? 1 : -1) * between(sky.inner, sky.outer), y: between(sky.low, sky.high), z: sky.z },
      color: i % 3 ? colors[Math.floor(random() * colors.length)] ?? color : color,
      strength: between(0.7, 1),
    });
  }
  if (plan.rain) bangs.push({ after: between(0, 0.6), effect: 'confetti-rain', at: { x: 0, y: 0, z: 0 }, color, strength: 1 });
  // What bangs and sweeps about is for a picture that need not be calm.
  if (calm) return bangs;
  for (let i = 0; i < some(plan.cannons); i++) {
    bangs.push({ after: 0.15 + i * 0.35, effect: 'goal-confetti', at: { x: (i % 2 ? 1 : -1) * cannonsAt.x, y: 0, z: cannonsAt.z }, color, strength: 0.7 });
  }
  const fountains = some(plan.fountains);
  for (let i = 0; i < fountains; i++) {
    const across = fountains > 1 ? i / (fountains - 1) - 0.5 : 0;
    bangs.push({ after: 0.1 + i * 0.09, effect: 'fountain', at: { x: across * fountainsAt.across, y: 0, z: fountainsAt.z }, color: i % 2 ? '#ffc531' : color, strength: 0.8 });
  }
  if (plan.beams) bangs.push({ after: 0, effect: 'light-beams', at: { x: 0, y: 0, z: beamsZ }, color, strength: 1 });
  return bangs;
}

/** Rounds of it for as long as she looks, beginning with this one. */
export function setOffFireworks(stage: Stage, from = 0): void {
  const { roundSeconds, loudRounds } = cfg('ending.party');
  stage.every(roundSeconds, (time) => {
    for (const { after, effect, at, ...look } of partyRound(time + from, stage)) {
      stage.in(after, () => {
        stage.effect(effect, at, look);
        if (effect === 'firework' && time < loudRounds) stage.sound('firework');
      });
    }
    stage.cheer();
  });
}
