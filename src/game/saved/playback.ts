import { cfg } from '../../content/config.ts';
import type { BallState, MatchState, PlayerState, Vec3 } from '../../simulation/types.ts';
import type { SavedEvent, SavedGame } from './saved_game.ts';
import { momentsIn } from './track.ts';


export interface Playback {
  /** The first and last step there is something of. The beginning of a long practice is not kept. */
  first: number;
  last: number;
  stepsPerSecond: number;
  /** All that happened, in order. */
  events: readonly SavedEvent[];
  /**
   * The match as it was at this whole step, near enough to draw with `createMatchView()`: hand it one step and the next. Made
   * from what was written down and not by playing it again, so it works for old games too.
   */
  stateAt(step: number): MatchState;
  /** Whom the people were playing after this step, if not their own player. */
  playsAt(step: number): MatchState['plays'];
}

/** The place in a list of the last one at or before this step. The first if they are all later. */
function lastBy(list: readonly { step: number }[], step: number): number {
  let [low, high] = [0, list.length - 1];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((list[middle]?.step ?? Infinity) <= step) low = middle;
    else high = middle - 1;
  }
  return low;
}

/**
 * In order, with one for each step: the first in the list, or `merge` puts something of the others on it. Moments come first,
 * because they are how a step ended, and an event is only somewhere in it.
 */
function tidy<T extends { step: number }>(list: readonly T[], merge: (kept: T, other: T) => void = () => {}): T[] {
  const bySteps = new Map<number, T>();
  for (const each of list) {
    const kept = bySteps.get(each.step);
    if (kept) merge(kept, each);
    else bySteps.set(each.step, each);
  }
  return [...bySteps.values()].sort((one, two) => one.step - two.step);
}

const between = (from: Vec3, to: Vec3, share: number): Vec3 => ({
  x: from.x + (to.x - from.x) * share,
  y: from.y + (to.y - from.y) * share,
  z: from.z + (to.z - from.z) * share,
});
const speedOver = (from: Vec3, to: Vec3, seconds: number): Vec3 =>
  (seconds > 0 ? { x: (to.x - from.x) / seconds, y: (to.y - from.y) / seconds, z: (to.z - from.z) / seconds } : { x: 0, y: 0, z: 0 });

/** How far a move had got, from one moment to the next. One that began in between started at 0, or at 1 without a wind-up. */
function moveBetween(now: PlayerState['move'], next: PlayerState['move'], hasBegun: boolean, share: number): PlayerState['move'] {
  if (hasBegun || !now) return hasBegun ? next && { ...next, through: next.through > 1 ? 1 + (next.through - 1) * share : next.through * share } : null;
  return next?.id === now.id && next.through >= now.through ? { ...now, through: now.through + (next.through - now.through) * share } : now;
}

export function createPlayback({ start, parts }: Pick<SavedGame, 'start' | 'parts'>): Playback {
  const { stepsPerSecond, recipe: { setup } } = start;
  const moments = parts.flatMap(({ track }) => momentsIn(track, stepsPerSecond));
  const events = parts.flatMap((part) => part.events);
  const first = moments[0]?.step ?? 0;
  const last = parts.at(-1)?.to ?? 0;
  const seconds = (steps: number) => steps / stepsPerSecond;
  const isRestart = (index: number) => moments[index + 1]?.clock?.phase === 'kick-off' && moments[index]?.clock?.phase !== 'kick-off';
  const radius = cfg('game.ball.radius');

  // A ball turns round in far less than a tenth of a second, so the places in the events are used as well.
  const paths = (moments[0]?.balls ?? []).map((_, id) => {
    const path = moments.flatMap(({ step, balls }) => {
      const at = balls[id]?.position;
      return at ? [{ step, at, put: false }] : [];
    });
    for (const event of events) {
      if (!('ball' in event) || event.ball !== id || !('at' in event)) continue;
      const { type, step, at } = event;
      // It is sent off before it moves in that step, and hits the ground with its underside.
      if (type === 'kick' || type === 'pass' || type === 'throw') path.push({ step: step - 1, at, put: false });
      else if (type === 'bounce') path.push({ step, at: { ...at, y: at.y + radius }, put: false });
      else if (type === 'goal' || type === 'hoop' || type === 'ball-in') path.push({ step, at, put: type === 'ball-in' });
    }
    return tidy(path, (kept, { put }) => void (kept.put ||= put));
  });

  const holds = paths.map((_, id) => {
    const list: ({ step: number } & Pick<BallState, 'held' | 'holder' | 'live'>)[] = moments.flatMap(({ step, balls }) => {
      const ball = balls[id];
      return ball ? [{ step, held: ball.held, holder: ball.holder, live: ball.live }] : [];
    });
    for (const event of events) {
      if (!('ball' in event) || event.ball !== id) continue;
      const { step, type } = event;
      if (type === 'kick' || type === 'pass' || type === 'throw') list.push({ step, held: 'free', holder: null, live: true });
      else if (type === 'control') list.push({ step, held: 'feet', holder: event.player, live: true });
      else if (type === 'catch' || type === 'flick') list.push({ step, held: 'hands', holder: event.player, live: true });
      else if (type === 'goal' || type === 'hoop') list.push({ step, held: 'free', holder: null, live: false });
    }
    return tidy(list);
  });

  const points = events.flatMap((event) => (event.type === 'goal' || event.type === 'hoop' ? [event] : []));
  const before: Record<string, number> = { ...parts[0]?.score };
  for (const { step, team, points: worth } of points) {
    if (parts[0] && step <= parts[0].to) before[team] = (before[team] ?? 0) - worth;
  }

  /** Quiet help, which says so when it changes. */
  function helpAt(step: number): Pick<MatchState, 'help' | 'sharper'> {
    const now = { help: { ...setup.assist?.help }, sharper: setup.assist?.sharper ?? 0 };
    for (const event of events) {
      if (event.type !== 'assist' || event.step > step) continue;
      now.help[event.player] = event.help;
      now.sharper = event.sharper;
    }
    return now;
  }

  const changes = events.flatMap((event) => (event.type === 'switch' ? [event] : []));
  function playsAt(step: number): MatchState['plays'] {
    const now: MatchState['plays'] = {};
    for (const event of changes) {
      if (event.step > step) break;
      if (event.player === event.person) delete now[event.person];
      else now[event.person] = event.player;
    }
    return now;
  }

  const told = events.flatMap((event) => (event.type === 'surprise' ? [event] : []));
  /** How long it has left is not kept, and nobody sees it. */
  function surpriseAt(step: number): MatchState['surprise'] {
    const now = told.filter((event) => event.step <= step).at(-1);
    if (!now || now.stage === 'taken' || now.stage === 'gone') return null;
    return { id: now.surprise, stage: now.stage, at: now.at ? { x: now.at.x, z: now.at.z } : null, left: 0 };
  }

  function ballAt(id: number, step: number): BallState {
    const path = paths[id] ?? [];
    const i = lastBy(path, step);
    const [from, to] = [path[i], path[i + 1]];
    const at = from?.at ?? { x: 0, y: 0, z: 0 };
    const isMoving = from && to && !to.put && step >= from.step;
    const share = isMoving ? (step - from.step) / Math.max(1, to.step - from.step) : 0;
    const velocity = isMoving ? speedOver(at, to.at, seconds(to.step - from.step)) : { x: 0, y: 0, z: 0 };
    const hold = holds[id]?.[lastBy(holds[id] ?? [], step)];
    const held = hold?.held ?? 'free';
    return {
      id,
      position: isMoving ? between(at, to.at, share) : { ...at },
      velocity,
      // As if it rolled.
      spin: held === 'hands' ? { x: 0, y: 0, z: 0 } : { x: velocity.z / radius, y: 0, z: -velocity.x / radius },
      held,
      holder: hold?.holder ?? null,
      lastTouch: hold?.holder ?? null,
      live: hold?.live ?? true,
    };
  }

  function playerAt(i: number, index: number, step: number): PlayerState | undefined {
    const moment = moments[index];
    const now = moment?.players[i];
    if (!moment || !now) return undefined;
    const { team = '', role = 'player' as const } = setup.players.find(({ id }) => id === now.id) ?? {};
    const later = moments[index + 1];
    const next = later?.players[i];
    let share = later && step > moment.step ? (step - moment.step) / (later.step - moment.step) : 0;
    let velocity = { x: 0, y: 0, z: 0 };
    if (later && next) {
      if (isRestart(index)) {
        // Everybody is put back in place in one step, and the ball with them.
        const restart = events.find(({ type, step: each }) => type === 'ball-in' && each > moment.step && each <= later.step)?.step ?? later.step;
        share = step < restart ? 0 : 1;
      } else {
        // From the moment before to the one after, or a jump would go up in jerks.
        const speeds = [index, index + 1].map((at) => {
          const [one, two] = [moments[at - 1] ?? moment, moments[at + 1] ?? later];
          const [from, to] = [one.players[i]?.position ?? now.position, two.players[i]?.position ?? next.position];
          return isRestart(at - 1) || isRestart(at) ? { x: 0, y: 0, z: 0 } : speedOver(from, to, seconds(two.step - one.step));
        });
        const [slow, fast] = speeds;
        if (slow && fast) velocity = between(slow, fast, share);
      }
    }
    // Something that began between two moments is only in the second of them.
    const began = next && later ? later.step - next.actionTime * stepsPerSecond : Infinity;
    const hasBegun = step >= began && moment.step < began;
    const doing = next && step >= began ? { action: next.action, since: began } : { action: now.action, since: moment.step - now.actionTime * stepsPerSecond };
    const turn = next ? Math.atan2(Math.sin(next.facing - now.facing), Math.cos(next.facing - now.facing)) : 0;
    return {
      id: now.id, team, role,
      position: next ? between(now.position, next.position, share) : { ...now.position },
      velocity,
      facing: now.facing + turn * share,
      action: doing.action,
      actionTime: Math.max(0, seconds(step - doing.since)),
      ball: null,
      charge: next && next.charge > now.charge ? now.charge + (next.charge - now.charge) * share : now.charge,
      energy: now.energy,
      quick: 0,
      sprinting: now.sprinting,
      move: moveBetween(now.move, next?.move ?? null, hasBegun, hasBegun && later ? (step - began) / Math.max(1, later.step - began) : share),
      can: {},
    };
  }

  return {
    first, last, stepsPerSecond, events, playsAt,
    stateAt(step) {
      const index = lastBy(moments, step);
      const moment = moments[index];
      const balls = paths.map((_, id) => ballAt(id, step));
      const players = (moment?.players ?? []).flatMap((_, i) => playerAt(i, index, step) ?? []);
      for (const player of players) player.ball = balls.find(({ holder }) => holder === player.id)?.id ?? null;
      const score = { ...before };
      for (const { step: when, team, points: worth } of points) if (when <= step) score[team] = (score[team] ?? 0) + worth;
      return { tick: step, players, balls, score, clock: moment?.clock ?? null, ...helpAt(step), hype: {}, meeting: {}, asks: {}, surprise: surpriseAt(step), dragging: 0, plays: playsAt(step), next: {} };
    },
  };
}
