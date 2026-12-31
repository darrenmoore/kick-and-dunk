import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import type { Point } from '../arena_shape.ts';
import { startingSpots } from '../formation.ts';
import { bestMoment } from '../shot.ts';
import { createFlair } from './flair.ts';
import { between, type Intent, type Mind } from './mind.ts';
import { apart, type Sight } from './sight.ts';
import { isWayClear, secondsTo } from './team.ts';
import type { Tricks } from './tricks.ts';

/** How it means to use the ball, made up afresh each time it gets it. */
interface Attack {
  use: 'goal' | 'hoop';
  /** Metres from the goal or hoop to shoot from, and how far to one side to go there. */
  from: number;
  lane: number;
  /** Where on the goal line to aim. Decided as it winds up, when it sees where the keeper is. */
  aim?: number;
  charge: number;
  /** Taps the ball as soon as somebody is near, instead of taking the time to do it well. */
  hurries: boolean;
  /** Walks about with it until then, making up its mind. */
  startsAt: number;
  /** Shoots from far too far away. */
  silly: boolean;
  /** Has lined up a throw by then. Before that somebody can take it away. */
  throwsAt?: number;
}

/** Where something moving along the pitch ends up, if it comes back off the wall. */
function offTheWall(value: number, size: number): number {
  const edge = size / 2 - 0.4;
  return Math.abs(value) > edge ? Math.sign(value) * Math.max(0, edge - (Math.abs(value) - edge) * 0.7) : value;
}

/** A player who is not a keeper. */
export function createOutfield(arena: Arena, mind: Mind, tricks: Tricks) {
  const { random } = mind;
  const flair = createFlair(arena, mind, tricks);
  let attack: Attack | null = null;
  let foe: string | null = null;
  let pressFrom = 0;
  let tackleFrom = 0;
  /** Whoever has the ball has not moved it from here since then. */
  let stood = { at: { x: 0, z: 0 }, since: 0 };
  /** They have not set off yet with the ball that began play. */
  let isKickOff = false;
  let freeSide = 0;
  let loose = false;
  let chaseFrom = 0;
  let willJump = false;
  /** Has just played it off the wall or to a friend, so there is nothing to think about when it comes back. */
  let hasPassed = false;
  /** Somebody of theirs other than the keeper had it last, so it may well be a pass to them, and no surprise. */
  let isOurs = false;
  /** How far beside its place it stands to be free for a pass, and until when. */
  let aside = { x: 0, z: 0, until: 0 };
  /** Since when the ball has been so far away that somebody who waits lets them come, and it has not been over there for it. */
  let farSince = 0;

  function plan({ now, me }: Sight): Attack {
    const { goalFrom, quickShots } = cfg('ai.play');
    const { reactions, aim, hoops } = mind.skill;
    const { from, to } = bestMoment();
    const use = random() < hoops.share ? 'hoop' : 'goal';
    const silly = random() < aim.mistakes;
    // Whoever aims badly holds on until the bar shakes.
    const holdsOn = random() < aim.holdsOn;
    return {
      use,
      from: use === 'goal' ? between(random, goalFrom) : tricks.throwsFrom(between(random, hoops)),
      lane: me.position.z * 0.5 + (random() * 2 - 1) * arena.pitch.width * 0.25,
      // Either a quick one, or it goes for the bright stripe and is a little early or late.
      charge: random() < quickShots * aim.hurries ? random() * 0.3 : holdsOn ? 1 : (from + to) / 2 + (random() * 2 - 1) * aim.barError,
      hurries: random() < aim.hurries,
      startsAt: now + random() * reactions.hesitateSeconds * (silly ? 2 : 1),
      silly,
    };
  }

  /** The side the keeper leaves open, give or take. Whoever aims badly shoots straight at them as often as past them. */
  function aimAt({ theirs, foes }: Sight): number {
    const { misjudges, error } = mind.skill.aim;
    const keeper = foes.find(({ role }) => role === 'keeper');
    const open = keeper && Math.abs(keeper.position.z) > 0.15 ? -Math.sign(keeper.position.z) : random() < 0.5 ? -1 : 1;
    return (random() < misjudges ? 0 : open * theirs.goal.halfWidth * cfg('game.aim.goalInside')) + (random() * 2 - 1) * error * 2;
  }

  /** Goes round whoever is in the way instead of into them. */
  function round(me: Point, to: Point, foes: Sight['foes']): Point {
    const away = apart(me, to);
    if (away < 0.5) return to;
    const way = { x: (to.x - me.x) / away, z: (to.z - me.z) / away };
    for (const { position } of foes) {
      const [x, z] = [position.x - me.x, position.z - me.z];
      const ahead = x * way.x + z * way.z;
      const beside = z * way.x - x * way.z;
      if (ahead < 0 || ahead > 2.6 || Math.abs(beside) > 1.1) continue;
      let side = beside > 0 ? -1 : 1;
      // Not into the wall.
      if (Math.abs(me.z + side * way.x * 1.8) > arena.pitch.width / 2 - 0.6) side = -side;
      return { x: me.x + way.x * 1.2 - way.z * side * 1.8, z: me.z + way.z * 1.2 + way.x * side * 1.8 };
    }
    return to;
  }

  /** Nobody in front that way, and somebody close behind who would catch up. */
  function canBreakAway({ me, foes, theirs }: Sight): boolean {
    const near = foes.filter(({ role, position }) => role === 'player' && apart(position, me.position) < 4);
    const ahead = ({ position }: Sight['foes'][number]) => (position.x - me.position.x) * theirs.direction > 0.5;
    return near.length > 0 && !near.some(ahead);
  }

  function withBall(sight: Sight): Intent {
    const { me, ball, foes, theirs, now } = sight;
    if (!attack) flair.start(sight);
    attack ??= { ...plan(sight), ...(hasPassed ? { startsAt: sight.now } : {}) };
    hasPassed = false;
    const asker = sight.mates.find(({ id }) => id === sight.asked);
    if (asker) return { note: 'give it back', aim: asker.position, tap: 'pass' };
    const { pressedAt, flickEarlier } = cfg('ai.play');
    const at = me.position;
    const inHands = ball.held === 'hands';
    if (!tricks.canFlickUp(me)) attack.use = 'goal';
    if (sight.wantsHoop) attack.use = 'hoop';
    const use = inHands ? 'hoop' : attack.use;
    const target = use === 'goal' ? { x: theirs.goal.x, z: 0 } : theirs.hoop;
    const from = attack.from + (sight.isBold ? cfg('ai.play.bold.further') : 0);
    const away = apart(at, target);
    const pressed = foes.some(({ position, role }) => role === 'player' && apart(position, at) < pressedAt);

    // Somebody close by makes up its mind for it, for good.
    if (pressed || sight.isBold) attack.startsAt = Math.min(now, attack.startsAt);
    if (now < attack.startsAt) return { note: 'thinking', to: { x: at.x + theirs.direction, z: at.z }, pace: 0.35 };
    // Once it lines up a throw it has made up its mind.
    const flourish = me.charge > 0 || attack.throwsAt ? undefined : flair.now(sight, pressed);
    if (flourish) {
      hasPassed = flourish.tap === 'pass';
      return flourish;
    }
    // They were after the goal. With somebody close by the same press is a trick, and it stays in the hands.
    if (inHands && attack.use === 'goal' && !pressed && me.can.special === undefined && !attack.throwsAt && me.charge === 0) return { note: 'put it down', to: target, tap: 'special' };
    if (inHands) {
      // Close enough, or somebody is about to take it away.
      if (me.charge > 0 || attack.throwsAt || away < from || (pressed && away < cfg('game.aim.sureDistance'))) {
        attack.throwsAt ??= now + mind.skill.aim.lineUpSeconds * (0.6 + 0.8 * random());
        if (now < attack.throwsAt && me.charge === 0) return { note: 'line up a throw', to: target, pace: 0.15 };
        // Holds on for the stripe like a person, unless somebody is about to take it away.
        const wanted = pressed ? 0 : attack.charge;
        return { note: 'throw at the hoop', aim: target, ...(me.charge <= Math.min(0.99, wanted) ? { hold: 'shoot' } : {}) };
      }
      return { note: 'carry it to the hoop', to: round(at, target, foes), rush: canBreakAway(sight) };
    }
    if (use === 'hoop' && away < from + flickEarlier) return { note: 'flick it up', to: me.can.special ? round(at, target, foes) : target, tap: 'special' };

    const near = attack.silly ? 9 : pressed ? from + 1.5 : from;
    if (use === 'goal' && (me.charge > 0 || away < near)) {
      const wanted = pressed && attack.hurries ? 0 : attack.charge;
      attack.aim ??= aimAt(sight);
      const aim = { x: theirs.goal.x, z: attack.aim };
      return { note: 'shoot', to: aim, aim, pace: 1, ...(me.charge <= Math.min(0.99, wanted) ? { hold: 'shoot' } : {}) };
    }
    const them = me.charge > 0 || !tricks.looksFor('them', now) ? undefined : foes.find(({ role, position }) => role === 'player'
      && (position.x - at.x) * theirs.direction > 0 && apart(position, at) < cfg('ai.play.tricks.goesUpTo'));
    if (them) return { note: 'straight at them', to: them.position };
    const lane = Math.max(-1, Math.min(1, attack.lane / 3)) * Math.min(3, away / 2);
    const to = flair.way(sight, { x: theirs.goal.x - theirs.direction * attack.from * 0.8, z: lane });
    return { note: 'dribble', to: round(at, to, foes), rush: canBreakAway(sight) };
  }

  /** Its place in the line-up, moved up or back with the ball, so that they do not all run after it. */
  function place({ me, mates, ball, own }: Sight): Point {
    const team = [me, ...mates].filter(({ role }) => role === 'player').sort((one, two) => (one.id < two.id ? -1 : 1));
    const spots = startingSpots(arena, own.side, mates.length + 1).filter(({ role }) => role === 'player');
    const spot = spots[team.findIndex(({ id }) => id === me.id) % spots.length] ?? { x: 0, z: 0 };
    const half = arena.pitch.length / 2;
    return {
      x: Math.max(-half + 2, Math.min(half - 2, spot.x + ball.position.x * 0.6)),
      z: spot.z + ball.position.z * 0.25,
    };
  }

  /** Near its place, but where the one with the ball can reach it. Kept for a moment, or it would run to and fro. */
  function space(sight: Sight): Point {
    const { me, mates, ball, foes, theirs, now } = sight;
    const { within, before, beside } = cfg('ai.play.space.ring');
    const { hoop } = theirs;
    // The closest one goes to the ring when a friend comes near it with the ball in the hands, for a throw up to them.
    if (tricks.dunksPasses() && ball.held === 'hands' && apart(ball.position, hoop) < within
      && !mates.some(({ id, role, position }) => role === 'player' && id !== ball.holder && apart(position, hoop) < apart(me.position, hoop))) {
      return { x: hoop.x - theirs.direction * before, z: (Math.sign(me.position.z - ball.position.z) || 1) * beside };
    }
    const { x, z } = place(sight);
    // Up the pitch, or whoever has it would have nobody in front of them.
    const at = { x: x + theirs.direction * (cfg('ai.play.space.up') + (sight.isBold ? cfg('ai.play.bold.up') : 0)), z };
    const [half, wide] = [arena.pitch.length / 2 - 1.5, arena.pitch.width / 2 - 1];
    const moved = ({ x, z }: Point) => ({ x: Math.max(-half, Math.min(half, at.x + x)), z: Math.max(-wide, Math.min(wide, at.z + z)) });
    if (now >= aside.until) {
      const { step, room, clear, seconds } = cfg('ai.play.space');
      const others = foes.map(({ position }) => position);
      const good = (by: Point) => {
        const to = moved(by);
        return Math.min(room, ...others.map((other) => apart(other, to))) + (isWayClear(ball.position, to, others) ? clear : 0) - Math.hypot(by.x, by.z) * 0.3;
      };
      const [best] = [0, 1].flatMap((ahead) => [0, -1, 1].map((beside) => ({ x: ahead * theirs.direction * step, z: beside * step })))
        .map((by) => ({ by, good: good(by) })).sort((one, two) => two.good - one.good);
      aside = { x: best?.by.x ?? 0, z: best?.by.z ?? 0, until: now + seconds };
    }
    return moved(aside);
  }

  /** Up the pitch from their own keeper, on the emptier side, where a throw can reach them. */
  function open(sight: Sight): Intent {
    const { ball, foes, mates, theirs } = sight;
    const { x, z } = place(sight);
    const [half, wide] = [arena.pitch.length / 2 - 2, arena.pitch.width * 0.25];
    const { ahead } = cfg('ai.play.keeperThrow');
    // Chosen once, or it would run to and fro as they come across.
    freeSide ||= foes.filter(({ role }) => role === 'player').reduce((sum, { position }) => sum + position.z, 0) > 0 ? -1 : 1;
    const alone = !mates.some(({ role }) => role === 'player');
    const from = ball.position.x + theirs.direction * ahead;
    return {
      note: 'get free',
      to: { x: Math.max(-half, Math.min(half, theirs.direction > 0 ? Math.max(from, x) : Math.min(from, x))), z: alone ? freeSide * wide : z },
      wait: true,
    };
  }

  /** So far into the other half that somebody who likes to wait stays at home. */
  const isFar = ({ ball, own }: Sight) => -ball.position.x * own.direction >= mind.skill.chasing.goesPast + 1;

  /**
   * Somebody who likes to wait does so in their own half. Every now and then the closest of them goes over for a little while and tries one tackle,
   * or whoever has the ball could stay in a corner in peace and do tricks there until the bar is full.
   */
  function waitsFor(sight: Sight, isClosest: boolean): Intent | undefined {
    const { ball, own, now } = sight;
    const { goesPast } = mind.skill.chasing;
    if (!isFar(sight)) return undefined;
    const over = now - farSince - mind.skill.reactions.comesOverSeconds;
    if (over > cfg('ai.play.staysOverSeconds')) farSince = now;
    else if (isClosest && over > 0) return undefined;
    return { note: 'let them come', to: { x: -own.direction * goesPast, z: ball.position.z * 0.5 }, wait: true };
  }

  function defend(sight: Sight, carrier: Sight['foes'][number], isClosest: boolean): Intent {
    const { me, ball, own, now, sinceWhistle } = sight;
    const { lungeAt, patienceSeconds, standingSeconds, rushFrom } = cfg('ai.play');
    const { reactions, chasing } = mind.skill;
    const patience = () => now + (1 - chasing.eagerness) * patienceSeconds * (0.5 + random());
    const stand = () => { stood = { at: { x: ball.position.x, z: ball.position.z }, since: now }; };
    if (foe !== carrier.id) {
      foe = carrier.id;
      stand();
      isKickOff = sinceWhistle < 1;
      // Time to look at the buttons.
      pressFrom = isKickOff ? now + reactions.kickOffSeconds : patience();
    } else if (apart(ball.position, stood.at) > 1) {
      stand();
      if (isKickOff) pressFrom = patience();
      isKickOff = false;
    }
    const tired = now - stood.since > (isKickOff ? reactions.kickOffSeconds : standingSeconds);
    const toGoal = apart(ball.position, { x: own.goal.x, z: 0 });
    const share = Math.min(1, chasing.standsOff / Math.max(1, toGoal));
    const guard = { x: ball.position.x + (own.goal.x - ball.position.x) * share, z: ball.position.z * (1 - share) };
    if (carrier.role === 'keeper' && ball.held === 'hands') return { note: 'back off', to: { x: own.goal.x * 0.25, z: guard.z }, wait: true };
    const waits = tired ? undefined : waitsFor(sight, isClosest);
    if (waits) return waits;
    if (!tired && (now < pressFrom || now < tackleFrom)) {
      // They have got past.
      const beaten = (ball.position.x - me.position.x) * own.direction > 0.5 && apart(me.position, guard) > rushFrom;
      return { note: 'stay goal side', to: guard, wait: true, rush: beaten };
    }
    if (apart(me.position, ball.position) < lungeAt) {
      stand();
      isKickOff = false;
      farSince = now;
      tackleFrom = now + chasing.tackleEverySeconds * (0.6 + 0.8 * random());
      return { note: 'tackle', aim: ball.position, tap: 'pass' };
    }
    return {
      note: 'close in',
      to: { x: ball.position.x + carrier.velocity.x * 0.2, z: ball.position.z + carrier.velocity.z * 0.2 },
      rush: apart(me.position, ball.position) > rushFrom,
    };
  }

  /** To a prize on the pitch, a while after it is there. Only the closest of them, and not while the ball is by their own goal. */
  function runsFor({ me, ball, own, prize }: Sight, helpers: Sight['mates']): Intent | undefined {
    if (!prize || prize.since < mind.skill.reactions.prizeSeconds) return undefined;
    const mine = apart(me.position, prize);
    if (apart(ball.position, { x: own.goal.x, z: 0 }) < cfg('ai.play.prizeNotWithin') || helpers.some(({ position }) => apart(position, prize) < mine)) return undefined;
    return { note: 'that one is mine', to: { x: prize.x, z: prize.z }, rush: true };
  }

  function chase(sight: Sight): Intent {
    const { me, ball, now } = sight;
    if (!loose) {
      loose = true;
      chaseFrom = now + (hasPassed || isOurs ? 0 : random() * mind.skill.reactions.hesitateSeconds * 0.5);
      willJump = random() < 0.4;
    }
    const { position, velocity } = ball;
    const waits = !hasPassed && !isOurs && now < chaseFrom + cfg('ai.play.standingSeconds') / 2 ? waitsFor(sight, true) : undefined;
    if (waits) return waits;
    if (now < chaseFrom) return { note: 'watching it', to: position, pace: 0.3, wait: true };
    const { length, width } = arena.pitch;
    let to: Point = position;
    // Where the ball will be by the time they get there. A better guess of the time gives a better guess of the place.
    for (let guess = 0; guess < 3; guess++) {
      const seconds = Math.min(2, apart(me.position, to) / cfg('game.player.runSpeed'));
      to = { x: offTheWall(position.x + velocity.x * seconds * 0.9, length), z: offTheWall(position.z + velocity.z * seconds * 0.9, width) };
    }
    to = tricks.sees(sight) ?? to;
    if (willJump && position.y > 1.5 && position.y < 2.6 && apart(me.position, position) < 1) return { note: 'jump for it', to, tap: 'shoot' };
    // Not for one in the air, which is mostly a keeper's throw to her.
    return { note: 'get the ball', to, rush: position.y < cfg('game.player.gatherHeight') && apart(me.position, to) > cfg('ai.play.rushFrom') };
  }

  return (sight: Sight): Intent => {
    const { me, mates, foes, ball } = sight;
    const isKeepers = ball.held === 'hands' && mates.some(({ id, role }) => id === ball.holder && role === 'keeper');
    if (!isKeepers) freeSide = 0;
    if (!isFar(sight)) farSince = sight.now;
    if (me.ball !== null) {
      foe = null;
      loose = false;
      return withBall(sight);
    }
    attack = null;
    const helpers = mates.filter(({ role }) => role === 'player');
    const mine = apart(me.position, ball.position);
    const closest = helpers.every(({ id, position }) => apart(position, ball.position) > mine || (apart(position, ball.position) === mine && id > me.id));
    const carrier = foes.find(({ id }) => id === ball.holder);
    const prize = runsFor(sight, helpers);
    if (prize) {
      loose = false;
      foe = null;
      return prize;
    }
    if (ball.holder !== null) isOurs = helpers.some(({ id }) => id === ball.holder);
    if (carrier) {
      loose = false;
      hasPassed = false;
      // The next one comes to help from close by, never all of them.
      const before = helpers.filter(({ position }) => apart(position, ball.position) < mine).length;
      const comesToo = before === 1 && carrier.role === 'player' && mine < mind.skill.reactions.helpsWithin;
      return closest || comesToo ? defend(sight, carrier, closest) : { note: 'cover', to: place(sight), wait: true };
    }
    foe = null;
    if (ball.holder !== null) {
      loose = false;
      return isKeepers ? open(sight) : { note: 'find space', to: helpers.length ? space(sight) : place(sight), wait: true };
    }
    // Whoever gets to it first goes: closest is the one who has just passed it.
    const mySeconds = secondsTo(ball, me.position);
    const first = helpers.every(({ id, position }) => {
      const seconds = secondsTo(ball, position);
      return seconds > mySeconds || (seconds === mySeconds && (apart(position, ball.position) > mine || (apart(position, ball.position) === mine && id > me.id)));
    });
    return first && ball.live ? chase(sight) : { note: 'keep my place', to: place(sight), wait: true };
  };
}
