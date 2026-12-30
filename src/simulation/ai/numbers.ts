import { cfg } from '../../content/config.ts';
import { helpOf } from '../assist.ts';
import type { MatchState } from '../types.ts';

/** How good a team is and what it likes to do, each from 0 to 1. `difficulty.means` says what 0 and 1 are for each. */
export type Numbers = { readonly [N in keyof ReturnType<typeof cfg<'difficulty.means'>>]: number };
export type Level = keyof ReturnType<typeof cfg<'difficulty.levels'>>;
export type Style = keyof ReturnType<typeof cfg<'difficulty.styles'>>;

/** Whether a word from a file or the address, such as a match type's difficulty, is one of those in difficulty.json. */
export const isLevel = (word: string): word is Level => Object.hasOwn(cfg('difficulty.levels'), word);
export const isStyle = (word: string): word is Style => Object.hasOwn(cfg('difficulty.styles'), word);
export const levelIds = (): string[] => Object.keys(cfg('difficulty.levels'));
export const styleIds = (): string[] => Object.keys(cfg('difficulty.styles'));

/** A level is all nine. A style is only what a team likes to do, laid over it. */
export const numbersOf = (level: Level, style?: Style): Numbers => ({ ...cfg(`difficulty.levels.${level}`), ...(style && cfg(`difficulty.styles.${style}`)) });

const share = (value: number) => Math.max(0, Math.min(1, value));

/** As much of a match as the numbers go by. */
export type Now = Pick<MatchState, 'help' | 'sharper'>;

const most = (state: Now, people: readonly string[]) => Math.max(0, ...people.map((id) => helpOf(state, id)));

/**
 * A person with friends from the computer needs less help, because those friends are as good as the others, and the others also have her to play against.
 * So the friends aim worse, their keeper is worse, and the others help each other and go after the ball more. `friends` counts no keeper. Without any, nothing changes.
 */
export function withFriends(numbers: Numbers, { friends, level, who }: { friends: number; level: Level; who: 'friend' | 'their keeper' | 'the others' }): Numbers {
  const { keeper, aim, help, strength } = cfg('ai.withFriends');
  const by = ({ first, next }: { first: number; next: number }) => (friends > 0 ? (first + next * (friends - 1)) * strength[level] : 0);
  if (who === 'friend') return { ...numbers, aim: share(numbers.aim - by(aim)) };
  if (who === 'their keeper') return { ...numbers, keeper: share(numbers.keeper - by(keeper)) };
  return { ...numbers, reactions: share(numbers.reactions + by(help)), chasing: share(numbers.chasing + by(help)) };
}

/** The keeper behind somebody who gets help. */
export const behind = (numbers: Numbers, state: Now, people: readonly string[]): Numbers =>
  ({ ...numbers, keeper: share(numbers.keeper + most(state, people) * cfg('difficulty.assist.gives.keeper')) });

/** The other team, when somebody on ours gets help, or has it too easy. */
export function against(numbers: Numbers, state: Now, people: readonly string[]): Numbers {
  const { takes, sharpens, strength } = cfg('difficulty.assist');
  const help = most(state, people);
  const sharper = state.sharper * strength;
  const more = sharper * sharpens.howGood;
  return {
    ...numbers,
    reactions: share(numbers.reactions + more - help * takes.reactions),
    aim: share(numbers.aim + more),
    keeper: share(numbers.keeper + more - help * takes.keeper),
    memory: share(numbers.memory + more),
    chasing: share(numbers.chasing + sharper * sharpens.chasing),
    running: share(numbers.running + sharper * sharpens.running),
    passing: share(numbers.passing - help * takes.passing),
  };
}

type Span = { readonly none: number; readonly full: number };
type Mixed<G> = { readonly [K in keyof G]: number };

function mix<G extends Readonly<Record<string, Span>>>(group: G, by: number): Mixed<G> {
  return Object.fromEntries(Object.entries(group).map(([name, { none, full }]) => [name, none + (full - none) * by])) as Mixed<G>;
}

/** Everything the numbers mean, under the name of the number that decides it. */
export function skillOf(numbers: Numbers) {
  const { reactions, aim, keeper, memory, chasing, passing, hoops, tricks, running } = cfg('difficulty.means');
  return {
    reactions: mix(reactions, numbers.reactions),
    aim: mix(aim, numbers.aim),
    keeper: mix(keeper, numbers.keeper),
    memory: mix(memory, numbers.memory),
    chasing: mix(chasing, numbers.chasing),
    passing: mix(passing, numbers.passing),
    hoops: mix(hoops, numbers.hoops),
    tricks: mix(tricks, numbers.tricks),
    running: mix(running, numbers.running),
  };
}
export type Skill = ReturnType<typeof skillOf>;
