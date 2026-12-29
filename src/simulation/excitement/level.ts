import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import type { MatchEvent, MatchSetup, MatchState } from '../types.ts';
import { against, byId, canStop, type CloseCall, far, share } from './moment.ts';

export interface Level {
  /** From 0 for people chatting to 1 for everybody on their feet. */
  readonly now: number;
  /** Somebody is winding up a big shot, and the whole place holds its breath. */
  readonly hush: boolean;
  /** How the hush ended in this step: with the kick that everybody was waiting for, or with nothing at all. */
  readonly letOut: 'kick' | 'nothing' | null;
  /** For whatever else is exciting, such as a trick that has worked. */
  raise(by: number): void;
  step(now: MatchState, events: readonly MatchEvent[], calls: readonly CloseCall[]): void;
}

/**
 * How exciting the match is, for the crowd that stands behind one team, or behind both. Worked out from the steps alone, so it is the same
 * every time, and it only ever reads the match.
 */
export function createLevel({ arena, attacks, myTeam, people }: {
  arena: Arena;
  attacks: MatchSetup['attacks'];
  /** Or both, when two people play each other. */
  myTeam: string | readonly string[];
  /** Whom persons play, by id. */
  people: readonly string[];
}): Level {
  const isOurs = (id: string | null | undefined) => typeof id === 'string' && [myTeam].flat().includes(id);
  const [first = ''] = [myTeam].flat();
  let level = 0;
  let hush = false;
  /** The steps on which the last one began and ended. */
  let hushFrom = -Infinity;
  let hushed = -Infinity;
  let letOut: Level['letOut'] = null;
  const perSecond = () => cfg('game.simulation.stepsPerSecond');

  /** From 0 to 1: how near the ball is to where a team scores. */
  function closing(state: MatchState, team: string): number {
    const { from, to } = cfg('excitement.level.near');
    return Math.max(0, ...state.balls.filter(({ live }) => live).flatMap(({ position }) =>
      (attacks[team] ?? []).map((side) => share(far(position, { x: ((side === 'left' ? -1 : 1) * arena.pitch.length) / 2, z: 0 }), from, to))));
  }

  /** What it goes back to when nothing happens. */
  function usual(state: MatchState): number {
    const { calm, ball, theirBall, late, lateFrom, even } = cfg('excitement.level');
    const { clock } = state;
    if (clock?.phase === 'over') return isOurs(clock.winner) ? 1 : calm;
    const holder = state.players.find((each) => each.ball !== null);
    const near = !holder ? 0 : isOurs(holder.team) ? ball * closing(state, holder.team) : theirBall * closing(state, holder.team);
    const [ours = 0, ...others] = [state.score[first], ...Object.entries(state.score).filter(([team]) => team !== first).map(([, points]) => points)];
    const isEven = clock !== null && others.length > 0 && others.every((points) => Math.abs(points - ours) <= 1);
    const hurry = !clock ? 0 : clock.golden ? 1 : share(clock.seconds, lateFrom, lateFrom / 2);
    return Math.min(1, calm + near + late * hurry + (isEven ? even : 0));
  }

  function bump(state: MatchState, event: MatchEvent): number {
    const up = cfg('excitement.level.up');
    switch (event.type) {
      case 'goal':
      case 'hoop':
        return isOurs(event.team) ? 1 : 0;
      case 'kick':
      case 'throw':
        return isOurs(byId(state, event.player)?.team) ? up.shot * event.strength : 0;
      case 'near-miss':
        return up.nearMiss;
      case 'save':
        // There are twenty in a match, and only the ones from her team's shots are nearly a goal.
        return isOurs(byId(state, event.player)?.team) ? up.ownSave : up.save;
      case 'flick':
        return people.includes(event.player) ? up.trick : 0;
      case 'tackle':
        return event.from && isOurs(byId(state, event.player)?.team) ? up.tackle : 0;
      default:
        return 0;
    }
  }

  /** Somebody is winding up a big shot near the goal, and nobody is about to take the ball away. */
  function windsUp(state: MatchState): boolean {
    const { charge, chargeTo, near, room } = cfg('excitement.hush');
    return state.players.some((each) => people.includes(each.id) && each.charge >= charge
      && (attacks[each.team] ?? []).some((side) => far(each.position, { x: ((side === 'left' ? -1 : 1) * arena.pitch.length) / 2, z: 0 }) < near)
      // Once it has begun it lasts for as long as the shot does. It does not begin when she is about to let go.
      && (hush || (each.charge <= chargeTo && against(state, each).filter(canStop).every((other) => far(other.position, each.position) > room))));
  }

  function holdBreath(state: MatchState, events: readonly MatchEvent[]): void {
    const { from, restSeconds, leastSeconds } = cfg('excitement.hush');
    const playing = !state.clock || state.clock.phase === 'play';
    const was = hush;
    letOut = null;
    if (!was) {
      hush = playing && level >= from && state.tick - hushed > restSeconds * perSecond() && windsUp(state);
      if (hush) hushFrom = state.tick;
      return;
    }
    hushed = state.tick;
    const long = state.tick - hushFrom >= leastSeconds * perSecond();
    const kicked = events.some((event) => event.type === 'kick' && people.includes(event.player));
    // The gasp and the boom close together would be one noise, so a very short one ends in nothing.
    hush = playing && !kicked && (windsUp(state) || !long);
    if (!hush && playing) letOut = kicked && long ? 'kick' : kicked ? null : 'nothing';
  }

  return {
    get now() { return level; },
    get hush() { return hush; },
    get letOut() { return letOut; },
    raise(by) { level = Math.min(1, Math.max(0, level + by)); },
    step(now, events, calls) {
      const dt = 1 / perSecond();
      const { riseSeconds, sinkSeconds, up, others, theirScore } = cfg('excitement.level');
      const to = usual(now);
      level += (to - level) * Math.min(1, dt / (to > level ? riseSeconds : sinkSeconds));
      for (const event of events) this.raise(bump(now, event));
      // The more dodges in a row, the higher it goes.
      for (const { player, good, row } of calls) this.raise(up.closeCall * good * (people.includes(player) ? 1 + (row - 1) * up.row : others));
      // The party is on the other side.
      if (events.some((event) => (event.type === 'goal' || event.type === 'hoop') && !isOurs(event.team))) level = Math.min(level, theirScore);
      holdBreath(now, events);
    },
  };
}
