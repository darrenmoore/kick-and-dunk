import { cfg } from '../content/config.ts';

/** How a shot was let go: in the bright stripe on the bar, or too late, when it is the fastest but goes where it likes. */
export type Timing = 'perfect' | 'wild';

/** The bright stripe on the bar, as shares of a full one. `wider` is for somebody who gets help. */
export function bestMoment(wider = 0): { from: number; to: number } {
  const { at, width: usual } = cfg('game.shot.best');
  const width = usual + wider;
  return { from: at - width / 2, to: Math.min(0.99, at + width / 2) };
}

/** From 0 at the end of the stripe to 1 with a full bar. */
export function wildness(charge: number, wider = 0): number {
  const { to } = bestMoment(wider);
  return Math.max(0, Math.min(1, (charge - to) / (1 - to)));
}

/** Nothing for any other shot, which is fine too. */
export function timingOf(charge: number, wider = 0): Timing | undefined {
  if (wildness(charge, wider) > 0) return 'wild';
  return charge >= bestMoment(wider).from ? 'perfect' : undefined;
}
