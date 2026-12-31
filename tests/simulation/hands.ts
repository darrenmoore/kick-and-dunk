import type { MatchEvent, MatchSetup, MatchState } from '../../src/simulation/types.ts';

export interface HandsTally {
  /** Seconds that players who are not keepers had the ball in play. */
  hands: number;
  feet: number;
  /** What became of what keepers gave out. `nobody`: a score or a whistle came first. */
  given: { mateHands: number; mateFeet: number; others: number; nobody: number };
}

/** For a script: the share in the hands, and what became of what keepers gave out. */
export function handsWords(tallies: readonly HandsTally[]): string {
  const sum = (of: (tally: HandsTally) => number) => tallies.reduce((all, tally) => all + of(tally), 0);
  const [hands, feet] = [sum(({ hands }) => hands), sum(({ feet }) => feet)];
  const given = { hands: sum((one) => one.given.mateHands), feet: sum((one) => one.given.mateFeet), others: sum((one) => one.given.others) };
  const all = Math.max(1, given.hands + given.feet + given.others);
  const share = (part: number, whole: number) => `${Math.round((100 * part) / Math.max(1, whole))}%`;
  return `in the hands ${share(hands, hands + feet)} of the time. What keepers gave out went to a friend's hands ${share(given.hands, all)}, feet ${share(given.feet, all)}, to the others ${share(given.others, all)}`;
}

/** Counts how long the ball is in the hands, and what becomes of what keepers send out of theirs. Asked by `scripts/matches.mjs` too. */
export function createHands({ players }: Pick<MatchSetup, 'players'>) {
  const tally: HandsTally = { hands: 0, feet: 0, given: { mateHands: 0, mateFeet: 0, others: 0, nobody: 0 } };
  const known = new Map(players.map((player) => [player.id, player]));
  /** The ball as it was one step before, because sending it off lets go of it. */
  let before: string | null = null;
  let givenBy: string | undefined;
  return {
    tally,
    step({ balls: [ball], clock }: Pick<MatchState, 'balls' | 'clock'>, events: readonly MatchEvent[], seconds: number): void {
      if (!ball) return;
      for (const event of events) {
        if ((event.type === 'throw' || event.type === 'pass' || event.type === 'kick') && known.get(event.player)?.role === 'keeper' && before === event.player) givenBy = known.get(event.player)?.team;
        else if (givenBy !== undefined && (event.type === 'control' || event.type === 'catch')) {
          const isMate = known.get(event.player)?.team === givenBy;
          tally.given[!isMate ? 'others' : event.type === 'catch' ? 'mateHands' : 'mateFeet']++;
          givenBy = undefined;
        } else if (givenBy !== undefined && (event.type === 'goal' || event.type === 'hoop' || event.type === 'whistle')) {
          tally.given.nobody++;
          givenBy = undefined;
        }
      }
      before = ball.held === 'hands' ? ball.holder : null;
      if ((clock && clock.phase !== 'play') || ball.held === 'free' || known.get(ball.holder ?? '')?.role !== 'player') return;
      tally[ball.held] += seconds;
    },
  };
}
