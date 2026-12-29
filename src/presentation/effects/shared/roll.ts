import { cfg } from '../../../content/config.ts';

/** Where the giant ball is, `age` seconds after it began: metres to the right of the middle. Whoever is on it uses it too. */
export function rollAcross(age: number): number {
  const { reach, swingSeconds, arriveSeconds, from } = cfg('ending.effects.giantBall');
  const come = Math.min(1, age / arriveSeconds);
  // Rolls in from the side, and then to and fro.
  const start = from * (1 - come) ** 2;
  const swing = Math.max(0, age - arriveSeconds * 0.6);
  return start + Math.sin((swing / swingSeconds) * Math.PI * 2) * reach * Math.min(1, swing / 2);
}

/** How far it has turned by then, in radians, without slipping. */
export const rollTurn = (age: number): number => -rollAcross(age) / cfg('ending.effects.giantBall.radius');
