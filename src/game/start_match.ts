import { type Computer, createBots } from '../simulation/ai/bot.ts';
import { createMatch } from '../simulation/match.ts';
import type { Command, Match, MatchSetup, MatchState } from '../simulation/types.ts';

/**
 * Everything a match is made from. It is kept with a saved game, and the same recipe with the same presses gives the same
 * match. So whatever else changes how a match goes belongs in here, or old games will not play out the same.
 */
export interface Recipe {
  setup: MatchSetup;
  /** Who are steered by people. */
  people: readonly string[];
  /** The computer steers everybody else. Left out when there is nobody else. */
  computer?: Computer;
}

export interface Running {
  recipe: Recipe;
  match: Match;
  /** What everybody but the people does this step. Once for each step. */
  others(state: MatchState): Record<string, Command>;
}

/** The only way a match is started, for playing and for playing a saved one again. */
export function startMatch(recipe: Recipe): Running {
  const { setup, people, computer } = recipe;
  const bots = computer && createBots(setup, { people, ...computer });
  return { recipe, match: createMatch(setup), others: (state) => bots?.commands(state) ?? {} };
}
