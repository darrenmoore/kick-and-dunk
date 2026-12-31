import type { MoveNumbers } from '../../content/moves.ts';
import type { Random } from '../../core/random.ts';
import type { End, Point } from '../arena_shape.ts';
import type { Ball } from '../ball.ts';
import type { Runner } from '../player.ts';
import type { AnyButton, Command, Vec3 } from '../types.ts';
import type { World } from '../world.ts';

/** What a moment looks at. */
export interface Look {
  me: Runner;
  command: Command;
  /** The ball she has. */
  ball: Ball | undefined;
  balls: readonly Ball[];
  world: World;
  /** Where she scores, and who is against her. */
  ends: readonly End[];
  foes: readonly Runner[];
  /** Everybody else on her team. */
  mates: readonly Runner[];
  canTake(ball: Ball): boolean;
  /** Where a loose ball will be after each of the next steps. */
  pathOf(ball: Ball): readonly Vec3[];
}

/** When a move can be done, and with which button. */
export interface Moment {
  button: AnyButton;
  /** Needs a full bar, and empties it. */
  super?: true;
  /** Needs a friend, whom a lesson has to put there as well. */
  friend?: true;
  /** What she is holding down already as its moment comes. A lesson holds it for her. */
  holds?: AnyButton;
  /** Also in the air. */
  inAir?: true;
  /** The press only takes aim with the bar, and letting go starts it. */
  whenLetGo?: true;
  /** For a computer player: `now` if waiting would miss it, `never` if it comes by itself when they shoot. */
  bots?: 'now' | 'never';
  /** And what one who likes it best goes to look for: somebody to get past, a wall to pass against, or the hoop from close by. */
  seeks?: 'them' | 'wall' | 'hoop' | 'friend';
  /** Whatever would make a move impossible is asked here, or the hint promises something that the button does not do. */
  fits(look: Look, numbers: MoveNumbers): boolean;
}

/** What a rule can use and do. */
export interface Stage extends Look {
  numbers: MoveNumbers;
  random: Random;
  take(ball: Ball, held: 'feet' | 'hands'): void;
  /** `type` is the event it gives: `throw` at a hoop, `pass` to herself, otherwise `kick`. */
  send(ball: Ball, velocity: Vec3, type: 'kick' | 'pass' | 'throw'): void;
  /** As the button does without moves: at the hoop, or a short way if that is behind her. */
  throwIt(ball: Ball, command: Command): void;
  /** A keeper of that goal who has jumped up to the hoop knocks the ball out of her hands. */
  isKnockedOut(ball: Ball, end: End): boolean;
  /** She wants back what she has just passed to a friend. `came` is for when she gets it. */
  ask(came: () => void): void;
  /** A friend does this move with her. When theirs has worked, so has hers. */
  joins(mate: Runner, id: string): void;
  /** It came off: combo and Hype. */
  worked(): void;
}

/** Where she runs and how fast. `fly`: she keeps the speed that the rule gave her. Nothing: she steers. */
export type Steer = { to: Point; speed: number } | 'fly' | undefined;

/** What a rule gives back. All of it may be left out. Whatever it has to remember stays in its function. */
export interface Plan {
  /** In place of the one in the file. */
  windUp?: number;
  /** Once, after the wind-up. */
  act?(command: Command): void;
  steer?(command: Command, dt: number): Steer;
  /** Asked after `act`. Otherwise it is over after the recovery, and in any case then. */
  isOver?(): boolean;
  /** Another move follows straight from this one. */
  goesInto?(): void;
  /** Where she holds the ball. */
  place?(): Vec3;
  /** Where it takes her, for whoever draws it. */
  to?(): Point | null;
  /** Losing the ball before `act` ends it. */
  holdsBall?: boolean;
  /** Until `act` she is on her way to a ball in the air, and must not get it at her feet as she takes off. The end of the match waits for her too. */
  meetsBall?: boolean;
  /** Counts as a tackle for as long as it goes on. */
  tackles?: boolean;
  /** Goes over posts, ring and board just now, with the ball too. */
  flying?(): boolean;
  /** Goes through other players. */
  through?: boolean;
}

/** One way to do something with a ball. A move is one of these with its own numbers. It never refuses: that is for the moment. */
export type Rule = (stage: Stage) => Plan;

/** A move that is going on. */
export interface Doing extends Plan {
  id: string;
  /** Seconds. */
  time: number;
  windUp: number;
  recovery: number;
  hasActed: boolean;
}
