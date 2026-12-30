import type { Random } from '../../core/random.ts';
import type { Point } from '../arena_shape.ts';
import type { Button } from '../player.ts';
import type { Skill } from './numbers.ts';

/** What a bot has decided to do this step. */
export interface Intent {
  /** For the debug view: what it is trying to do. */
  note: string;
  /** Where to run to, or none to stand still. */
  to?: Point;
  /** `to` is a place to wait at: near enough is there, and then it turns to look at the ball. */
  wait?: true;
  /** From 0 to 1: a walk or a run. */
  pace?: number;
  /** A moment for running faster. Whether it does is up to its `running`. */
  rush?: boolean;
  /** Which way to steer while pressing a button, if that is not where it is running. */
  aim?: Point;
  /** `tap` presses once; `hold` keeps it down for as long as it is asked for. */
  tap?: Button;
  hold?: Button;
}

/** Everything a behaviour may use besides what it sees. `skill` is another one at every step, so do not keep hold of it. */
export interface Mind {
  random: Random;
  skill: Skill;
  /** Whoever is played by a person now. */
  people(): readonly string[];
}

export const between = (random: Random, { near, far }: { near: number; far: number }) => near + (far - near) * random();
