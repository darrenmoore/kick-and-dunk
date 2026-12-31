import type { Arena } from '../../content/arena.ts';
import type { MatchEvent, MatchState, PlayerState } from '../types.ts';

/** What a surprise can look at. */
export interface Look {
  state: MatchState;
  arena: Arena;
  /** From 0 to 1: how much of the match has gone, by the clock, or without one by the points of whoever is ahead. */
  gone: number;
  /** Seconds left in the whole match, if it has a clock and this is its last half. */
  left: number | undefined;
  /** Seconds of play since the last score. */
  quiet: number;
  /** The team that has fewer points, and how many it needs to catch up. */
  behind: { team: string; by: number } | undefined;
  /** The points of the best score there is. */
  mostPoints: number;
  /** 1 for a team that scores on the right, -1 on the left. */
  directionOf(team: string): number;
  /** Not in an element or behind something. */
  canBeReached(at: { x: number; z: number }): boolean;
  random(): number;
}

/** Whose it is, and who did it if it was one person. */
export interface Taken { team: string; player?: PlayerState }

/** One surprise. No code asks for one by its id: what is different is in here, or in `looks` in surprises.json. */
export interface Surprise {
  /** What there is in it: a full Hype bar for the team, or speed for whoever took it. */
  gives: 'hype' | 'speed';
  comingSeconds(): number;
  /** Seconds that it stays. 0 is over at once. */
  seconds(): number;
  /** Does not count as one of the two in a match. */
  onTop?: true;
  /** Comes whenever it is needed, also in a match that was to have none. Two in a match stay the most. */
  whenNeeded?: true;
  /** For everybody, so every team has to have a super, or one of them would run for nothing. */
  forAll?: true;
  /** Goes on through a goal and the kick-off after it. */
  staysAfterScore?: true;
  /** What the computer tries because of it. A place on the pitch it runs to by itself. */
  use?: 'hoop';
  /** Whether it may begin now. */
  fits(look: Look): boolean;
  /** Where on the pitch. Without one it is everywhere. Nothing if there is no room now. */
  place?(look: Look): { x: number; z: number } | undefined;
  /** Asked when it is about to be there. While it is not, it waits a little. */
  mayBegin?(look: Look, at: { x: number; z: number } | null): boolean;
  /** Asked in every step while it is there. */
  taken(look: Look, events: readonly MatchEvent[], at: { x: number; z: number } | null): Taken | undefined;
}
