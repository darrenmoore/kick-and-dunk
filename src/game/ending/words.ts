import type { Result } from '../../presentation/graphics/result.ts';
import { byHer, byThem, byUs, longestRun, mostBehind, type Story, winningScore } from './story.ts';

/** What the match was, and how many she has now won one after another on this computer, this one included. */
export interface About { story: Story; inARow: number }

export interface Words {
  text: string;
  ending: Result['ending'];
  /**
   * Whether it is true. What it says has to be exactly what happened, so there is a test for each. Without this it can
   * always be said, and is only for when nothing better fits.
   */
  fits?(about: About): boolean;
  /** The rarer, the higher. Of those she has not heard for a while, the rarest is said. 1 if left out. */
  rare?: 1 | 2 | 3;
  /** For the few that only a match like that can say: before anything else, even if she had it not long ago. */
  first?: true;
}

/** Seconds before the end, and after the first whistle. */
const LATE = 10, START = 10;
const margin = ({ ours, theirs }: Story) => ours - theirs;
const hers = (story: Story, type: 'goal' | 'hoop') => byHer(story).filter((score) => score.type === type).length;
const scorers = (story: Story) => new Set(byUs(story).flatMap(({ player }) => player ?? [])).size;
const savesOf = ({ saves }: Story) => Object.values(saves).reduce((sum, many) => sum + many, 0);
const wonGolden = (story: Story, type: 'goal' | 'hoop') => {
  const score = winningScore(story);
  return score?.golden === true && score.type === type;
};
/** In the last seconds of the last half, and it was the one that won it. */
const wonLate = (story: Story, within: number) => (winningScore(story)?.left ?? Infinity) <= within;

/** The big words over an ending, by id. A new one is one more entry, and a test in tests/unit/ending-words.test.ts. */
export const words = {
  // Won
  'golden-goal': { text: 'Golden goal!', ending: 'won', rare: 3, first: true, fits: ({ story }) => wonGolden(story, 'goal') },
  'golden-hoop': { text: 'Golden hoop!', ending: 'won', rare: 3, first: true, fits: ({ story }) => wonGolden(story, 'hoop') },
  buzzer: { text: 'Last second!', ending: 'won', rare: 3, first: true, fits: ({ story }) => wonLate(story, 1) },
  'just-in-time': { text: 'Just in time!', ending: 'won', rare: 3, first: true, fits: ({ story }) => margin(story) === 1 && wonLate(story, LATE) },
  comeback: { text: 'What a comeback!', ending: 'won', rare: 3, first: true, fits: ({ story }) => mostBehind(story) >= 3 },
  'five-in-a-row': { text: 'Unstoppable!', ending: 'won', rare: 3, fits: ({ inARow }) => inARow >= 5 && inARow % 5 === 0 },
  'huge-win': { text: 'Huge win!', ending: 'won', rare: 3, fits: ({ story }) => margin(story) >= 10 },
  'big-win': { text: 'Big win!', ending: 'won', rare: 2, fits: ({ story }) => margin(story) >= 5 },
  'nobody-past': { text: 'Nobody got past!', ending: 'won', rare: 2, fits: ({ story }) => story.theirs === 0 },
  'hoop-machine': { text: 'Hoop machine!', ending: 'won', rare: 2, fits: ({ story }) => hers(story, 'hoop') >= 3 },
  'goal-machine': { text: 'Goal machine!', ending: 'won', rare: 3, fits: ({ story }) => hers(story, 'goal') >= 5 },
  'hat-trick': { text: 'Hat-trick!', ending: 'won', rare: 2, fits: ({ story }) => hers(story, 'goal') >= 3 },
  'both-ways': { text: 'Goals and hoops!', ending: 'won', rare: 1, fits: ({ story }) => hers(story, 'goal') >= 1 && hers(story, 'hoop') >= 1 },
  'way-out': { text: 'From way out!', ending: 'won', rare: 2, fits: ({ story }) => byHer(story).some(({ type, long }) => type === 'hoop' && long) },
  'on-fire': { text: 'On fire!', ending: 'won', rare: 2, fits: ({ story }) => longestRun(story.scores, ({ team }) => team === story.team) >= 5 },
  'flying-start': { text: 'Flying start!', ending: 'won', rare: 2, fits: ({ story }) => story.scores[0]?.team === story.team && story.scores[0].at <= START },
  'strong-finish': { text: 'Strong finish!', ending: 'won', rare: 2, fits: ({ story }) => story.scores.length > 3 && story.scores.slice(-3).every(({ team }) => team === story.team) },
  'first-and-last': { text: 'First and last!', ending: 'won', rare: 2, fits: ({ story }) => story.scores.length > 2 && [0, -1].every((at) => story.scores.at(at)?.player === story.mine) },
  'what-saves': { text: 'What saves!', ending: 'won', rare: 2, fits: ({ story }) => savesOf(story) >= 4 },
  'pass-masters': { text: 'Pass masters!', ending: 'won', rare: 2, fits: ({ story }) => story.passes >= 6 },
  'ball-winner': { text: 'Ball winner!', ending: 'won', rare: 2, fits: ({ story }) => (story.won[story.mine] ?? 0) >= 5 },
  'so-close': { text: 'That was close!', ending: 'won', rare: 2, fits: ({ story }) => margin(story) === 1 },
  teamwork: { text: 'Teamwork!', ending: 'won', rare: 2, fits: ({ story }) => scorers(story) >= 2 },
  'never-behind': { text: 'Never behind!', ending: 'won', fits: ({ story }) => story.scores.length > 0 && mostBehind(story) === 0 },
  'and-again': { text: 'And again!', ending: 'won', fits: ({ inARow }) => inARow === 2 },
  'three-in-a-row': { text: '3 wins in a row!', ending: 'won', rare: 3, fits: ({ inARow }) => inARow === 3 },
  win: { text: 'You win!', ending: 'won' },
  hooray: { text: 'Hooray!', ending: 'won' },
  'did-it': { text: 'You did it!', ending: 'won' },
  winners: { text: 'Winners!', ending: 'won' },
  fantastic: { text: 'Fantastic!', ending: 'won' },
  brilliant: { text: 'Brilliant!', ending: 'won' },
  // Lost. Always kind, and never about what went wrong.
  nearly: { text: 'So nearly!', ending: 'lost', rare: 2, fits: ({ story }) => margin(story) === -1 },
  'great-goals': { text: 'Great scoring!', ending: 'lost', rare: 2, fits: ({ story }) => byHer(story).length >= 2 },
  fighters: { text: 'Never gave up!', ending: 'lost', rare: 2, fits: ({ story }) => mostBehind(story) >= 2 && story.scores.at(-1)?.team === story.team },
  super: { text: 'Super saves!', ending: 'lost', rare: 2, fits: ({ story }) => savesOf(story) >= 4 },
  again: { text: 'Try again', ending: 'lost' },
  'next-time': { text: 'Next time!', ending: 'lost' },
  'good-game': { text: 'Good game!', ending: 'lost' },
  // Drew
  'back-level': { text: 'You caught up!', ending: 'drew', rare: 2, fits: ({ story }) => mostBehind(story) >= 1 && story.scores.at(-1)?.team === story.team },
  'both-great': { text: 'Points galore!', ending: 'drew', rare: 2, fits: ({ story }) => byUs(story).length >= 4 && byThem(story).length >= 4 },
  close: { text: 'So close!', ending: 'drew' },
  level: { text: 'All square!', ending: 'drew' },
  friends: { text: 'What a match!', ending: 'drew' },
} as const satisfies Readonly<Record<string, Words>>;
