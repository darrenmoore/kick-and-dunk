import type { MemoryIcon } from '../../presentation/graphics/result.ts';
import { byHer, byUs, longestRun, type Story } from './story.ts';

export interface Memory { icon: MemoryIcon; text: string }

export interface Remember {
  /** What there is to say, or nothing if it was not worth it this time. */
  find(story: Story, nameOf: (id: string) => string): Memory | undefined;
  /** The rarer, the higher, as for the words: of those she has not had for a while. */
  rare?: 1 | 2 | 3;
}

/** The one with the most, if that is at least `least`. */
function best(counts: Readonly<Record<string, number>>, least: number): [id: string, many: number] | undefined {
  const [first] = Object.entries(counts).sort(([, one], [, two]) => two - one);
  return first && first[1] >= least ? first : undefined;
}

const whole = (value: number) => Math.floor(value);

/**
 * One thing to remember, under the score, by id. A new one is one more entry, and a test in tests/unit/ending-words.test.ts.
 * Numbers are rounded down, so that nothing is ever said to be more than it was. Never something that went badly.
 */
export const remember = {
  'far-shot': {
    rare: 3,
    find(story) {
      const far = whole(Math.max(0, ...byHer(story).map(({ metres = 0 }) => metres)));
      return far >= 8 ? { icon: 'target', text: `You scored from ${far} metres!` } : undefined;
    },
  },
  'in-a-row': {
    rare: 3,
    find(story) {
      const run = longestRun(story.scores, ({ player }) => player === story.mine);
      return run >= 3 ? { icon: 'flame', text: `You scored ${run} in a row!` } : undefined;
    },
  },
  'team-in-a-row': {
    rare: 2,
    find(story) {
      const run = longestRun(story.scores, ({ team }) => team === story.team);
      return run >= 4 ? { icon: 'flame', text: `Your team scored ${run} in a row!` } : undefined;
    },
  },
  quick: {
    rare: 3,
    find(story) {
      const [first] = story.scores;
      const after = Math.ceil(first?.at ?? Infinity);
      return first?.player === story.mine && after <= 8 ? { icon: 'clock', text: `You scored after ${after} seconds!` } : undefined;
    },
  },
  hoops: {
    rare: 2,
    find(story) {
      const many = byHer(story).filter(({ type }) => type === 'hoop').length;
      return many >= 2 ? { icon: 'basketball', text: `You got ${many} hoops!` } : undefined;
    },
  },
  goals: {
    rare: 2,
    find(story) {
      const many = byHer(story).filter(({ type }) => type === 'goal').length;
      return many >= 2 ? { icon: 'football', text: `You got ${many} goals!` } : undefined;
    },
  },
  'long-hoops': {
    rare: 3,
    find(story) {
      const many = byHer(story).filter(({ type, long }) => type === 'hoop' && long).length;
      return many >= 1 ? { icon: 'basketball', text: many > 1 ? `${many} hoops from way out!` : 'A hoop from way out!' } : undefined;
    },
  },
  points: {
    rare: 2,
    find(story) {
      const points = byHer(story).reduce((sum, each) => sum + each.points, 0);
      return points >= 4 ? { icon: 'star', text: `You got ${points} points!` } : undefined;
    },
  },
  first: {
    find: ({ scores, mine }) => (scores[0]?.player === mine ? { icon: 'clock', text: 'You scored first!' } : undefined),
  },
  last: {
    find: ({ scores, mine }) => (scores.length > 1 && scores.at(-1)?.player === mine ? { icon: 'clock', text: 'You scored the last one!' } : undefined),
  },
  scorers: {
    rare: 2,
    find(story) {
      const many = new Set(byUs(story).flatMap(({ player }) => player ?? [])).size;
      return many >= 3 ? { icon: 'star', text: `${many} of you scored!` } : undefined;
    },
  },
  saves: {
    rare: 2,
    find({ saves, mine }, nameOf) {
      const most = best(saves, 3);
      return most && { icon: 'glove', text: `${most[0] === mine ? 'You' : nameOf(most[0])} made ${most[1]} saves!` };
    },
  },
  mate: {
    rare: 2,
    find(story, nameOf) {
      const counts: Record<string, number> = {};
      for (const { player } of byUs(story)) if (player && player !== story.mine) counts[player] = (counts[player] ?? 0) + 1;
      const most = best(counts, 2);
      return most && { icon: 'star', text: `${nameOf(most[0])} scored ${most[1]}!` };
    },
  },
  tackles: {
    rare: 2,
    find: ({ won, mine }) => ((won[mine] ?? 0) >= 3 ? { icon: 'boot', text: `You won the ball ${won[mine]} times!` } : undefined),
  },
  passes: {
    rare: 2,
    find: ({ passes }) => (passes >= 4 ? { icon: 'arrows', text: `${passes} good passes!` } : undefined),
  },
  ran: {
    find: ({ metres }) => (metres >= 100 ? { icon: 'shoe', text: `You ran ${whole(metres / 10) * 10} metres!` } : undefined),
  },
  ball: {
    find: ({ seconds }) => (seconds >= 15 ? { icon: 'football', text: `You had the ball for ${whole(seconds)} seconds!` } : undefined),
  },
} as const satisfies Readonly<Record<string, Remember>>;
