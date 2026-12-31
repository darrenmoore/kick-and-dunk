import { cfg } from '../../content/config.ts';
import type { MoveNumbers } from '../../content/moves.ts';
import { isCaughtBy } from '../ball.ts';
import { inArea } from '../keeper.ts';
import { apart, headAt, inTheWay, isThatWay, landing, nearestGoal, nearestHoop, overRing, toGoal } from './places.ts';
import type { Look, Moment } from './rule.ts';

const hoopWithin = (look: Look, { reach }: MoveNumbers) => {
  const end = nearestHoop(look);
  return end !== undefined && apart(look.me.state.position, end.hoop) < reach;
};

/**
 * When something can be done, in order: the first that fits, and that her team has a move for, wins the button. So C is the super with
 * a full bar, a flick with somebody in the way, and without either what it always was.
 */
export const moments = {
  'super-dunk': { button: 'special', super: true, seeks: 'hoop', fits: (look, numbers) => look.ball !== undefined && hoopWithin(look, numbers) },
  'super-kick': { button: 'special', super: true, fits: (look) => look.ball?.state.held === 'feet' && look.ends.length > 0 },
  'over-them': {
    button: 'special', seeks: 'them',
    fits(look, { reach }) {
      const them = look.ball?.state.held === 'feet' ? inTheWay(look, reach) : undefined;
      return them !== undefined && landing(look, them) !== undefined;
    },
  },
  'round-them': { button: 'special', seeks: 'them', fits: (look, { reach }) => look.ball !== undefined && inTheWay(look, reach) !== undefined },
  /** Winding up a shot with somebody near enough to believe it. */
  'winding-up': {
    button: 'run', holds: 'shoot',
    fits: ({ me, ball, foes }, { reach }) => ball?.state.held === 'feet' && me.charging && me.state.charge > cfg('game.shot.windUp.after')
      && foes.some(({ state: { position } }) => apart(position, me.state.position) < reach),
  },
  /** Not whether she may take it: just after the pass she may not yet. One to a friend is theirs, unless it has missed them and come off a wall. */
  'just-passed': {
    button: 'run', seeks: 'wall',
    fits: ({ me, balls }) => balls.some(({ state: { id, held, live }, wallPass, offWall }) => me.passed?.ball === id && held === 'free' && live && (wallPass !== null || offWall)),
  },
  /** The friend has it, or it is on its way to them. */
  'just-gave': {
    button: 'pass', friend: true,
    fits: ({ me: { gave }, ball, balls }) => gave !== null && ball === undefined && balls.some(({ state: { id, held, holder }, meantFor }) =>
      id === gave.ball && (holder === gave.mate.state.id || (held === 'free' && meantFor?.player === gave.mate.state.id))),
  },
  'friend-at-hoop': { button: 'pass', friend: true, seeks: 'friend', bots: 'now', fits: (look, { reach }) => look.ball?.state.held === 'hands' && friendAtHoop(look, reach) !== undefined },
  /** Only together with whoever threw it up for them. */
  'thrown-up': { button: 'shoot', bots: 'never', fits: () => false },
  /** Not from close by, which is a plain tackle, and not before she can tackle again, or slide after slide would be faster than running. */
  'running-after': {
    button: 'pass',
    fits(look, { reach }) {
      const { from, degrees, running } = cfg('tricks.slide');
      const { me, foes, balls, world } = look;
      const { position, velocity } = me.state;
      return look.ball === undefined && me.tackleWait <= 0 && Math.hypot(velocity.x, velocity.z) > running && foes.some(({ state: them }) => {
        const away = apart(them.position, position);
        const isSafe = them.role === 'keeper' && balls.some(({ state: { holder, held } }) => holder === them.id && held === 'hands') && world.shape.ends.some((end) => inArea(them.position, end));
        return them.ball !== null && !isSafe && away > from && away < reach && isThatWay(look, them.position, degrees);
      });
    },
  },
  /** It says so only when the throw is going to miss: one that goes in needs no help. */
  'own-throw': {
    button: 'shoot', inAir: true, bots: 'now',
    fits(look, { reach }) {
      const end = nearestHoop(look);
      const ball = end && apart(look.me.state.position, end.hoop) < reach ? ownThrow(look) : undefined;
      return end !== undefined && ball !== undefined && overRing(look, ball, end, true) !== undefined;
    },
  },
  'high-ball': {
    button: 'shoot', inAir: true, bots: 'now',
    fits(look, { reach }) {
      const end = nearestGoal(look);
      // Further away she only wants to catch what her keeper throws her.
      return end !== undefined && look.ball === undefined && toGoal(look, end) < cfg('tricks.head.goalWithin') && look.balls.some((ball) => look.canTake(ball) && headAt(look, ball, reach) !== undefined);
    },
  },
  'low-ball': {
    button: 'shoot', inAir: true, bots: 'now',
    fits: (look, { reach }) => {
      const end = nearestGoal(look);
      return end !== undefined && toGoal(look, end) < cfg('tricks.low.goalWithin') && lowBall(look, reach) !== undefined;
    },
  },
  'near-hoop': { button: 'shoot', bots: 'never', seeks: 'hoop', fits: (look, numbers) => look.ball?.state.held === 'hands' && hoopWithin(look, numbers) },
  /** Starts when Shoot is let go: until then she is taking aim. */
  'in-hands': { button: 'shoot', bots: 'never', whenLetGo: true, fits: ({ ball }) => ball?.state.held === 'hands' },
} as const satisfies Record<string, Moment>;

/** A ball in the air that nobody has touched since she threw it. */
export const ownThrow = ({ me: { state: { id } }, ball: hers, balls }: Look) => (hers ? undefined
  : balls.find(({ onlyFor, state: { held, live, lastTouch, position, velocity } }) => held === 'free' && live && lastTouch === id && onlyFor === null
    // High enough at some time. Looking ahead takes a while, and this is asked at every step.
    && position.y + (Math.max(0, velocity.y) ** 2) / (2 * cfg('game.ball.gravity')) > cfg('tricks.slamBack.from')));

/** Whom she would throw it up to: somebody by the hoop, that way, who can still jump. */
export function friendAtHoop(look: Look, reach: number) {
  const end = nearestHoop(look);
  return end && look.mates.filter(({ grounded, doing, state: { role, action, position } }) => role === 'player' && grounded && !doing && action !== 'stumble' && action !== 'tackle'
    && apart(position, end.hoop) < reach && isThatWay(look, position, cfg('game.aim.passCone')))
    .sort((one, two) => apart(one.state.position, end.hoop) - apart(two.state.position, end.hoop))[0];
}

/** The nearest loose ball at about the height of her middle. */
export function lowBall({ me: { state: { id, position } }, ball: hers, balls, canTake }: Look, reach: number) {
  const { from, to } = cfg('tricks.low');
  if (hers) return undefined;
  return balls.filter((ball) => canTake(ball) && !isCaughtBy(ball, id) && ball.state.position.y > position.y + from && ball.state.position.y < position.y + to && apart(ball.state.position, position) < reach)
    .sort((one, two) => apart(one.state.position, position) - apart(two.state.position, position))[0];
}

/** One by the word in a move's file, or nothing if there is none. */
export const momentCalled = (id: string): Moment | undefined => (Object.hasOwn(moments, id) ? moments[id as keyof typeof moments] : undefined);
