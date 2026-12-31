import type { Look, Taken } from './rule.ts';

const TRIES = 12;
type Point = { x: number; z: number };
export const apart = (one: Point, two: Point) => Math.hypot(one.x - two.x, one.z - two.z);

/** Near the middle, a little nearer the team that is behind, and not right beside anybody. Nothing if there is no room now. */
export function placeFor({ state: { players, balls }, arena, behind, directionOf, canBeReached, random }: Look,
  { clear, nearer, beside }: { clear: number; nearer: number; beside: number }): Point | undefined {
  const x = behind ? -directionOf(behind.team) * nearer : 0;
  for (let i = 0; i < TRIES; i++) {
    const at = { x, z: (random() * 2 - 1) * arena.pitch.width * beside };
    if (canBeReached(at) && [...players, ...balls].every(({ position }) => apart(position, at) > clear)) return at;
  }
  return undefined;
}

/** Never down onto the ball, or whoever has it has this as well. */
export const isFree = ({ state: { balls } }: Look, at: Point | null, within: number): boolean =>
  at !== null && balls.every(({ position }) => apart(position, at) > within * 2);

/** Whoever has got to it. */
export function takenBy({ state: { players }, random }: Look, at: Point | null, within: number): Taken | undefined {
  if (!at) return undefined;
  const there = players.filter(({ position, action }) => action !== 'stumble' && apart(position, at) < within);
  const least = Math.min(...there.map(({ position }) => apart(position, at)));
  const first = there.filter(({ position }) => apart(position, at) === least);
  // By luck, never by who comes first in the list.
  const player = first[Math.floor(random() * first.length)];
  return player && { team: player.team, player };
}
