import { cos, sin } from '../../core/trig.ts';
import type { MatchEvent, MatchState, PlayerState, Vec3 } from '../types.ts';

/** Something in play that was worth a second look: a car just missed another one. */
export interface CloseCall {
  type: 'close-call';
  /** Which kind: the id of a file in moments/. */
  moment: string;
  player: string;
  /** Whom they got the better of, by id. */
  past: readonly string[];
  /** Whether somebody did it by running, or with the ball while they were somewhere else. */
  of: 'runner' | 'ball';
  /** On the ground, where it happened. */
  at: Vec3;
  /** Which way they, or the ball, were going, 1 long and seen from above. */
  way: { x: number; z: number };
  /** From 0 for only just worth a mention to 1. Faster, closer and a sharper turn make it better. */
  good: number;
  /** How many dodges in a row this makes: 1 for one by itself. Losing the ball ends the row. */
  row: number;
}

/** What a moment can look at. */
export interface Scene {
  before: MatchState;
  now: MatchState;
  events: readonly MatchEvent[];
  /** The match as it was so many seconds ago, or as long ago as is remembered. */
  ago(seconds: number): MatchState;
  /** Every state from so long ago until now, the oldest first. */
  since(seconds: number): readonly MatchState[];
  /** What was found lately, this step included, the newest last. `step` is when. None from before that team lost the ball. */
  calls: readonly { step: number; call: CloseCall }[];
}

/** One kind of close call. It remembers nothing itself: everything it needs is in the scene. */
export interface Moment {
  id: string;
  /** All of them that there are at this step. The watcher leaves out those it has just had. */
  find(scene: Scene): (Omit<CloseCall, 'type' | 'moment' | 'row'> & { row?: number })[];
}

type Flat = { x: number; z: number };

export const far = (one: Flat, two: Flat) => Math.hypot(one.x - two.x, one.z - two.z);
/** From 0 to 1: how far `value` is on its way from `from` to `to`, which may be the smaller one. */
export const share = (value: number, from: number, to: number) => Math.min(1, Math.max(0, (value - from) / (to - from)));
export const onGround = ({ x, z }: Flat): Vec3 => ({ x, y: 0, z });
export const byId = ({ players }: MatchState, id: string | null) => players.find((each) => each.id === id);
/** Those with the ball. */
export const carriers = ({ players }: MatchState) => players.filter(({ ball }) => ball !== null);
/** Somebody who has just fallen over is no use as an opponent. */
export const canStop = ({ action }: PlayerState) => action !== 'stumble' && action !== 'fooled' && action !== 'celebrate';
export const against = ({ players }: MatchState, { team }: PlayerState) => players.filter((each) => each.team !== team);
/** Which way somebody runs, or faces when they stand. */
export function wayOf({ velocity: { x, z }, facing }: PlayerState): Flat {
  const speed = Math.hypot(x, z);
  return speed > 0.5 ? { x: x / speed, z: z / speed } : headedTo(facing);
}
const headedTo = (facing: number): Flat => ({ x: sin(facing), z: cos(facing) });
