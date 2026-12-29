import { MathUtils } from 'three';
import { cfg } from '../../content/config.ts';
import type { Move } from '../../content/moves.ts';
import { momentCalled } from '../../simulation/moves/moments.ts';
import type { BallState, MatchState, PlayerState } from '../../simulation/types.ts';
import { type ClipId, clips } from '../animation/clips.ts';

/**
 * What a move looks like besides what its own file says: an entry in `effects.moves` in effects.json, by the id of the move. Everything may be
 * left out, and so may the whole entry: a new move then has the clip and the effects of its file, and nothing more.
 */
export interface MoveLook {
  /** Take turns, in place of the one in its file. All of them hit the ball at its `contact`. */
  clips?: readonly string[];
  /** Metres that the ball rises by itself while she winds up. */
  floats?: number;
  /** Effects where the ball is as it is sent off, in place of the one in its file, on the ground under it, and at her feet when she lands. `strength` is from 0 to 1. */
  act?: readonly string[];
  ground?: readonly string[];
  land?: readonly string[];
  strength?: number;
  /** What the ball draws behind it until somebody has it (`comet` or `rainbow`), and what is left on the ground (`skid`, or the name of an effect). */
  ball?: string;
  mark?: string;
  /** Streaks of light behind her, and pale copies of her. */
  lines?: number;
  ghosts?: boolean;
  /** A ring on the ground where it takes her. Only she sees her own. */
  ring?: boolean;
  /** Real seconds that everything all but stands still as the ball is hit, and how hard the camera shakes, where 1 is a goal. */
  stop?: number;
  shake?: number;
}

const NONE: MoveLook = {};

export function lookOf(id: string): MoveLook {
  const looks: Readonly<Record<string, MoveLook>> = cfg('effects.moves');
  return (Object.hasOwn(looks, id) ? looks[id] : undefined) ?? NONE;
}

/** Its file, or nothing if there is no such move, as in an old saved game. */
export function moveOf(id: string): Move | undefined {
  const all = cfg('moves');
  return Object.hasOwn(all, id) ? all[id] : undefined;
}

export const isSuper = (id: string): boolean => momentCalled(moveOf(id)?.moment ?? '')?.super === true;
/** One that is offered only while the ball is in the air. */
export const isForTheAir = (id: string): boolean => {
  const moment = momentCalled(moveOf(id)?.moment ?? '');
  return moment?.button === 'shoot' && moment.inAir === true;
};

const isClip = (id: string): id is ClipId => Object.hasOwn(clips, id);
/** The clips of a move, in turns. One that does not exist is a kick. */
export function clipsOf(id: string): ClipId[] {
  const named = (lookOf(id).clips ?? [moveOf(id)?.clip ?? '']).filter(isClip);
  return named.length ? named : ['kick'];
}

/** How far a move has got between two steps: 0 to 1 until it happens, and 1 to 2 after that. */
export function throughOf(before: PlayerState, { move }: PlayerState, share: number): number | undefined {
  if (!move) return undefined;
  const from = before.move?.id === move.id && before.move.through <= move.through ? before.move.through : move.through;
  return MathUtils.lerp(from, move.through, share);
}

/** Match seconds since it happened. */
export const sinceAct = (id: string, through: number): number => Math.max(0, through - 1) * (moveOf(id)?.numbers.recovery ?? 0);

/** Seconds for a ball that was drawn higher than it is to be where it is. */
const SETTLES = 0.12;

/** How many metres above its own place a ball is drawn, because it floats up in front of whoever winds up a Rocket Kick. */
export function floatOf(before: MatchState, now: MatchState, { held, holder, lastTouch }: BallState, share: number): number {
  const i = now.players.findIndex(({ id }) => id === (held === 'free' ? lastTouch : holder));
  const player = now.players[i];
  if (!player?.move || held === 'hands') return 0;
  const { floats = 0 } = lookOf(player.move.id);
  const through = throughOf(before.players[i] ?? player, player, share) ?? 0;
  if (!floats) return 0;
  if (held === 'feet') return floats * MathUtils.smoothstep(through, 0.05, 0.5);
  return floats * (1 - MathUtils.smoothstep(sinceAct(player.move.id, through), 0, SETTLES));
}
