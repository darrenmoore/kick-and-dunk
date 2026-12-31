import type { Arena } from '../content/arena.ts';
import type { Timing } from './shot.ts';

/** Metres. +X runs to the right-hand goal, +Z to the camera, +Y up. */
export interface Vec3 { x: number; y: number; z: number }

export type Side = 'left' | 'right';

/** Every button that does something on the pitch. */
export type AnyButton = 'pass' | 'shoot' | 'special' | 'run';

/** What one player is asked to do this step. A person, the computer and a test all play through this. */
export interface Command {
  /** Which way to run, seen from above. Longer than 1 counts as 1; half-way on a stick is a walk. */
  move: { x: number; z: number };
  /** Whether each is held down. The simulation works out presses and releases by itself. */
  pass: boolean;
  shoot: boolean;
  special: boolean;
  /** Faster for as long as it is held and there is energy left. */
  run: boolean;
  /** A press takes over a teammate, for people who have chosen that. */
  switch?: boolean;
}

export interface MatchSetup {
  arena: Arena;
  seed: number;
  players: readonly { id: string; team: string; role: 'player' | 'keeper' }[];
  /**
   * The ends each team scores in. Aim help only leans towards these, and a score there is theirs whoever
   * touched the ball last. Practice gives one team both ends.
   */
  attacks: Readonly<Record<string, readonly Side[]>>;
  points: { goal: number; hoop: number; longHoop: number };
  /** Clock, kick-offs and an end. Left out for practice, which goes on for ever. */
  rules?: MatchRules;
  /** How many balls. One if left out. */
  balls?: number;
  /** Quiet help for whoever is losing. Left out for none at all, as between two people. */
  assist?: Assist;
  /** Who gets help to run to the ball: people, and never the computer. See receive.ts. Left out, nobody does. */
  helped?: readonly string[];
  /** Who may take over a teammate in the middle of play. Left out, nobody does. See switching.ts. */
  switching?: Switching;
  /** The moves of each team, by id: see content/moves/. Of two for the same moment, the first is used. Left out, nobody has any. */
  moves?: Readonly<Record<string, readonly string[]>>;
  /** By player, the move that somebody the computer steers likes best, such as a captain. They look for chances to do it. */
  favourites?: Readonly<Record<string, string>>;
  /** Something unexpected may happen. `last` is what there was in the match before, which does not come again. Left out, nothing does. See surprises/. */
  surprises?: { last: readonly string[] };
  /** After a score by one of these it goes on sooner: the other side, against a person. */
  quickAfter?: readonly string[];
}

export interface Switching {
  /** Everybody who is played by a person, also those who never change: nobody else may take their player. */
  people: readonly string[];
  /** By person: with a button, or `itself` for also becoming whoever they pass to. Whoever is not in it stays who they are. */
  how: Readonly<Record<string, 'button' | 'itself'>>;
}

/** Everything from 0 to 1, as it was after earlier matches. The match goes on from there: see assist.ts. */
export interface Assist {
  /** By person. All of them are on one team. */
  help: Readonly<Record<string, number>>;
  /** How much better the other team is than it should be, because it lost easily again and again. */
  sharper: number;
  /** Stays as it is for the whole match. */
  fixed?: boolean;
}

export interface MatchRules {
  halves: number;
  /** 0 for no clock. */
  secondsPerHalf: number;
  /** First to this many points wins. 0 for no target. */
  targetScore: number;
  draw: 'golden-goal' | 'none';
}

/**
 * `kick-off`: everyone is back in place and waiting for the whistle; nobody can move. `scored`: the moment after a
 * score. `over`: finished, though they can still run about.
 */
export type Phase = 'kick-off' | 'play' | 'scored' | 'over';

/** How a match with rules is going. */
export interface Clock {
  phase: Phase;
  /** Seconds since this phase began. */
  phaseTime: number;
  /** Counted from 1. */
  half: number;
  /** Seconds left in this half. Counts up instead when the half has no length, or in golden goal. */
  seconds: number;
  golden: boolean;
  /** Seconds until the whistle, during a kick-off. Long enough for 3-2-1 before each half, short after a score. */
  startsIn?: number;
  /** Set when it is over. Null is a draw. */
  winner: string | null;
}

/** What a player is in the middle of. `run` covers standing still. */
export type Action = 'run' | 'kick' | 'pass' | 'flick' | 'throw' | 'jump' | 'celebrate' | 'tackle' | 'stumble' | 'dive' | 'touch' | 'spread' | 'fooled' | 'move';

/** What a keeper did wrong: dived the wrong way, dived before the shot, or let it through their legs. */
export type Mistake = 'wrong-way' | 'early' | 'legs';

export interface PlayerState {
  readonly id: string;
  readonly team: string;
  readonly role: 'player' | 'keeper';
  /** Between the feet. y is 0 on the ground. */
  position: Vec3;
  velocity: Vec3;
  /** Radians, as for rotation.y: 0 faces the camera, a quarter turn faces the right-hand goal. */
  facing: number;
  action: Action;
  /** Seconds since the action began. */
  actionTime: number;
  /** The ball this player has, by id. */
  ball: number | null;
  /** From 0 to 1 while a shot is being charged. `bestMoment()` in shot.ts says when to let go. */
  charge: number;
  /** What is left for running faster, from 0 to 1. */
  energy: number;
  /** Seconds left of what was in a present: faster, and never tired. */
  quick: number;
  /** Running faster now. */
  sprinting: boolean;
  /** The move going on. `through` is 0 to 1 while winding up and 1 to 2 after it. `to` is where it takes them. */
  move: { id: string; through: number; to: { x: number; z: number } | null } | null;
  /** The move that each button would start now. */
  can: Partial<Record<AnyButton, string>>;
}

/** One for each team that has moves. */
export interface Hype {
  /** From 0 to 1. A full bar is one super. */
  full: number;
  /** Different moves in a row, the last of them, and the seconds until they are forgotten. */
  count: number;
  last: string | null;
  left: number;
  /** How often the last move has come since it was worth all of its points. */
  worn: number;
}

/**
 * What the pass button does for whoever has the ball: gives it to a teammate, plays it off a wall and back, or kicks it a long
 * way up the pitch, which is for keepers. `keep` is only a little touch, because there is nobody to pass to.
 */
export type PassKind = 'mate' | 'wall' | 'long' | 'keep';

export interface BallState {
  readonly id: number;
  /** The middle of the ball. */
  position: Vec3;
  velocity: Vec3;
  /** Radians a second about each axis. Only for drawing it rolling. */
  spin: Vec3;
  /** `free` is loose and moved by the physics; otherwise it goes where its player takes it. */
  held: 'free' | 'feet' | 'hands';
  holder: string | null;
  lastTouch: string | null;
  /** False from scoring until it is put back, so one ball cannot score twice. */
  live: boolean;
}

export interface MatchState {
  /** Steps since the start. Time in seconds is this over cfg('game.simulation.stepsPerSecond'). */
  tick: number;
  players: PlayerState[];
  balls: BallState[];
  score: Record<string, number>;
  /** Null in practice. */
  clock: Clock | null;
  /** Quiet help now, by person, and how much sharper the others are. Nothing on the screen may give it away. */
  help: Record<string, number>;
  sharper: number;
  /** By team. */
  hype: Record<string, Hype>;
  /** By person, where they are being helped to meet a pass that is meant for them. */
  meeting: Record<string, Meeting>;
  /** By player, the friend who gave them the ball and wants it straight back. */
  asks: Record<string, string>;
  /** What is happening now that nobody asked for, or about to: `coming` is the warning. */
  surprise: SurpriseNow | null;
  /** From 0 to 1: how long nobody has tried anything. See dragging.ts. */
  dragging: number;
  /** By person, whom they are playing, if that is not their own player. Ask `steeredBy()` and `personOf()` in steering.ts. */
  plays: Record<string, string>;
  /** By person, the teammate they would take over with a press now. */
  next: Record<string, string>;
}

/** `at` is where it lies, for one that has a place. `left` is how long until it is there, or how long it stays. */
export interface SurpriseNow { id: string; stage: 'coming' | 'here'; at: { x: number; z: number } | null; left: number }

/** A place on the ground, and the seconds until this ball is there. */
export interface Meeting { ball: number; x: number; z: number; seconds: number }

/** Everything worth seeing or hearing, in the order it happened. Strength is from 0 to 1. */
export type MatchEvent =
  /** `timing` is only there for a shot that was let go at the best moment, or too late, and `move` only if a move sent it. */
  | { type: 'kick' | 'pass' | 'throw'; player: string; ball: number; strength: number; at: Vec3; timing?: Timing; move?: string }
  /** Took the ball to feet or hands, or flicked it up from one to the other. */
  | { type: 'control' | 'catch' | 'flick'; player: string; ball: number; at: Vec3 }
  /** Pressed pass with nobody to pass to. The ball stays with them. */
  | { type: 'touch'; player: string; ball: number; at: Vec3 }
  /** The ball hit something. The net is behind the goal; `rim` is the hoop and `board` its backboard. */
  | { type: 'bounce' | 'wall' | 'post' | 'rim' | 'board' | 'net'; ball: number; strength: number; at: Vec3 }
  /** One of the arena's own pieces did something to a ball or a player. */
  | { type: 'element'; piece: string; at: Vec3 }
  | { type: 'jump' | 'land' | 'dive' | 'sprint'; player: string }
  /** Went in for the ball. `from` is who lost it, or null if it missed. */
  | { type: 'tackle'; player: string; from: string | null; at: Vec3 }
  | { type: 'stumble'; player: string }
  /** A keeper stopped a shot that was going in. */
  | { type: 'save'; player: string; ball: number; at: Vec3 }
  /** A goal, and this keeper's own silly mistake. It comes right after the goal. */
  | { type: 'fooled'; player: string; how: Mistake; at: Vec3 }
  /** Quiet help changed at a kick-off. For the owner and saved games: nobody may see or hear it. */
  | { type: 'assist'; player: string; help: number; sharper: number }
  /** A person goes on as somebody else of their team, or is their own player again at a kick-off. */
  | { type: 'switch'; person: string; from: string; player: string }
  | { type: 'whistle'; why: 'kick-off' | 'half-time' | 'golden-goal' | 'full-time' }
  | { type: 'over'; winner: string | null }
  | { type: 'goal' | 'hoop'; side: Side; team: string; player: string | null; points: number; long: boolean; ball: number; at: Vec3; move?: string }
  /** Very nearly: over the bar, off the post, or round the rim and out. */
  | { type: 'near-miss'; side: Side; ball: number }
  /** A ball is back in play after a score, or after being rescued from somewhere it could not get out of. */
  | { type: 'ball-in'; ball: number; at: Vec3 }
  /** A move begins, and `act` is the moment the ball is hit or let go. */
  | { type: 'move'; stage: 'start' | 'act'; move: string; player: string; at: Vec3 }
  /** A move came off. `count` is how many different ones in a row, and `points` what it was worth for Hype. Never for a super. */
  | { type: 'trick'; move: string; player: string; team: string; count: number; points: number; at: Vec3 }
  | { type: 'hype-full'; team: string }
  /** Something unexpected: it comes, it is there, and then somebody has it or it goes away. */
  | { type: 'surprise'; stage: 'coming' | 'here' | 'gone'; surprise: string; at?: Vec3 }
  | { type: 'surprise'; stage: 'taken'; surprise: string; at?: Vec3; team: string; player?: string }
  /** Ran or jumped into a high ball, without a press. */
  | { type: 'knock'; player: string; ball: number; at: Vec3 };

export interface Match {
  /** Plain data that can be copied with structuredClone(). Read it, never write to it. */
  readonly state: MatchState;
  /** What the pass button would do for this player now, the way they face. Null without the ball. Changes nothing. */
  passNow(player: string): PassKind | null;
  /**
   * Moves on by exactly one step. Players without a command stand still. The same setup and commands
   * always give the same result.
   */
  step(commands: Readonly<Record<string, Command>>): MatchEvent[];
}
