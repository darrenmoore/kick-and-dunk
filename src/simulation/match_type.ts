import { matchType } from '../content/lookup.ts';
import { isLevel, type Level } from './ai/numbers.ts';
import type { MatchSetup } from './types.ts';

/** What a match type from content/config/match-types.json means for a match. The usual one if no id is given. */
export function matchFor(id?: string): Required<Pick<MatchSetup, 'points' | 'rules'>> & { difficulty: Level; playersPerSide: number } {
  const { points, halves, minutesPerHalf, targetScore, draw, difficulty, playersPerSide } = matchType(id);
  if (draw !== 'golden-goal' && draw !== 'none') throw new Error(`Unknown kind of draw "${draw}"`);
  if (!isLevel(difficulty)) throw new Error(`Unknown difficulty "${difficulty}"`);
  return { points, rules: { halves, secondsPerHalf: minutesPerHalf * 60, targetScore, draw }, difficulty, playersPerSide };
}
