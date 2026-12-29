import type { ClipId } from './clips.ts';

/** What somebody can do after they scored. All go round and round, because how long there is for it is up to the match. */
export const GOAL_DANCES = ['celebrate', 'airGuitar', 'floss', 'starJumps', 'chicken', 'robot', 'penguin', 'disco'] as const satisfies readonly ClipId[];

/**
 * Another dance after every goal, in turns. `first` is where to begin, so that two players do not go through them together.
 * Ask it as often as you like, and say `next` when a new one has gone in.
 */
export function createGoalDance(first = 0): (next: boolean) => ClipId {
  let goals = first - 1;
  return (next) => {
    if (next) goals++;
    return GOAL_DANCES[Math.max(0, goals) % GOAL_DANCES.length] ?? 'celebrate';
  };
}
