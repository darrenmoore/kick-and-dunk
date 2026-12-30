import { cfg } from '../../content/config.ts';
import { isSuper, moveOf } from '../../presentation/match/move_looks.ts';
import type { MatchEvent, MatchState } from '../../simulation/types.ts';

export type Score = Extract<MatchEvent, { type: 'goal' | 'hoop' }>;
type Sent = MatchEvent & { type: 'kick' | 'throw' };

/** One step: how it was before it, and what happened in it. */
export interface Kept { state: MatchState; events: readonly MatchEvent[] }

/** Something to be seen again. `at` is the place in `steps` of the one it went in with. */
export interface Scene { score: Score; steps: readonly Kept[]; at: number }

const isScore = (event: MatchEvent): event is Score => event.type === 'goal' || event.type === 'hoop';
const isSent = (event: MatchEvent): event is Sent => event.type === 'kick' || event.type === 'throw';

/** Whether everybody would like to see that again: a super, a good trick, a hoop from far away or a hard shot from the other half. */
export function isGreat({ type, move, long, at, player, ball }: Score, sent?: { event: Sent; seconds: number }): boolean {
  const { movePoints, longGoal, longGoalSeconds } = cfg('camera.replay');
  if (move !== undefined) return isSuper(move) || (moveOf(move)?.points ?? 0) >= movePoints || long;
  if (type === 'hoop') return long;
  // One that took long rolled in, and off somebody else's leg it was luck.
  return sent !== undefined && sent.event.player === player && sent.event.ball === ball && sent.seconds < longGoalSeconds
    && Math.hypot(sent.event.at.x - at.x, sent.event.at.z - at.z) > longGoal;
}

/**
 * Keeps the last seconds of a match, and picks what is worth seeing again. It is given the copies that play.ts makes for every step anyway, and
 * makes none of its own.
 */
export function createReel({ ours }: { ours: readonly string[] }) {
  let steps: Kept[] = [];
  let score: Score | undefined;
  /** Steps still to come after the score. */
  let left = 0;
  let shown = 0;
  let lastShown = -Infinity;
  let sent: { event: Sent; tick: number } | undefined;

  const perSecond = () => cfg('game.simulation.stepsPerSecond');

  function isWanted(event: Score, { tick, players }: MatchState): boolean {
    const { mostInMatch, restSeconds } = cfg('camera.replay');
    if (!ours.includes(event.team) || shown >= mostInMatch || tick - lastShown < restSeconds * perSecond()) return false;
    // Nobody wants to see an own goal twice.
    if (!players.some(({ id, team }) => id === event.player && team === event.team)) return false;
    return isGreat(event, sent && { event: sent.event, seconds: (tick - sent.tick) / perSecond() });
  }

  return {
    /** After every step. `before` is a copy that nobody changes any more. */
    step(before: MatchState, events: readonly MatchEvent[]): void {
      if (score && left <= 0) return;
      const { mostBefore, afterSeconds } = cfg('camera.replay');
      steps.push({ state: before, events });
      if (score) left--;
      for (const event of events) {
        if (isSent(event)) sent = { event, tick: before.tick };
        // What was before it has nothing to do with it, and everybody would leap back into place.
        if (event.type === 'whistle' || event.type === 'ball-in') steps = [];
        if (!isScore(event) || score || !isWanted(event, before)) continue;
        score = event;
        left = Math.round(afterSeconds * perSecond()) + 1;
      }
      const most = Math.round((mostBefore + (score ? afterSeconds : 0)) * perSecond()) + 2;
      if (steps.length > most) steps.shift();
    },

    /** What there is to be seen again, if there is something and it may be. It is forgotten either way. */
    take(isAllowed: boolean): Scene | undefined {
      const found = score;
      const all = steps;
      score = undefined;
      steps = [];
      if (!found || !isAllowed) return undefined;
      const { leadSeconds, leastBefore, mostBefore } = cfg('camera.replay');
      const at = all.findIndex(({ events }) => events.includes(found));
      if (at < 0) return undefined;
      // From just before she did it, which for a move is where it begins.
      const does = (event: MatchEvent) => (found.move === undefined
        ? isSent(event) && event.ball === found.ball
        : event.type === 'move' && event.stage === 'start' && event.move === found.move);
      const did = all.slice(0, at + 1).map(({ events }) => events.some(does)).lastIndexOf(true);
      const before = Math.min(mostBefore, Math.max(leastBefore, did < 0 ? 0 : (at - did) / perSecond() + leadSeconds));
      const from = Math.max(0, at - Math.round(before * perSecond()));
      const tick = all[at]?.state.tick;
      if (tick !== undefined) lastShown = tick;
      shown++;
      return { score: found, steps: all.slice(from), at: at - from };
    },
  };
}
export type Reel = ReturnType<typeof createReel>;

/** How fast it goes, `after` seconds of the match after it went in: slowly just then, and as always before that. */
export function paceAt(after: number): number {
  const { speed, slow } = cfg('camera.replay');
  const off = Math.max(0, -slow.before - after, after - slow.after);
  const share = Math.min(1, off / slow.easeSeconds);
  return slow.speed + (speed - slow.speed) * share;
}
