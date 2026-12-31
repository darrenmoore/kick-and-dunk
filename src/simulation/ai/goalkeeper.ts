import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { facedAt } from '../aim.ts';
import type { Point } from '../arena_shape.ts';
import { crossing, inArea } from '../keeper.ts';
import { bestMoment } from '../shot.ts';
import { createMemory } from './memory.ts';
import { between, type Intent, type Mind } from './mind.ts';
import { apart, type SeenPlayer, type Sight } from './sight.ts';

/** How often somebody who cannot tell where a shot will go stays in the middle. */
const STAYS = 0.35;

/** Seconds until a loose ball drops into the hoop, or none if that is not where it is going. */
function secondsToHoop({ ball: { position, velocity }, own: { hoop } }: Sight): number | undefined {
  const { gravity } = cfg('game.ball');
  const above = velocity.y * velocity.y + 2 * gravity * (position.y - hoop.y);
  if (above < 0 || (velocity.y <= 0 && position.y < hoop.y)) return undefined;
  const seconds = (velocity.y + Math.sqrt(above)) / gravity;
  return apart({ x: position.x + velocity.x * seconds, z: position.z + velocity.z * seconds }, hoop) < hoop.radius * 2 ? seconds : undefined;
}

/** What a keeper makes up their mind about when they see somebody wind up a shot. */
interface Guess {
  /** Where on the goal line they think it will go, or none if they really watch which way the other one faces. */
  z?: number;
  /** Dives for it when they see this much of the bar, without waiting for the shot. */
  divesAt: number;
  /** Makes themselves big before the shot comes. */
  spreads: boolean;
  since: number;
}

/** And when they see the shot itself. */
interface Answer { dives: boolean; jumps: boolean; spreads: boolean; wrong: boolean; legs: boolean; from: number }

/** The line from the ball that has as much of the goal on its left as on its right, where it meets the goal line. */
function middleOf({ ball: { position }, own: { goal } }: Sight): number {
  const [near, far] = [-1, 1].map((side) => Math.hypot(goal.x - position.x, side * goal.halfWidth - position.z));
  return goal.halfWidth * (2 * ((near ?? 1) / Math.max(0.1, (near ?? 1) + (far ?? 1))) - 1);
}

/** Whether somebody stands between this keeper and where a shot came from. */
function isHidden({ me, mates, foes }: Sight, from: Point, by: number): boolean {
  const [x, z] = [from.x - me.position.x, from.z - me.position.z];
  const away = Math.hypot(x, z);
  return [...mates, ...foes].some(({ position }) => {
    const along = ((position.x - me.position.x) * x + (position.z - me.position.z) * z) / Math.max(0.1, away);
    const beside = ((position.x - me.position.x) * z - (position.z - me.position.z) * x) / Math.max(0.1, away);
    // Not whoever has just kicked it, who is right behind it.
    return along > 0.5 && along < away - 0.8 && Math.abs(beside) < by;
  });
}

/**
 * A player with the role of keeper. `remember` is for every step, `decide` for those with something to do. The one behind a person
 * is less silly than the others: a goal the other way because of her own keeper is no fun.
 */
export function createGoalkeeper(arena: Arena, mind: Mind, isHers: boolean) {
  const { random } = mind;
  let throwAt: number | null = null;
  /** Metres to the side of where they should be, and where that is drifting to. */
  let stray = (random() * 2 - 1) * mind.skill.keeper.strays;
  let strayTo = stray;
  let strayUntil = 0;
  let isOut = false;
  /** Both decided once for each shot, or it would think again every step until it dived. */
  let guess: Guess | null = null;
  let shot: Answer | null = null;
  /** Somebody comes running straight at them, and they cannot stand it: how close that is, or 0 for never. Decided once for each run. */
  let panicsAt: number | null = null;
  /** Whether they go up to stop a dunk, decided once for each. */
  let blocks: boolean | null = null;
  let shotFrom: Point = { x: 0, z: 0 };
  let memory: ReturnType<typeof createMemory> | undefined;
  /** Their own players who are in the way of whoever has the ball, and until when somebody going round one has them confused. */
  let inTheWay = new Set<string>();
  let fooledUntil = 0;

  const expected = ({ ball }: Sight) => {
    const { z, sure, knows } = memory?.expects(ball.position) ?? { z: 0, sure: 0, knows: 0 };
    const { remembers } = mind.skill.memory;
    return { z, sure: sure * remembers, knows: knows * remembers };
  };
  const silly = () => (isHers ? cfg('ai.herKeeperSilly') : 1);
  /** How much more easily they are fooled just now. Less by what they have seen before. */
  const luck = (sight: Sight) => silly() * (sight.now < fooledUntil ? cfg('ai.play.keeper.fooledMore') : 1) * (1 - expected(sight).sure);

  /** Somebody has just gone round one of their players. */
  function watchForDribbles({ ball, mates, own, now }: Sight, carrier: SeenPlayer): void {
    const near = mates.filter(({ position }) => apart(position, ball.position) < 2.2);
    const ahead = new Set(near.filter(({ position }) => (position.x - carrier.position.x) * own.direction > 0.1).map(({ id }) => id));
    if (near.some(({ id }) => inTheWay.has(id) && !ahead.has(id))) fooledUntil = now + cfg('ai.play.keeper.fooledSeconds');
    inTheWay = ahead;
  }

  function guessAt(sight: Sight, { facing }: SeenPlayer): Guess {
    const { ball, own, now } = sight;
    const { sure, knows, z } = expected(sight);
    const { reads, early } = mind.skill.keeper;
    const more = luck(sight);
    const divesAt = between(random, cfg('ai.play.keeper.early'));
    const made: Guess = { since: now, spreads: random() < mind.skill.keeper.spreads + knows * cfg('ai.play.memory.spreadsMore'), divesAt: random() < early * silly() ? divesAt : Infinity };
    const [remembers, isRight, other] = [random() < sure, random() < 1 - (1 - reads) * more, random()];
    if (remembers) return { ...made, z };
    if (isRight) return made;
    // Somewhere else: to the other side, or they stay in the middle.
    const faced = facedAt(ball.position, facing, own, cfg('game.aim.goalInside')).z;
    const wide = own.goal.halfWidth * cfg('ai.play.keeper.misreadTo');
    if (Math.abs(faced) < wide / 3) return { ...made, z: other < STAYS ? 0 : other < (1 + STAYS) / 2 ? -wide : wide };
    return { ...made, z: other < STAYS ? 0 : -Math.sign(faced) * wide };
  }

  /** Always to a teammate if there is one: a child who sees her own keeper boot it away thinks they are not on her side. */
  function giveOut({ me, mates, foes, theirs, now, asked }: Sight): Intent {
    const asker = mates.find(({ id }) => id === asked);
    if (asker) return { note: 'give it back', aim: asker.position, tap: 'pass' };
    throwAt ??= now + 0.5 + random() * (0.3 + mind.skill.reactions.hesitateSeconds * 0.5);
    const ahead = (position: Point) => (position.x - me.position.x) * theirs.direction;
    // Metres to the nearest opponent.
    const room = (position: Point) => Math.min(9, ...foes.map((foe) => apart(foe.position, position)));
    const [mate] = mates.filter(({ role, position }) => role === 'player' && ahead(position) > 0.1 - cfg('game.keeper.throwBack'))
      .sort((one, two) => room(two.position) - room(one.position));
    const aim = mate?.position ?? { x: me.position.x + theirs.direction * 3, z: me.position.z };
    // Gives a covered teammate, or one who is still running back, a moment to get free. In the middle of a rush nobody can say
    // where they will be when the ball comes down.
    const { waitsSeconds, freeAt } = cfg('ai.play.keeperThrow');
    const isRushing = mate && Math.hypot(mate.velocity.x, mate.velocity.z) > cfg('game.player.runSpeed') * cfg('game.player.chaseBoost');
    if (now < throwAt || (now < throwAt + waitsSeconds && (!mate || isRushing || room(mate.position) < freeAt))) return { note: 'look who is free', aim, pace: 0.05 };
    if (mate) return { note: 'throw it out', aim, tap: 'pass' };
    // Roughly towards a teammate, and not so wide that it only bounces about off the walls.
    const wide = Math.max(-3, Math.min(3, (mates.find(({ role }) => role === 'player')?.position.z ?? 0) + (random() - 0.5) * 4));
    return { note: 'kick it long', aim: { x: me.position.x + theirs.direction * arena.pitch.length * 0.5, z: wide }, tap: 'shoot' };
  }

  /** `carrier` is whoever may shoot. */
  function guard(sight: Sight, carrier?: SeenPlayer): Intent {
    const { ball, own, now } = sight;
    if (now > strayUntil) {
      strayUntil = now + 0.5 + random();
      strayTo = (random() * 2 - 1) * mind.skill.keeper.strays;
    }
    // Little by little, or they would run to and fro in front of the goal.
    const drift = cfg('ai.play.keeperDrift') / cfg('game.simulation.stepsPerSecond');
    stray += Math.max(-drift, Math.min(drift, strayTo - stray));
    const { lean, out, comesOutMost, closeWithin, closeWatches, closeMost } = cfg('ai.play.keeper');
    const { comesOut } = mind.skill.keeper;
    // From close by there is no time to see the shot itself, so which way the other one faces is all there is to go by.
    const isClose = apart(ball.position, { x: own.goal.x, z: 0 }) < closeWithin;
    const watches = Math.min(1, mind.skill.keeper.watches * (isClose ? closeWatches : 1));
    const middle = middleOf(sight);
    const faced = carrier ? facedAt(ball.position, carrier.facing, own, cfg('game.aim.goalInside')).z : middle;
    const { z, sure, knows } = expected(sight);
    let at = middle + (faced - middle) * watches;
    if (guess) at = middle + ((guess.z ?? faced) - middle) * lean;
    else if (carrier) at += (z - at) * sure * lean;
    const line = { x: own.goal.x, z: at };
    const away = apart(ball.position, line);
    // Further out for a ball that is close, which leaves less of the goal to aim at, and out to somebody who takes long to shoot.
    const usual = Math.min(out.most, out.far + out.near / Math.max(1, away));
    const from = Math.min(away * 0.45, usual + knows * cfg('ai.play.memory.comesOutMore') + (guess ? Math.min(comesOutMost, (now - guess.since) * comesOut) : 0));
    const share = from / Math.max(0.1, away);
    // Not right to the side for somebody close by, who may turn round with it: that would leave them the whole goal.
    const most = own.goal.halfWidth - (isClose && carrier ? closeMost : 0.3);
    const side = Math.max(-most, Math.min(most, at + (ball.position.z - at) * share + stray));
    return { note: guess ? 'here comes a shot' : 'guard the goal', to: { x: line.x + (ball.position.x - line.x) * share, z: side }, wait: true };
  }

  /** Somebody is on their way through the air to the hoop, with the ball. */
  const isDunking = ({ own }: Sight, { move, position }: SeenPlayer) => move?.to != null && position.y > 0.1 && apart(move.to, own.hoop) < 1.5;

  /** Throws themselves down or stands there with their legs apart, long before anybody has shot. */
  function panic(sight: Sight, { velocity }: SeenPlayer): Intent | undefined {
    const { me, ball, own } = sight;
    const { comesFast } = cfg('game.keeper');
    const isComing = ball.held === 'feet' && velocity.x * own.direction > comesFast && Math.abs(velocity.z) < comesFast && inArea(me.position, own);
    if (!isComing) return undefined;
    const { near, far } = cfg('ai.play.keeper.panicsWithin');
    panicsAt ??= random() < mind.skill.keeper.panics * luck(sight) ? between(random, { near, far }) : 0;
    if (apart(ball.position, me.position) > panicsAt) return undefined;
    panicsAt = 0;
    const way = random() < 0.5 ? -1 : 1;
    return { note: 'help, here they come', aim: { x: me.position.x, z: me.position.z + way * 3 }, tap: 'shoot' };
  }

  function facing(sight: Sight, carrier: SeenPlayer): Intent {
    const { me, ball, own } = sight;
    watchForDribbles(sight, carrier);
    if (isDunking(sight, carrier)) {
      blocks ??= random() < mind.skill.keeper.blocksDunk;
      return { note: 'guard the hoop', to: own.hoop, ...(blocks && apart(me.position, own.hoop) < cfg('tricks.dunk.blockWithin') ? { tap: 'shoot' } : {}) };
    }
    blocks = null;
    shotFrom = { x: ball.position.x, z: ball.position.z };
    // A throw is not at the goal.
    const charge = ball.held === 'feet' ? carrier.charge : 0;
    // The bar has gone and the ball has not: it was a fake. Some have thrown themselves down by then.
    if (guess && charge === 0 && ball.held === 'feet' && guess.divesAt !== Infinity && random() < mind.skill.keeper.panics) {
      const way = guess.z === undefined ? Math.sign(ball.position.z - me.position.z) || 1 : Math.sign(guess.z) || 1;
      guess = null;
      return { note: 'fall for a fake', aim: { x: me.position.x, z: me.position.z + way * 3 }, tap: 'shoot' };
    }
    guess = charge > 0 ? guess ?? guessAt(sight, carrier) : null;
    const rushed = panic(sight, carrier);
    if (rushed) return rushed;
    // Having come out they go on, or they would step out and back while somebody dribbles past.
    isOut = inArea(ball.position, own) && apart(me.position, ball.position) < cfg('ai.play.keeperComesOutAt') + (isOut ? 0.8 : 0);
    if (isOut) return { note: 'take it off them', to: ball.position };
    if (guess && charge > guess.divesAt && apart(ball.position, { x: own.goal.x, z: 0 }) < cfg('game.keeper.diveBefore')) {
      guess.divesAt = Infinity;
      const at = guess.z ?? facedAt(ball.position, carrier.facing, own, cfg('game.aim.goalInside')).z;
      const share = (me.position.x - ball.position.x) / (own.goal.x - ball.position.x || 1);
      // To where such a shot would come past. Whoever is wrong throws themselves right out of the way of the real one.
      const off = ball.position.z + (at - ball.position.z) * share - me.position.z;
      const way = Math.abs(off) > cfg('game.keeper.reach') * 0.6 ? Math.sign(off) : guess.z === undefined ? 0 : Math.sign(guess.z);
      if (way) return { note: 'dive on a guess', aim: { x: me.position.x, z: me.position.z + way * 3 }, tap: 'shoot' };
    }
    const ready = guard(sight, carrier);
    // They know that they see the bar late, and want to be big in time. But not on the way to where they should be.
    const barNow = charge + mind.skill.reactions.keeperSeconds / cfg('game.ball.shotChargeSeconds');
    if (guess?.spreads && charge > 0 && barNow > bestMoment().from && ready.to && apart(me.position, ready.to) < 0.4
      && apart(ball.position, me.position) < cfg('ai.play.keeper.spreadsWithin')) {
      return { note: 'make myself big', to: me.position, wait: true, tap: 'special' };
    }
    return ready;
  }

  function answerTo(sight: Sight): Answer {
    const { hiddenSeconds, hiddenBy, hurriedWithin } = cfg('ai.play.keeper');
    const { dives, guardsHoop, wrongWay, legs, spreads } = mind.skill.keeper;
    // With time to look, nobody does anything silly.
    const isHurried = apart(shotFrom, { x: sight.own.goal.x, z: 0 }) < hurriedWithin;
    const more = isHurried ? luck(sight) : 0;
    return {
      dives: random() < dives, jumps: random() < guardsHoop + (1 - guardsHoop) * (memory?.expectsHoop(shotFrom) ?? 0) * mind.skill.memory.remembers * cfg('ai.play.memory.jumpsMore'), spreads: random() < spreads, wrong: random() < wrongWay * more, legs: random() < legs * more,
      from: sight.now + (isHidden(sight, shotFrom, hiddenBy) ? hiddenSeconds : 0),
    };
  }

  function stop(sight: Sight, coming: NonNullable<ReturnType<typeof crossing>>, { dives, spreads, wrong, legs, from }: Answer): Intent {
    const { me, now } = sight;
    if (now < from) return { note: 'cannot see it', to: me.position, wait: true };
    const { reach, spreadReach, legs: gap } = cfg('game.keeper');
    const off = coming.z - me.position.z;
    const far = Math.abs(off);
    const dive = (way: number): Intent => ({ note: 'dive', aim: { x: me.position.x, z: me.position.z + way * 3 }, tap: 'shoot' });
    if (wrong) return dive(-Math.sign(off) || 1);
    // Not at the very last moment: once it is past them the same button is a jump.
    if (coming.seconds > 0.08 && coming.seconds < 0.25 && ((legs && far < gap.wide && coming.y < gap.high) || (spreads && far > reach * 0.8 && far < spreadReach))) {
      return { note: 'make myself big', to: me.position, wait: true, tap: 'special' };
    }
    if (dives && far > reach * 0.6 && coming.seconds < 0.45) return dive(Math.sign(off));
    return { note: 'get behind it', to: { x: me.position.x, z: coming.z } };
  }

  function decide(sight: Sight): Intent {
    const { me, ball, foes, own } = sight;
    if (me.ball !== null) {
      shot = null;
      guess = null;
      return giveOut(sight);
    }
    throwAt = null;
    if (ball.holder === null) panicsAt = null;
    if (ball.holder !== null || !ball.live) {
      shot = null;
      const carrier = foes.find(({ id }) => id === ball.holder);
      if (carrier) return facing(sight, carrier);
      panicsAt = null;
      isOut = false;
      guess = null;
      return guard(sight);
    }
    isOut = false;
    const coming = ball.velocity.x * own.direction > 5 ? crossing(ball, me.position.x) : undefined;
    const dropping = secondsToHoop(sight);
    if (coming || dropping !== undefined) {
      shot ??= answerTo(sight);
      if (dropping !== undefined) {
        // Gets to the top of the jump just before the ball gets to the rim.
        const { jumpHeight, gravity } = cfg('game.player');
        // With somebody flying up to meet it, it is a dunk and not a throw.
        const isDunk = foes.some((foe) => isDunking(sight, foe));
        if (isDunk) blocks ??= random() < mind.skill.keeper.blocksDunk;
        const jumpNow = (isDunk ? blocks : shot.jumps) && apart(me.position, own.hoop) < 1.2 && dropping < Math.sqrt((2 * jumpHeight) / gravity) + 0.05;
        return { note: 'guard the hoop', to: own.hoop, ...(jumpNow ? { tap: 'shoot' } : {}) };
      }
      if (coming && Math.abs(coming.z) < own.goal.halfWidth + 0.4) return stop(sight, coming, shot);
    }
    shot = coming ? shot : null;
    guess = null;
    const mine = apart(me.position, ball.position);
    if (inArea(ball.position, own) && !foes.some(({ position }) => apart(position, ball.position) < mine)) return { note: 'fetch it', to: ball.position };
    return guard(sight);
  }

  return {
    decide,
    remember(sight: Sight): void {
      memory ??= createMemory(sight.own);
      memory.watch(sight);
    },
  };
}
