import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import type { Point } from '../arena_shape.ts';
import type { Intent, Mind } from './mind.ts';
import { apart, type Sight } from './sight.ts';
import { bestMate } from './team.ts';
import type { Tricks } from './tricks.ts';

/** Metres. Somebody further away than this is no reason to do anything. */
const CLOSE = 3.4;
const COMING = 6;

/** What a team likes to do on the way to the goal: play it off the wall or back to the keeper, swerve, show off. */
export function createFlair(arena: Arena, mind: Mind, tricks: Tricks) {
  /** Made up afresh each time it gets the ball, and each used once. */
  let likes = { wall: false, keeper: false, early: false, fromHands: false, showsOff: false };
  let side = 1;
  let swervesUntil = 0;
  let juggles: number | null = null;
  let gotAt = 0;

  const isPlayer = ({ role }: { role: string }) => role === 'player';
  /** Near the goal it is time to shoot. Whoever still ran along the wall there would never come close enough, and stand still for ever. */
  const isFar = ({ me, theirs }: Sight) => apart(me.position, { x: theirs.goal.x, z: 0 }) > CLOSE * 2;
  const isNear = ({ me, foes }: Sight, metres: number) => foes.some((foe) => isPlayer(foe) && apart(foe.position, me.position) < metres);

  return {
    start(sight: Sight): void {
      const { passing, tricks: { showsOff } } = mind.skill;
      const wants = (chance: number) => mind.random() < chance;
      likes = { wall: wants(passing.wallPass), keeper: wants(passing.toKeeper), early: wants(passing.early), fromHands: wants(passing.fromHands), showsOff: wants(showsOff) };
      if (tricks.looksFor('wall', sight.now)) likes.wall = true;
      side = sight.me.position.z > 0 ? 1 : -1;
      swervesUntil = 0;
      juggles = null;
      gotAt = sight.now;
    },

    /** Something to do with the ball now, if there is a moment for it. */
    now(sight: Sight, pressed: boolean): Intent | undefined {
      const { me, ball, foes, mates, theirs, now } = sight;
      const at = me.position;
      const ahead = { x: at.x + theirs.direction * 2, z: at.z };
      if (juggles !== null) {
        if (ball.held !== 'hands') juggles = null;
        else return now < juggles && !pressed ? { note: 'show off', to: ahead, pace: 0.6 } : { note: 'put it down again', to: ahead, tap: 'special' };
      }
      const { wall, keeper, early, fromHands, showsOff } = likes;
      const inHands = ball.held === 'hands';
      const free = ((inHands ? fromHands : early) || pressed) && now > gotAt + cfg('ai.play.pass.looksSeconds') ? bestMate({ from: ball.position, mates, foes, direction: theirs.direction, prefers: mind.people() }) : undefined;
      if (free) return { note: 'pass', aim: free.position, tap: 'pass' };
      // Everything below is for the feet.
      if (inHands) return undefined;
      if (wall && isNear(sight, COMING) && isFar(sight) && arena.pitch.width / 2 - Math.abs(at.z) < cfg('game.wallPass.near')) {
        likes.wall = false;
        return { note: 'wall pass', aim: { x: at.x + theirs.direction, z: at.z + side }, tap: 'pass' };
      }
      const back = keeper && pressed && mates.find((mate) => mate.role === 'keeper' && apart(mate.position, at) < cfg('game.aim.keeperNear'));
      if (back) {
        likes.keeper = false;
        return { note: 'back to the keeper', aim: back.position, tap: 'pass' };
      }
      if (showsOff && !isNear(sight, CLOSE)) {
        likes.showsOff = false;
        juggles = now + cfg('ai.play.jugglesSeconds');
        return { note: 'show off', to: ahead, tap: 'special' };
      }
      return undefined;
    },

    /** Where to run instead of straight to a place: along the wall for somebody who will use it, or to and fro past people. */
    way(sight: Sight, to: Point): Point {
      const { me: { position: at }, now } = sight;
      if (likes.wall && isFar(sight)) return { x: sight.theirs.goal.x, z: side * (arena.pitch.width / 2 - 1.2) };
      const { swerves } = mind.skill.tricks;
      if (swerves <= 0 || !isNear(sight, COMING)) return to;
      if (now > swervesUntil) {
        side = -side;
        swervesUntil = now + cfg('ai.play.swerveSeconds') * (0.6 + 0.8 * mind.random());
      }
      const edge = arena.pitch.width / 2 - 0.8;
      return { x: at.x + Math.sign(to.x - at.x) * 2, z: Math.max(-edge, Math.min(edge, at.z + (to.z - at.z) * 0.3 + side * swerves)) };
    },
  };
}
export type Flair = ReturnType<typeof createFlair>;
