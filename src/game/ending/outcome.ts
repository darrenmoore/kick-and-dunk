import type { Character } from '../../content/character.ts';
import type { Result } from '../../presentation/graphics/result.ts';
import type { MatchState } from '../../simulation/types.ts';
import type { Plan, TwoPeople } from '../setup.ts';
import { quietStory, type Score, type Story } from './story.ts';

/** How a match ended for her, and everybody who was in it. */
export interface Outcome {
  result: Result;
  mine: Character;
  /** The rest of her team, and the other one. Keepers come last. */
  mates: readonly Character[];
  others: readonly Character[];
  /** What happened in it. */
  story: Story;
  /** When two people played: how, and who the other one is. `mine` is then whoever won, if they played each other. */
  two?: { how: TwoPeople; other: Character };
  /** The number it is kept as, once there is one. */
  game?: Promise<number>;
}

export function outcomeOf(
  { cast, mine: hers, teams, people = [hers], two }: Pick<Plan, 'cast' | 'mine' | 'teams'> & Partial<Pick<Plan, 'people' | 'two'>>,
  { score, clock }: Pick<MatchState, 'score' | 'clock'>,
  /** One for each person. */
  stories: readonly Story[] = [],
): Outcome {
  const teamOf = (who: string) => cast.find((each) => each.id === who)?.team;
  const id = (two === 'against' && clock?.winner ? people.find((who) => teamOf(who) === clock.winner) : undefined) ?? hers;
  const other = two && cast.find((each) => each.id !== id && people.includes(each.id));
  const story = stories.find((each) => each.mine === id);
  const mine = cast.find((each) => each.id === id);
  if (!mine) throw new Error(`Nobody in the match is called "${id}"`);
  const [left = mine.team, right = left] = teams;
  const winner = clock?.winner ?? null;
  const place = (who: Character) => (who === other ? 0 : who.role === 'keeper' ? 2 : 1);
  const keepersLast = [...cast].sort((one, next) => place(one) - place(next));
  const pointsOf = (team: string) => ({ team, score: score[team] ?? 0 });
  const [ours, theirs] = [score[mine.team] ?? 0, Object.entries(score).reduce((sum, [team, points]) => sum + (team === mine.team ? 0 : points), 0)];
  return {
    story: story ?? quietStory(id, mine.team, ours, theirs),
    result: {
      ending: winner === null ? 'drew' : winner === mine.team ? 'won' : 'lost',
      left: pointsOf(left),
      right: pointsOf(right),
    },
    ...(two && other ? { two: { how: two, other } } : {}),
    mine,
    mates: keepersLast.filter((each) => each.team === mine.team && each !== mine),
    others: keepersLast.filter((each) => each.team !== mine.team),
  };
}

const SAMPLES = { won: [7, 5], lost: [5, 7], drew: [6, 6] } as const;

/** Something to say about a match that never was: hers and theirs, taking turns. */
function sampleStory(mine: string, team: string, mate: string, ours: number, theirs: number): Story {
  const scores: Score[] = [];
  let ahead = 0;
  for (let i = 0; i < Math.max(ours, theirs); i++) {
    for (const [side, count] of [['other', theirs], [team, ours]] as const) {
      if (i >= count) continue;
      const after = ahead + (side === team ? 1 : -1);
      const hers = side === team && i % 3 < 2;
      scores.push({
        team: side, player: hers ? mine : side === team ? mate : null, type: 'goal', points: 1, long: false,
        metres: hers ? 7 + i : undefined, at: 12 + scores.length * 14, golden: false, before: ahead, after,
      });
      ahead = after;
    }
  }
  return { ...quietStory(mine, team, ours, theirs), scores, saves: { [mate]: 4 }, won: { [mine]: 5 }, passes: 9, metres: 646, seconds: 71 };
}

/** An ending without a match before it, for looking at. Anything it does not know is a win. */
export function sampleOutcome(plan: Parameters<typeof outcomeOf>[0], wanted: string | null): Outcome {
  const [left = '', right = ''] = plan.teams;
  const [ours, theirs] = SAMPLES[wanted === 'lost' || wanted === 'drew' ? wanted : 'won'];
  const winner = ours === theirs ? null : ours > theirs ? left : right;
  const mate = plan.cast.find(({ id, team }) => team === left && id !== plan.mine)?.id ?? plan.mine;
  return outcomeOf(plan, {
    score: { [left]: ours, [right]: theirs },
    clock: { phase: 'over', phaseTime: 0, half: 1, seconds: 0, golden: false, winner },
  }, [sampleStory(plan.mine, left, mate, ours, theirs)]);
}
