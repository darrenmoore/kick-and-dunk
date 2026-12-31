import { cfg } from '../../content/config.ts';
import type { Move } from '../../content/moves.ts';
import type { Random } from '../../core/random.ts';
import type { End } from '../arena_shape.ts';
import type { Ball } from '../ball.ts';
import { foresee } from '../foresee.ts';
import { begin, type Button, type Runner } from '../player.ts';
import type { AnyButton, Command, MatchEvent, MatchSetup, MatchState, Vec3 } from '../types.ts';
import type { World } from '../world.ts';
import { afterShot, countMove, forgetCombo, newHype } from './hype.ts';
import { ruleCalled } from './index.ts';
import { momentCalled, moments } from './moments.ts';
import { apart } from './places.ts';
import type { Look, Stage, Steer } from './rule.ts';

/** What moves need from the match they are in. The match decides who has the ball; moves only ask it. */
export interface Field {
  setup: MatchSetup;
  state: MatchState;
  world: World;
  runners: readonly Runner[];
  balls: readonly Ball[];
  random: Random;
  ask(runner: Runner, came: () => void): void;
  endsFor(runner: Runner): End[];
  others(runner: Runner): Runner[];
  ballOf(runner: Runner): Ball | undefined;
  /** The goal a keeper is standing at, if it is theirs to guard. */
  guarding(runner: Runner): End | undefined;
  ready(ball: Ball, runner: Runner): boolean;
  take(runner: Runner, ball: Ball, held: 'feet' | 'hands'): void;
  send(runner: Runner, ball: Ball, velocity: Vec3, type: 'kick' | 'pass' | 'throw'): void;
  throwIt(runner: Runner, ball: Ball, command: Command): void;
  /** A keeper gets a hand to it, up at the hoop. */
  knockOut(keeper: Runner, ball: Ball, end: End): void;
  /** A tackle that got nobody. */
  miss(runner: Runner): void;
  emit(event: MatchEvent): void;
}

const STILL: Command = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };
/** Nobody starts anything while they are in the middle of these. */
const BUSY: ReadonlySet<string> = new Set(['stumble', 'dive', 'spread', 'fooled']);
const MOMENTS = Object.keys(moments);

/** Which moves can be done, starting one, going on with it, and what it counts for. Without moves in the setup it does nothing at all. */
export function createMoves(field: Field) {
  const { setup, state, world, runners, balls, random } = field;
  const movesOf = ({ state: { team } }: Runner): readonly string[] => setup.moves?.[team] ?? [];
  for (const team of Object.keys(setup.attacks)) if (setup.moves?.[team]?.length) state.hype[team] = newHype();
  const isSuper = (id: string) => momentCalled(moveCalled(id)?.moment ?? '')?.super === true;
  const isPlaying = () => state.clock === null || state.clock.phase === 'play';
  const moveCalled = (id: string): Move | undefined => {
    const all = cfg('moves');
    return Object.hasOwn(all, id) ? all[id] : undefined;
  };

  /** Several players ask for the same path in one step, and looking ahead is most of the work. */
  const paths = new Map<Ball, { of: string; path: readonly Vec3[] }>();
  function pathOf(ball: Ball): readonly Vec3[] {
    const { position: at, velocity: v } = ball.state;
    const of = [at.x, at.y, at.z, v.x, v.y, v.z, ball.rising].join();
    let known = paths.get(ball);
    if (known?.of !== of) {
      known = { of, path: foresee(ball, world, cfg('tricks.head.latest')) };
      paths.set(ball, known);
    }
    return known.path;
  }

  const lookOf = (me: Runner, command: Command): Look => ({
    me, command, balls, world, pathOf,
    ball: field.ballOf(me),
    ends: field.endsFor(me),
    foes: field.others(me),
    mates: runners.filter((each) => each !== me && each.state.team === me.state.team),
    canTake: (ball) => field.ready(ball, me),
  });

  /** The move each button would start now. The hint and the button both ask here, so they always agree. */
  function offers(me: Runner, command: Command): Partial<Record<AnyButton, string>> {
    const has = movesOf(me);
    const { action, team } = me.state;
    if (!has.length || !isPlaying() || BUSY.has(action) || (me.doing && !me.doing.hasActed) || field.guarding(me)) return {};
    const look = lookOf(me, command);
    const can: Partial<Record<AnyButton, string>> = {};
    for (const name of MOMENTS) {
      const moment = momentCalled(name);
      if (!moment || can[moment.button] || (moment.super && (state.hype[team]?.full ?? 0) < 1) || !(me.grounded || moment.inAir)) continue;
      const id = has.find((each) => {
        const move = moveCalled(each);
        return move?.moment === name && ruleCalled(move.does) !== undefined;
      });
      const move = id === undefined ? undefined : moveCalled(id);
      if (move && moment.fits(look, move.numbers)) can[moment.button] = move.id;
    }
    // Somebody with a favourite does that one whenever it fits as well, but not in place of a super.
    const favourite = moveCalled(setup.favourites?.[me.state.id] ?? '');
    const moment = favourite && has.includes(favourite.id) && ruleCalled(favourite.does) ? momentCalled(favourite.moment) : undefined;
    const usual = moment && moveCalled(can[moment.button] ?? '');
    if (favourite && moment && usual && !momentCalled(usual.moment)?.super && moment.fits(look, favourite.numbers)) can[moment.button] = favourite.id;
    return can;
  }

  function show(me: Runner): void {
    const { doing } = me;
    if (!doing) return;
    const { time, windUp, recovery, hasActed } = doing;
    const after = recovery > 0 ? Math.min(1, Math.max(0, time - windUp) / recovery) : 1;
    me.state.move = { id: doing.id, through: hasActed ? 1 + after : windUp > 0 ? Math.min(1, time / windUp) : 1, to: doing.to?.() ?? null };
  }

  /** `came` is for the second of two who do something together: then it counts for the first. */
  function start(me: Runner, id: string, command: Command, came?: () => void): void {
    const move = moveCalled(id);
    const rule = move && ruleCalled(move.does);
    const moment = move && momentCalled(move.moment);
    if (!move || !rule || !moment) return;
    me.doing?.goesInto?.();
    // C while X is held down would shoot as well.
    Object.assign(me, { charging: false, tackling: false, catching: false });
    me.state.charge = 0;
    begin(me, 'move');
    field.emit({ type: 'move', stage: 'start', move: id, player: me.state.id, at: { ...me.state.position } });
    const { windUp, recovery } = move.numbers;
    const stage: Stage = {
      ...lookOf(me, command), random,
      numbers: move.numbers,
      take: (ball, held) => field.take(me, ball, held),
      send: (ball, velocity, type) => field.send(me, ball, velocity, type),
      throwIt: (ball, now) => field.throwIt(me, ball, now),
      isKnockedOut(ball, end) {
        // Whoever has earned a super gets it.
        if (moment.super) return false;
        const { blockFrom, blockWithin } = cfg('tricks.dunk');
        const keeper = field.others(me).find((other) => field.guarding(other) === end && other.state.action !== 'stumble'
          && other.state.position.y > blockFrom && apart(other.state.position, end.hoop) < blockWithin);
        if (keeper) field.knockOut(keeper, ball, end);
        return keeper !== undefined;
      },
      ask: (back) => field.ask(me, back),
      joins: (mate, other) => start(mate, other, STILL, () => worked(me, id)),
      worked: came ?? (() => void (move.countsWhen === 'done' && worked(me, id))),
    };
    const plan = rule(stage);
    me.doing = { windUp, recovery, ...plan, id, time: 0, hasActed: false };
    // Once for each pass.
    me.passed = null;
    const hype = state.hype[me.state.team];
    if (moment.super && hype) {
      hype.full = 0;
      me.safe = Math.max(me.safe, me.doing.windUp + cfg('tricks.safeAfterSuper'));
    }
    show(me);
  }

  function end(me: Runner): void {
    if (me.tackling) field.miss(me);
    me.catching = false;
    begin(me, me.grounded ? 'run' : 'jump');
  }

  function goOn(me: Runner, command: Command, dt: number): Steer {
    const { doing } = me;
    if (!doing) return undefined;
    doing.time += dt;
    if (!doing.hasActed && doing.holdsBall && me.state.ball === null) return end(me), undefined;
    if (!doing.hasActed && doing.time > doing.windUp - dt / 2) {
      doing.hasActed = true;
      field.emit({ type: 'move', stage: 'act', move: doing.id, player: me.state.id, at: { ...me.state.position } });
      doing.act?.(command);
    }
    const isLate = doing.time > Math.min(doing.windUp + doing.recovery, cfg('tricks.longestSeconds'));
    if (isLate || (doing.hasActed && doing.isOver?.())) return end(me), undefined;
    const steer = doing.steer?.(command, dt);
    show(me);
    return steer;
  }

  /** What a press does with moves: true if it was used, false if it is for later, nothing if the button does what it always does. */
  function press(me: Runner, button: Button, command: Command): boolean | undefined {
    if (!movesOf(me).length) return undefined;
    const id = offers(me, command)[button];
    if (id !== undefined && momentCalled(moveCalled(id)?.moment ?? '')?.whenLetGo) {
      if (me.doing) end(me);
      return undefined;
    }
    if (id !== undefined) {
      start(me, id, command);
      return true;
    }
    if (!me.doing) return undefined;
    if (!me.doing.hasActed || me.state.ball === null) return false;
    // Pressing it again and again must not cut it short.
    if (momentCalled(moveCalled(me.doing.id)?.moment ?? '')?.button === button) return true;
    // She is never locked in: with the ball, any button ends what is left of a move. It may have come off in this very step.
    me.doing.isOver?.();
    end(me);
    return undefined;
  }

  /**
   * Shoot let go with the ball in her hands. True if a move throws it. Never a dunk, which is for a press: or whoever holds on and walks up to
   * the hoop would get one every time.
   */
  function letGo(me: Runner, command: Command): boolean {
    if (!me.grounded || !isPlaying() || BUSY.has(me.state.action)) return false;
    const look = lookOf(me, command);
    const id = movesOf(me).find((each) => {
      const move = moveCalled(each);
      const moment = momentCalled(move?.moment ?? '');
      return move && moment?.whenLetGo && moment.fits(look, move.numbers);
    });
    if (id === undefined) return false;
    start(me, id, command);
    return true;
  }

  function pressRun(me: Runner, command: Command): void {
    if (!movesOf(me).length) return;
    const id = offers(me, command).run;
    if (id !== undefined) start(me, id, command);
  }

  /** A move came off. Supers are what the bar is for, and do not count for it. */
  function worked(me: Runner, id: string): void {
    const { team, id: player, position } = me.state;
    const [hype, move] = [state.hype[team], moveCalled(id)];
    if (!hype || !move || isSuper(id)) return;
    const { points, isNowFull } = countMove(hype, id, move.points, movesOf(me).some(isSuper));
    field.emit({ type: 'trick', move: id, player, team, count: hype.count, points, at: { ...position } });
    if (isNowFull) field.emit({ type: 'hype-full', team });
  }

  /** A team without a super has no use for the bar. */
  const canFill = (team: string) => state.hype[team] !== undefined && (setup.moves?.[team] ?? []).some(isSuper);

  return {
    canFill,
    /** All of the bar at once, for a surprise. */
    fill(team: string): void {
      const hype = state.hype[team];
      if (!hype || !canFill(team) || hype.full === 1) return;
      hype.full = 1;
      field.emit({ type: 'hype-full', team });
    },
    isSuperOn: () => runners.some(({ doing }) => doing !== null && doing !== undefined && isSuper(doing.id)),
    offers, start, goOn, press, letGo, pressRun, worked,
    /** One that only counts when it goes in, and has. */
    scored(me: Runner, id: string): void {
      if (moveCalled(id)?.countsWhen === 'scored') worked(me, id);
    },
    /** She has shot or thrown, and not by a move. */
    shot({ state: { team } }: Runner): void {
      const hype = state.hype[team];
      if (hype) afterShot(hype);
    },
    /** After everything else in a step: combos run out, and what each button would do now is worked out. */
    endStep(commands: Readonly<Record<string, Command>>, dt: number): void {
      if (!setup.moves) return;
      if (isPlaying()) for (const hype of Object.values(state.hype)) forgetCombo(hype, dt);
      for (const runner of runners) runner.state.can = offers(runner, commands[runner.state.id] ?? STILL);
    },
  };
}
export type Moves = ReturnType<typeof createMoves>;
