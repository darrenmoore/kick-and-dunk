import { cfg } from '../../content/config.ts';
import type { Point } from '../arena_shape.ts';
import { apart, type SeenBall, type SeenPlayer } from './sight.ts';

const isPlayer = ({ role }: SeenPlayer) => role === 'player';
/** Seconds between two moments that are tried along the way of a ball. */
const STEP = 0.1;
/** Seconds. Nobody waits longer than this for a ball to come to them. */
const LONGEST = 3;

/** Seconds until somebody can have a loose ball, if they run to meet it. Not counting walls: whoever is nearest to one is as good a guess. */
export function secondsTo({ position, velocity }: SeenBall, who: Point): number {
  const { runSpeed, gatherReach } = cfg('game.player');
  const { rollSlowdown } = cfg('game.ball');
  const speed = Math.hypot(velocity.x, velocity.z);
  const rolls = rollSlowdown > 0 ? speed / rollSlowdown : Infinity;
  for (let seconds = 0; seconds < LONGEST; seconds += STEP) {
    const time = Math.min(seconds, rolls);
    const share = time - (rollSlowdown * time * time) / (2 * Math.max(0.01, speed));
    const at = { x: position.x + velocity.x * share, z: position.z + velocity.z * share };
    if (apart(at, who) - gatherReach < seconds * runSpeed) return seconds;
  }
  return LONGEST + apart(position, who) / runSpeed;
}

/** Whether a pass gets there before anybody of the others can step in the way. */
export function isWayClear(from: Point, to: Point, foes: readonly Point[]): boolean {
  const { runSpeed, gatherReach } = cfg('game.player');
  const { passSpeed } = cfg('game.ball');
  const { spare, noticeSeconds } = cfg('ai.play.pass');
  const away = Math.max(0.1, apart(from, to));
  const way = { x: (to.x - from.x) / away, z: (to.z - from.z) / away };
  return !foes.some((foe) => {
    const [x, z] = [foe.x - from.x, foe.z - from.z];
    const along = x * way.x + z * way.z;
    // Behind the ball nobody can take it back.
    if (along < 0) return false;
    const at = Math.min(away, along);
    const beside = Math.hypot(foe.x - from.x - way.x * at, foe.z - from.z - way.z * at);
    return beside < gatherReach + spare + Math.max(0, at / passSpeed - noticeSeconds) * runSpeed;
  });
}

/** Who to play it to: somebody free whom the ball will reach, rather up the pitch than back. `prefers` are people, who want to play too. */
export function bestMate<T extends SeenPlayer>({ from, mates, foes, direction, prefers = [] }: {
  from: Point;
  mates: readonly T[];
  foes: readonly SeenPlayer[];
  /** Which way their goal is: 1 or -1 along the pitch. */
  direction: number;
  prefers?: readonly string[];
}): T | undefined {
  const { near, far, room, back, forward, person } = cfg('ai.play.pass');
  const others = foes.map(({ position }) => position);
  const nearest = (at: Point) => Math.min(5, ...others.map((other) => apart(other, at)));
  const [best] = mates.filter(isPlayer)
    .map((mate) => {
      const ahead = (mate.position.x - from.x) * direction;
      return { mate, ahead, away: apart(mate.position, from), room: nearest(mate.position) };
    })
    .filter((each) => each.away > near && each.away < far && each.room > room && each.ahead > -back && isWayClear(from, each.mate.position, others))
    .map(({ mate, ahead, room: free }) => ({ mate, good: free + ahead * forward + (prefers.includes(mate.id) ? person : 0) }))
    .sort((one, two) => two.good - one.good);
  return best?.mate;
}
