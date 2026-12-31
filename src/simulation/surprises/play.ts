import { cfg } from '../../content/config.ts';
import { createRandom } from '../../core/random.ts';
import type { MatchEvent, MatchSetup, MatchState, SurpriseNow } from '../types.ts';
import { canBeReached, type World } from '../world.ts';
import { surpriseCalled, surprises } from './index.ts';
import type { Look, Taken } from './rule.ts';

/** In one match, without the ones on top. */
const MOST = 2;

/**
 * Something that happens in the middle of a match and that nobody asked for: see the list in index.ts. One at a time, two in a match at most, and
 * the rocket on top. Which ones there may be is drawn at the start, from luck of its own, so that a match without them is the same as ever.
 */
export function createSurprises({ setup, state, world, canFill, fill, hurry, isSuperOn, emit }: {
  setup: MatchSetup; state: MatchState; world: World;
  /** Whether a team has a super, or its bar means nothing. */
  canFill(team: string): boolean;
  fill(team: string): void;
  hurry(player: string): void;
  isSuperOn(): boolean;
  emit(event: MatchEvent): void;
}) {
  const { rules } = setup;
  const random = createRandom(setup.seed + 502);
  const last = setup.surprises?.last ?? [];
  const teams = Object.keys(setup.attacks);
  const luck = random();
  const { none, two } = cfg('surprises.many');
  /** How many there may still be, by luck, and how many there have been. */
  let left = luck < none ? 0 : luck > 1 - two ? 2 : 1;
  let been = 0;
  const hasRocket = random() < cfg('surprises.rocket.chance');
  // Never the same one in two matches running. Shuffled, so that of two that fit it is not always the first in the list.
  const waiting = Object.keys(surprises).map((id) => ({ id, by: random() })).sort((one, other) => one.by - other.by).map(({ id }) => id)
    .filter((id) => !last.includes(id) && (surprises[id]?.onTop ? hasRocket : true) && (!surprises[id]?.forAll || teams.every(canFill)));
  let quiet = 0;
  let half = '';
  /** Seconds since the last one was over. */
  let since = Infinity;
  /** How long one has been waiting for the right moment to be there. */
  let held = 0;

  function look(): Look {
    const { clock, score } = state;
    const perHalf = rules?.secondsPerHalf ?? 0;
    const [first, second] = teams.map((team) => ({ team, points: score[team] ?? 0 })).sort((one, other) => other.points - one.points);
    const isTimed = perHalf > 0 && clock !== null && !clock.golden;
    return {
      state, random, arena: setup.arena, quiet,
      gone: isTimed ? (clock.half - clock.seconds / perHalf) / (rules?.halves ?? 1) : rules?.targetScore ? (first?.points ?? 0) / rules.targetScore : 0,
      left: isTimed && clock.half === rules?.halves ? clock.seconds : undefined,
      behind: first && second && first.points > second.points ? { team: second.team, by: first.points - second.points } : undefined,
      mostPoints: Math.max(...Object.values(setup.points)),
      directionOf: (team) => (setup.attacks[team]?.includes('left') ? -1 : 1),
      canBeReached: ({ x, z }) => canBeReached(world, { x, y: cfg('game.ball.radius'), z }),
    };
  }

  function tell(stage: 'coming' | 'here' | 'gone'): void {
    if (state.surprise) emit({ type: 'surprise', stage, ...what(state.surprise) });
  }
  const what = ({ id, at }: SurpriseNow) => ({ surprise: id, ...(at ? { at: { x: at.x, y: 0, z: at.z } } : {}) });

  function end(by?: Taken): void {
    const { surprise } = state;
    if (surprise && by) {
      if (surpriseCalled(surprise.id)?.gives === 'speed') {
        if (by.player) hurry(by.player.id);
      } else fill(by.team);
      emit({ type: 'surprise', stage: 'taken', ...what(surprise), team: by.team, ...(by.player ? { player: by.player.id } : {}) });
    } else tell('gone');
    state.surprise = null;
    since = 0;
  }

  /** The next one that can begin now, if this is a time for one at all. */
  function begin(now: Look): void {
    const { clock } = state;
    const { apartSeconds, afterWhistleSeconds, beforeHalfSeconds } = cfg('surprises');
    if (!clock || clock.golden || clock.phaseTime < afterWhistleSeconds || since < apartSeconds || isSuperOn()) return;
    for (const id of waiting) {
      const surprise = surpriseCalled(id);
      if (!surprise || (!surprise.onTop && ((surprise.whenNeeded ? been >= MOST : left <= 0) || (rules && rules.secondsPerHalf > 0 && clock.seconds < beforeHalfSeconds))) || !surprise.fits(now)) continue;
      if (surprise.gives === 'hype' && !surprise.forAll && now.behind && !canFill(now.behind.team)) continue;
      const at = surprise.place ? surprise.place(now) : null;
      if (at === undefined) continue;
      state.surprise = { id, stage: 'coming', at, left: surprise.comingSeconds() };
      held = 0;
      return tell('coming');
    }
  }

  return {
    /** At the end of a step, when the referee has seen what happened in it. */
    endStep(events: readonly MatchEvent[], dt: number): void {
      const { clock } = state;
      if (!setup.surprises || !clock) return;
      const scored = events.some(({ type }) => type === 'goal' || type === 'hoop');
      const period = `${clock.half} ${clock.golden}`;
      const isNew = half !== '' && period !== half;
      half = period;
      quiet = scored || isNew ? 0 : clock.phase === 'play' ? quiet + dt : quiet;
      if (clock.phase === 'play') since += dt;
      const { surprise } = state;
      if (!surprise) {
        if (clock.phase === 'play') begin(look());
        return;
      }
      const rule = surpriseCalled(surprise.id);
      if (!rule || isNew || clock.phase === 'over') return end();
      const now = look();
      if (surprise.stage === 'here') {
        const taken = rule.taken(now, events, surprise.at);
        if (taken) return end(taken);
      }
      if (clock.phase !== 'play') {
        if (surprise.stage === 'coming' || !rule.staysAfterScore) end();
        return;
      }
      surprise.left = Math.max(0, surprise.left - dt);
      if (surprise.left > dt / 2) return;
      if (surprise.stage === 'here') return end();
      if (rule.mayBegin && !rule.mayBegin(now, surprise.at)) {
        held += dt;
        if (held > cfg('surprises.waitsSeconds')) end();
        return;
      }
      // One that never got this far may still come later.
      waiting.splice(waiting.indexOf(surprise.id), 1);
      if (!rule.onTop) {
        left--;
        been++;
      }
      Object.assign(surprise, { stage: 'here', left: rule.seconds() });
      tell('here');
      if (rule.seconds() === 0) end(rule.taken(now, events, surprise.at));
    },
  };
}
