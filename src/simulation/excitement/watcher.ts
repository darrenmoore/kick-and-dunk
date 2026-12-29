import { cfg } from '../../content/config.ts';
import type { MatchEvent, MatchState } from '../types.ts';
import { against, byId, canStop, carriers, type CloseCall, far } from './moment.ts';
import { moments } from './moments/index.ts';

/**
 * Notices close calls: running past somebody, a tackle that misses. It is told about every step after it has happened, so a
 * match is the same with and without it. The same steps always give the same close calls.
 */
export function createWatcher() {
  /** One for each step, the oldest first. */
  let past: MatchState[] = [];
  let calls: { step: number; call: CloseCall }[] = [];
  /** Those that are not sure to have worked yet. */
  let waiting: typeof calls = [];

  /**
   * Whether a dodge has worked: a moment later she has got away and still has the ball, or a friend has. `undefined` for not known
   * yet. Praise just as she loses the ball feels like being laughed at.
   */
  function worked({ step, call }: (typeof calls)[number], now: MatchState): boolean | undefined {
    const team = byId(now, call.player)?.team;
    // Not after a score either: that has a show of its own.
    if (now.clock && now.clock.phase !== 'play') return false;
    const holders = carriers(now);
    const ours = holders.some((each) => each.team === team);
    if (holders.length > 0 && !ours) return false;
    const { proveSeconds, flightSeconds, clear } = cfg('excitement.watch');
    const seconds = (now.tick - step) / cfg('game.simulation.stepsPerSecond');
    if (seconds < proveSeconds) return undefined;
    // A pass or a shot on its way could still go wrong, and so could somebody's foot right at the ball.
    const safe = holders.some((each) => each.team === team && against(now, each).filter(canStop).every((other) => far(other.position, each.position) > clear));
    return safe ? true : seconds < flightSeconds ? undefined : false;
  }

  function find(before: MatchState, now: MatchState, events: readonly MatchEvent[]): CloseCall[] {
    const perSecond = cfg('game.simulation.stepsPerSecond');
    const { rememberSeconds, againSeconds, rowSeconds } = cfg('excitement.watch');
    past.push(before);
    if (past.length > rememberSeconds * perSecond) past.shift();
    const holders = carriers(now);
    calls = calls.filter(({ step, call }) => now.tick - step < rowSeconds * perSecond
      && (holders.length === 0 || holders.some(({ team }) => team === byId(now, call.player)?.team)));

    const back = (seconds: number) => Math.max(0, past.length - Math.round(seconds * perSecond));
    const scene = {
      before, now, events, calls,
      ago: (seconds: number) => past[back(seconds)] ?? before,
      since: (seconds: number) => [...past.slice(back(seconds)), now],
    };
    const found: CloseCall[] = [];
    for (const { id, find } of moments) {
      for (const each of find(scene)) {
        const call: CloseCall = { row: 1, ...each, type: 'close-call', moment: id };
        const known = calls.some((other) => now.tick - other.step < againSeconds * perSecond && other.call.moment === id
          && other.call.player === call.player && other.call.row >= call.row && other.call.past.some((who) => call.past.includes(who)));
        if (known) continue;
        calls.push({ step: now.tick, call });
        found.push(call);
      }
    }
    return found;
  }

  return {
    /**
     * What is worth showing now. What she did herself comes a moment later, once it has worked; what the ball did comes at once. `before` has to be a
     * copy that nobody changes any more, because the last second of them is kept.
     */
    step(before: MatchState, now: MatchState, events: readonly MatchEvent[]): CloseCall[] {
      // Everybody is put back in place when play stops, and that is not running past anybody.
      const stopped = now.clock !== null && now.clock.phase !== 'play';
      const found = stopped ? [] : find(before, now, events);
      if (stopped) {
        past = [];
        calls = [];
      }
      const dodges = found.filter(({ of }) => of === 'runner');
      waiting.push(...dodges.map((call) => ({ step: now.tick, call })));
      const sure = waiting.map((each) => ({ ...each, worked: worked(each, now) }));
      waiting = sure.filter((each) => each.worked === undefined);
      return [...sure.filter((each) => each.worked).map(({ call }) => call), ...found.filter((call) => !dodges.includes(call))];
    },
  };
}
export type Watcher = ReturnType<typeof createWatcher>;
