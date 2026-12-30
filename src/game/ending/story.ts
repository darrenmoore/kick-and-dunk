import { cfg } from '../../content/config.ts';
import { creditedTo, steeredBy } from '../../simulation/steering.ts';
import type { MatchEvent, MatchRules, MatchState, Vec3 } from '../../simulation/types.ts';

/** One goal or hoop, as it was when it went in. */
export interface Score {
  team: string;
  /** Who scored it, or null for one that somebody put into their own goal: nobody is ever told that they did that. */
  player: string | null;
  type: 'goal' | 'hoop';
  points: number;
  long: boolean;
  /** Over the ground from the kick or throw to where it went in. Only when nobody else touched it on the way. */
  metres?: number;
  /** Seconds of play since the first whistle. */
  at: number;
  /** Seconds that were left of the last half, or undefined when it was not the last, or there is no clock, or in golden goal. */
  left?: number;
  golden: boolean;
  /** Her team's points less the others', before and after it. */
  before: number;
  after: number;
}

/** What happened in a match. Everything said about it at the end comes from here, so that it is always true. */
export interface Story {
  /** Her, and her team. */
  mine: string;
  team: string;
  scores: readonly Score[];
  /** Points of her team and of the others. */
  ours: number;
  theirs: number;
  /** Shots that her team stopped, and balls that it won from the others, by player. */
  saves: Readonly<Record<string, number>>;
  won: Readonly<Record<string, number>>;
  /** Her passes that a teammate got to. */
  passes: number;
  /** How far she ran, and how long she had the ball. */
  metres: number;
  seconds: number;
}

/** Further than this in one step is not running: everybody is put back in place for a kick-off. */
const LONGEST_STEP = 0.5;

/**
 * Listens to a match from the first step. It only writes things down. What somebody does while they play a teammate counts as theirs, and `mine` is the
 * person, whomever they play.
 */
export function createStory({ mine, players, rules }: {
  mine: string; players: readonly { id: string; team: string }[]; rules?: MatchRules;
}) {
  const teamOf = new Map(players.map(({ id, team }) => [id, team]));
  const team = teamOf.get(mine) ?? '';
  const stepSeconds = 1 / cfg('game.simulation.stepsPerSecond');
  const scores: Score[] = [];
  const points = { ours: 0, theirs: 0 };
  const saves: Record<string, number> = {};
  const won: Record<string, number> = {};
  /** The last kick or throw of each ball that nobody has touched since. */
  const sent = new Map<number, { player: string; name: string; at: Vec3 }>();
  let passes = 0;
  let metres = 0;
  let seconds = 0;
  let played = 0;
  let last: { x: number; z: number } | undefined;

  /** Whom the people were playing during the step that is told now. They change at the end of one. */
  let plays: MatchState['plays'] = {};
  const by = (player: string) => creditedTo({ plays }, player);

  const more = (counts: Record<string, number>, player: string) => {
    if (teamOf.get(player) === team) counts[by(player)] = (counts[by(player)] ?? 0) + 1;
  };

  function onScore(event: Extract<MatchEvent, { type: 'goal' | 'hoop' }>, { clock }: MatchState): void {
    const from = sent.get(event.ball);
    const isTheirs = from !== undefined && from.player === event.player;
    // Whoever they were when they shot, not when it went in.
    const scorer = isTheirs ? from.name : by(event.player ?? '');
    const before = points.ours - points.theirs;
    points[event.team === team ? 'ours' : 'theirs'] += event.points;
    const timed = clock !== null && rules !== undefined && rules.secondsPerHalf > 0 && !clock.golden && clock.half === rules.halves;
    scores.push({
      team: event.team, player: teamOf.get(event.player ?? '') === event.team ? scorer : null, type: event.type, points: event.points, long: event.long, at: played,
      metres: isTheirs ? Math.hypot(event.at.x - from.at.x, event.at.z - from.at.z) : undefined,
      left: timed ? clock.seconds : undefined,
      golden: clock?.golden ?? false,
      before, after: points.ours - points.theirs,
    });
  }

  return {
    /** Straight after each step of the match. */
    step(events: readonly MatchEvent[], state: MatchState): void {
      for (const event of events) {
        switch (event.type) {
          case 'kick':
          case 'throw':
          case 'pass':
            sent.set(event.ball, { player: event.player, name: by(event.player), at: event.at });
            break;
          case 'control':
          case 'catch':
          case 'flick': {
            const from = sent.get(event.ball);
            if (from?.name === mine && event.player !== from.player && teamOf.get(event.player) === team) passes++;
            sent.delete(event.ball);
            break;
          }
          case 'save':
            more(saves, event.player);
            sent.delete(event.ball);
            break;
          case 'tackle':
            if (event.from) more(won, event.player);
            break;
          case 'ball-in':
            sent.delete(event.ball);
            break;
          case 'goal':
          case 'hoop':
            onScore(event, state);
            break;
        }
      }
      const her = state.players.find(({ id }) => id === steeredBy({ plays }, mine));
      if (steeredBy(state, mine) !== her?.id) last = undefined;
      plays = { ...state.plays };
      if (state.clock && state.clock.phase !== 'play') {
        last = undefined;
        return;
      }
      played += stepSeconds;
      if (!her) return;
      const { x, z } = her.position;
      const far = last ? Math.hypot(x - last.x, z - last.z) : 0;
      if (far < LONGEST_STEP) metres += far;
      last = { x, z };
      if (her.ball !== null) seconds += stepSeconds;
    },
    /** What has happened so far. */
    tell: (): Story => ({
      mine, team, ...points, passes, metres, seconds,
      scores: [...scores], saves: { ...saves }, won: { ...won },
    }),
  };
}

/** A match in which nothing worth telling happened. */
export const quietStory = (mine: string, team: string, ours = 0, theirs = 0): Story =>
  ({ mine, team, ours, theirs, scores: [], saves: {}, won: {}, passes: 0, metres: 0, seconds: 0 });

export const byHer = ({ scores, mine }: Story): Score[] => scores.filter(({ player }) => player === mine);
export const byUs = ({ scores, team }: Story): Score[] => scores.filter((score) => score.team === team);
export const byThem = ({ scores, team }: Story): Score[] => scores.filter((score) => score.team !== team);

/** The one that put her team in front for good, if it is in front at the end. */
export const winningScore = (story: Story): Score | undefined =>
  (story.ours > story.theirs ? story.scores.filter(({ before, after }) => before <= 0 && after > 0).at(-1) : undefined);

/** The most points her team was ever behind. */
export const mostBehind = ({ scores }: Story): number => Math.max(0, ...scores.map(({ after }) => -after));

/** The most scores one after another that `counts`, without one that does not. */
export function longestRun(scores: readonly Score[], counts: (score: Score) => boolean): number {
  let run = 0;
  let longest = 0;
  for (const score of scores) {
    run = counts(score) ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}
