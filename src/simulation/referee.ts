import { cfg } from '../content/config.ts';
import type { Clock, MatchEvent, MatchRules, MatchSetup, MatchState } from './types.ts';

interface Referee {
  clock: Clock;
  /** Once at the end of each step, with what happened in it. Whether a shot is still on its way decides if time can be up. */
  watch(dt: number, events: MatchEvent[], shotOnItsWay: boolean): void;
}

/** Keeps the clock and the rules: kick-offs, halves, golden goal and the end. `kickOff` puts everybody in place, with the ball for one team. */
export function createReferee({ quickAfter = [] }: Pick<MatchSetup, 'quickAfter'>, rules: MatchRules, state: MatchState, kickOff: (team: string, held: 'feet' | 'hands') => void): Referee {
  const teams = Object.keys(state.score);
  const timed = rules.secondsPerHalf > 0;
  const clock: Clock = { phase: 'kick-off', phaseTime: 0, half: 1, seconds: 0, golden: false, winner: null };
  let toKickOff = teams[0] ?? '';
  /** After a hoop it goes on in the hands, and after a goal at the feet. */
  let held: 'feet' | 'hands' = 'feet';
  /** Whether it goes on sooner than after a score of hers. */
  let isQuick = false;

  function begin(phase: Clock['phase']): void {
    clock.phase = phase;
    clock.phaseTime = 0;
    delete clock.startsIn;
  }

  function restart(team: string, seconds: number): void {
    begin('kick-off');
    clock.startsIn = seconds;
    kickOff(team, held);
  }

  /** The first half goes to the first team, and each period after that to the other one. */
  function startPeriod(half: number, golden: boolean): void {
    held = 'feet';
    clock.half = half;
    clock.golden = golden;
    clock.seconds = golden ? 0 : rules.secondsPerHalf;
    toKickOff = teams[(half - 1 + (golden ? 1 : 0)) % teams.length] ?? '';
    restart(toKickOff, cfg('game.match.firstKickOffSeconds'));
  }

  function leader(): string | null {
    const [first, second] = teams.map((team) => ({ team, points: state.score[team] ?? 0 })).sort((one, two) => two.points - one.points);
    return first && first.points > (second?.points ?? 0) ? first.team : null;
  }

  function finish(events: MatchEvent[]): void {
    begin('over');
    clock.winner = leader();
    events.push({ type: 'whistle', why: 'full-time' }, { type: 'over', winner: clock.winner });
  }

  function timeUp(events: MatchEvent[]): void {
    if (clock.half < rules.halves) {
      events.push({ type: 'whistle', why: 'half-time' });
      startPeriod(clock.half + 1, false);
    } else if (rules.draw === 'golden-goal' && leader() === null) {
      events.push({ type: 'whistle', why: 'golden-goal' });
      startPeriod(clock.half, true);
    } else finish(events);
  }

  startPeriod(1, false);
  return {
    clock,
    watch(dt, events, shotOnItsWay) {
      clock.phaseTime += dt;
      if (clock.phase === 'kick-off') {
        clock.startsIn = Math.max(0, (clock.startsIn ?? 0) - dt);
        // Less than half a step is none: many small steps never add up to exactly the whole.
        if (clock.startsIn > dt / 2) return;
        begin('play');
        events.push({ type: 'whistle', why: 'kick-off' });
      } else if (clock.phase === 'play') {
        const countsDown = timed && !clock.golden;
        clock.seconds = Math.max(0, clock.seconds + (countsDown ? -dt : dt));
        if (clock.seconds < dt / 2) clock.seconds = 0;
        const scored = events.find((event) => event.type === 'goal' || event.type === 'hoop');
        if (scored && 'team' in scored) {
          toKickOff = teams.find((team) => team !== scored.team) ?? scored.team;
          held = scored.type === 'hoop' ? 'hands' : 'feet';
          isQuick = quickAfter.includes(scored.team);
          begin('scored');
        } else if (countsDown && clock.seconds === 0 && !shotOnItsWay) timeUp(events);
      } else if (clock.phase === 'scored' && clock.phaseTime > cfg(isQuick ? 'game.match.scoredByOthersSeconds' : 'game.match.scoredSeconds')) {
        const most = Math.max(...Object.values(state.score));
        if (clock.golden || (rules.targetScore > 0 && most >= rules.targetScore)) finish(events);
        else if (timed && clock.seconds === 0) timeUp(events);
        else restart(toKickOff, cfg('game.match.kickOffSeconds'));
      }
    },
  };
}
