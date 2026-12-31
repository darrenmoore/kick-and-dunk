import { cfg } from '../../content/config.ts';
import type { Move } from '../../content/moves.ts';
import { createRandom } from '../../core/random.ts';
import type { Point } from '../arena_shape.ts';
import { momentCalled } from '../moves/moments.ts';
import { BUTTONS } from '../player.ts';
import type { AnyButton, Command, MatchSetup } from '../types.ts';
import { between, type Mind } from './mind.ts';
import { apart, type Sight } from './sight.ts';

/** What the players of one team know of each other's tricks, or one after the other would do the same to her. */
export interface Together {
  /** Seconds since the match began. Nobody does another before. */
  notBefore: number;
  /** When they last did each move. */
  done: Map<string, number>;
  /** When they will use their super, and from how far. Made up when the bar gets full. */
  bigOne: { at: number; from: number } | null;
}
export const newTogether = (): Together => ({ notBefore: 0, done: new Map(), bigOne: null });

/** Seconds. Somebody stepping aside for a moment is still the same chance to do something. */
const SAME_CHANCE = 0.5;
/** Seconds. Longer than any move takes. */
const ONE_MOVE = 3;
/** The cosine of how far the stick may turn in the step of a press: about 15 degrees. */
const TURNED = 0.97;
const ANY: readonly AnyButton[] = [...BUTTONS, 'run'];

function towards(from: Point, to: Point, pace: number): Command['move'] {
  const away = Math.max(0.1, apart(from, to));
  return { x: ((to.x - from.x) / away) * pace, z: ((to.z - from.z) / away) * pace };
}

/**
 * The moves of a computer player. They see what each of their own buttons would do, as she sees her hints, make up their mind once for
 * each chance, and show for a moment what is coming. Without moves in the match it does nothing.
 */
export function createTricks({ setup, player, mind, seed, together, hasSupers }: {
  setup: MatchSetup; player: string; mind: Mind; seed: number; together: Together;
  /** Not for friends of a person: she has earned it. */
  hasSupers: boolean;
}) {
  // Luck of its own, or a new move would change everything else they do.
  const random = createRandom(seed + 77);
  const team = setup.players.find(({ id }) => id === player)?.team ?? '';
  const favourite = setup.favourites?.[player];
  /** What they have made up their mind to do, and whether they show it first. */
  let plan: { button: AnyButton; id: string; pressAt: number; shows: boolean; hadBall: boolean } | null = null;
  /** Pressed with the stick turned at the same moment, so that nobody knew yet what it would do. It waits one step for the answer. */
  let waiting: { button: AnyButton; move: Command['move'] } | null = null;
  /** Whether they have thought of not shooting after all. */
  let thought = false;
  /** By button, the move that it gave, and when that was. */
  const seen = new Map<AnyButton, { id: string; at: number }>();

  /** Whether they see through a run after the ball that is going on. */
  let reads: boolean | null = null;

  const moveCalled = (id: string): Move | undefined => {
    const all = cfg('moves');
    return Object.hasOwn(all, id) ? all[id] : undefined;
  };
  const momentOf = (id: string) => momentCalled(moveCalled(id)?.moment ?? '');
  const seeks = () => (favourite === undefined ? undefined : momentOf(favourite)?.seeks);

  function wants(id: string, sight: Sight): boolean {
    const { tricks: { chance }, reactions: { heads }, chasing: { slides } } = mind.skill;
    const moment = momentOf(id);
    const { likesBest, sameAgainSeconds } = cfg('ai.play.tricks');
    // The same thing again and again is dull. One they did a moment ago comes back little by little.
    const isBack = Math.min(1, (sight.now - (together.done.get(id) ?? -Infinity)) / sameAgainSeconds);
    const usual = isBack * (moment?.bots === 'now' ? heads : sight.now < together.notBefore ? 0 : moment?.button === 'pass' && !moment.friend ? slides : chance);
    if (id === favourite) return random() < (usual && usual + (1 - usual) * likesBest * isBack);
    // Somebody with a favourite does less of the rest, or there would be no time for it.
    return random() < (favourite === undefined || moment?.bots === 'now' ? usual : usual * (1 - likesBest));
  }

  /** They have done one, and nobody of theirs does another for a while. */
  function rest(id: string, now: number): void {
    together.notBefore = now + mind.skill.reactions.trickAgainSeconds * (0.7 + 0.6 * random());
    together.done.set(id, now);
  }

  /** Behind with hardly any time left, when a super kept for later is one too many. */
  function isLastChance({ clock, isBehind }: Sight): boolean {
    const { rules } = setup;
    return isBehind && clock !== null && rules !== undefined && rules.secondsPerHalf > 0 && !clock.golden && clock.half === rules.halves && clock.seconds <= cfg('surprises.rocket.last');
  }

  /** Whether this is the moment for the super. */
  function isBigMoment(sight: Sight): boolean {
    const { me, theirs, now } = sight;
    if (!hasSupers) return false;
    together.bigOne ??= { at: now + mind.skill.reactions.superAfterSeconds * (0.6 + 0.8 * random()), from: between(random, cfg('ai.play.tricks.superFrom')) };
    return (isLastChance(sight) || now > together.bigOne.at) && apart(me.position, { x: theirs.goal.x, z: 0 }) < together.bigOne.from;
  }

  /** A press of pass or special while the stick turns waits for one step: until then nobody knows what it would do. */
  function turnFirst(next: Command, { move: was, ...held }: Command): Command {
    if (waiting) {
      const command = { ...next, move: waiting.move, [waiting.button]: true };
      waiting = null;
      return command;
    }
    const { move } = next;
    const [far, before] = [Math.hypot(move.x, move.z), Math.hypot(was.x, was.z)];
    const button = (['pass', 'special'] as const).find((each) => next[each] && !held[each]);
    if (!button || far < 0.1 || move.x * was.x + move.z * was.z >= TURNED * far * before) return { ...next };
    waiting = { button, move };
    return { ...next, [button]: false };
  }

  return {
    /** Whether they would like to go up to somebody or to a wall, because of what they like best. */
    looksFor: (what: 'them' | 'wall', now: number): boolean => seeks() === what && now > together.notBefore,
    /** Metres from the hoop to go to before throwing. Close enough for a dunk, or not at all. */
    throwsFrom(usual: number): number {
      const reach = (setup.moves?.[team] ?? []).map(moveCalled).find((move) => move?.moment === 'near-hoop')?.numbers.reach;
      if (reach === undefined) return usual;
      const { dunks } = mind.skill.tricks;
      const { dunkInside, throwOutside, likesBest } = cfg('ai.play.tricks');
      return random() < (seeks() === 'hoop' ? dunks + (1 - dunks) * likesBest : dunks) ? reach - dunkInside : Math.max(reach + throwOutside, usual);
    },
    /** Whether their team can throw one up to somebody at the hoop. */
    dunksPasses: (): boolean => (setup.moves?.[team] ?? []).some((id) => momentOf(id)?.seeks === 'friend'),
    /** With a full bar the button for flicking it up is the super, and would be gone by mistake. */
    canFlickUp: ({ can }: Sight['me']): boolean => can.special === undefined || !momentOf(can.special)?.super,
    /** Where somebody of the others is running to meet a loose ball, for whoever sees it coming. */
    sees({ foes, me }: Sight): Point | undefined {
      const to = foes.find(({ move }) => move?.to)?.move?.to;
      if (!to) reads = null;
      else reads ??= random() < mind.skill.reactions.readsRuns;
      return to && reads && apart(me.position, to) < cfg('ai.play.tricks.readsWithin') ? to : undefined;
    },
    /** Changes what they are about to press. `last` is what they pressed a step ago. */
    answer(sight: Sight, next: Command, last: Command): { command: Command; note?: string } {
      if (!setup.moves) return { command: next };
      const { me, foes, now } = sight;
      // One that they did by accident, turning as they pressed something else, is a trick as well.
      const doing = me.move ? momentOf(me.move.id) : undefined;
      if (me.move && doing && !doing.bots && !doing.super && now - (together.done.get(me.move.id) ?? -Infinity) > ONE_MOVE) rest(me.move.id, now);
      const command = turnFirst(next, last);
      // Going on with a move, the stick could only let go of it, and other buttons end it.
      if (me.move) Object.assign(command, { move: me.move.to ? towards(me.position, me.move.to, 1) : command.move });
      // Held on through a pass at a wall it would count as running after it.
      if (command.pass) command.run = false;
      if (me.charge === 0) thought = false;
      const offers = ANY.flatMap((button) => {
        const id = me.can[button];
        const moment = id === undefined ? undefined : momentOf(id);
        if (id !== undefined && moment?.bots === 'never') return [];
        // Only on purpose, or half of what they press would turn into a trick.
        if (moment || me.move) command[button] = false;
        return id !== undefined && moment ? [{ button, id, moment }] : [];
      });
      // Letting go of a shot to do something else would be a shot.
      if (me.charge > 0) {
        plan = null;
        // Except to swing and not kick. They think of it once for each shot.
        const fakes = offers.find(({ button }) => button === 'run');
        if (fakes && !thought) {
          thought = true;
          if (!last.run && wants(fakes.id, sight)) {
            rest(fakes.id, now);
            return { command: { ...command, run: true, shoot: true }, note: 'a fake' };
          }
        }
        return { command };
      }
      for (const { button, id, moment } of offers) {
        if (moment.super) {
          if (!isBigMoment(sight) || last[button]) continue;
          together.bigOne = null;
          // Exactly the way they were told that it would work.
          return { command: { ...command, [button]: true, move: last.move }, note: 'here comes the big one' };
        }
        const known = seen.get(button);
        const isNew = known?.id !== id || now - known.at > SAME_CHANCE;
        seen.set(button, { id, at: now });
        if (!isNew || plan || !wants(id, sight)) continue;
        const shows = moment.seeks === 'them';
        plan = { button, id, shows, hadBall: me.ball !== null, pressAt: now + (shows ? mind.skill.reactions.tellSeconds : 0) };
      }
      if (plan && (now > plan.pressAt + SAME_CHANCE || plan.hadBall !== (me.ball !== null))) plan = null;
      if (!plan) return { command };
      const { button, id, pressAt, shows } = plan;
      if (now >= pressAt && me.can[button] === id && !last[button]) {
        plan = null;
        rest(id, now);
        return { command: { ...command, [button]: true, move: last.move }, note: 'a trick' };
      }
      const [first, ...others] = foes;
      if (!shows || !first) return { command };
      // Slowly up to them, so that they see that something is coming.
      const them = others.reduce((best, foe) => (apart(foe.position, me.position) < apart(best.position, me.position) ? foe : best), first);
      const move = towards(me.position, them.position, cfg('ai.play.tricks.tellPace'));
      return { command: { move, pass: false, shoot: false, special: false, run: false }, note: 'about to do a trick' };
    },
  };
}
export type Tricks = ReturnType<typeof createTricks>;
