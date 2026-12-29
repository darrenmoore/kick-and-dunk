import type { MatchEvent } from '../../simulation/types.ts';

/**
 * What the country files name already and the game cannot do yet. Nothing is ever said to her about a move or a gold stamp that is not in
 * here, so 030 only has to add an entry for the screens to show it.
 */

/** Moves that can be learnt, by the id that a country file uses, with their name on the screen. */
export const MOVES: Readonly<Record<string, { name: string }>> = {};

/** Listens to one match, and answers in the end whether she did what the gold stamp is for. */
export interface GoldRule {
  begin(mine: string): { onEvent(event: MatchEvent): void; done(): boolean };
}
export const GOLD_RULES: Readonly<Record<string, GoldRule>> = {};

export const moveCalled = (id: string | undefined) => (id !== undefined && Object.hasOwn(MOVES, id) ? MOVES[id] : undefined);
export const goldRule = (id: string | undefined) => (id !== undefined && Object.hasOwn(GOLD_RULES, id) ? GOLD_RULES[id] : undefined);
