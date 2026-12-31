import { cfg } from '../content/config.ts';
import { headingTo, turnBetween } from './aim.ts';
import type { Point } from './arena_shape.ts';
import { type Ball, isCaughtBy } from './ball.ts';
import { foresee, meet } from './foresee.ts';
import { heading, type Runner } from './player.ts';
import type { Command, MatchState, Meeting } from './types.ts';
import type { World } from './world.ts';

/** Steps. Looking ahead takes time, and nothing much changes in between. */
const LOOKS_EVERY = 6;
/** Stick pushed less than this is let go. */
const PUSHED = 0.3;
/** Radians. Turned less than this from how the stick was, it is still how it was. */
const SAME = 0.35;
/** Metres. Slower from here on, or they would run to and fro over the place. */
const ARRIVES = 0.4;

/** What one person is being helped to. */
interface Lock {
  ball: number;
  meeting: Meeting | null;
  /** How the stick was as the ball was sent. Somebody who runs on has not said that they do not want it. */
  stick: Command['move'];
  seconds: number;
  /** The nearest the ball has been to them, and for how long it has been going away since. */
  nearest: number;
  pastFor: number;
  /** They steered away, or the ball has gone past them. They get no more help with this ball until they steer towards it again. */
  letGo: boolean;
}

const pushed = ({ x, z }: Command['move']) => Math.hypot(x, z) > PUSHED;
const degrees = (radians: number) => (Math.abs(radians) * 180) / Math.PI;

/**
 * Helps people, and never the computer, to get to the ball: right to where they will meet a pass that is meant for them, and a
 * little towards any other loose ball close by. It only steers. Nobody runs faster because of it, and anybody may get there first.
 */
export function createReceive({ helped, runners, balls, world, state }: {
  /** Asked at every step: a person may be playing somebody else by now. */
  helped(): readonly string[];
  runners: readonly Runner[];
  balls: readonly Ball[];
  world: World;
  state: MatchState;
}) {
  const locks = new Map<string, Lock>();
  let paths = new Map<number, ReturnType<typeof foresee>>();

  const isLoose = ({ state: { held, live } }: Ball) => held === 'free' && live;
  /** Sent to them, and nobody has touched it since. */
  const isFor = (ball: Ball, { state: { id } }: Runner) => isLoose(ball) && ball.meantFor?.player === id && ball.meantFor.by === ball.state.lastTouch;

  function pathOf(ball: Ball) {
    const known = paths.get(ball.state.id);
    if (known) return known;
    const path = foresee(ball, world, cfg('game.receive.longestSeconds'));
    paths.set(ball.state.id, path);
    return path;
  }

  function meetingOf(runner: Runner, ball: Ball): Meeting | null {
    const { runSpeed, sprintSpeed } = cfg('game.player');
    const at = meet(pathOf(ball), runner.state.position, runner.state.sprinting ? sprintSpeed : runSpeed, 0,
      isCaughtBy(ball, runner.state.id) ? cfg('game.player.catchHeight') : undefined);
    return at ? { ball: ball.state.id, x: at.x, z: at.z, seconds: at.seconds } : null;
  }

  /** How far the stick is from the way there. The ball counts too, because that is what they look at. */
  function off(runner: Runner, command: Command, ball: Ball, to: Point): number {
    const way = heading(runner, command);
    return Math.min(...[to, ball.state.position].map((at) => degrees(turnBetween(way, headingTo(runner.state.position, at)))));
  }

  const steered = ({ state: { position } }: Runner, command: Command, to: Point): Command => {
    const [x, z] = [to.x - position.x, to.z - position.z];
    const away = Math.max(ARRIVES, Math.hypot(x, z));
    return { ...command, move: { x: x / away, z: z / away } };
  };

  /** Part of the way round to a ball that is for nobody. Only for somebody who is going there already. */
  function pulled(runner: Runner, command: Command): Command {
    const { within, degrees: cone, pull } = cfg('game.receive.loose');
    const { position, id } = runner.state;
    if (!pushed(command.move)) return command;
    const [near] = balls.filter((ball) => isLoose(ball) && ball.letGo?.player !== id)
      .map((ball) => ({ ball, away: Math.hypot(ball.state.position.x - position.x, ball.state.position.z - position.z) }))
      .filter(({ away }) => away < within).sort((one, two) => one.away - two.away);
    const to = near && meetingOf(runner, near.ball);
    if (!near || !to || Math.hypot(to.x - position.x, to.z - position.z) < ARRIVES || off(runner, command, near.ball, to) > cone) return command;
    const { move } = command;
    const straight = steered(runner, command, to).move;
    const mixed = { x: move.x + (straight.x - move.x) * pull, z: move.z + (straight.z - move.z) * pull };
    const [was, now] = [Math.hypot(move.x, move.z), Math.max(0.1, Math.hypot(mixed.x, mixed.z))];
    return { ...command, move: { x: (mixed.x / now) * was, z: (mixed.z / now) * was } };
  }

  return {
    isFor: (runner: Runner) => balls.some((ball) => isFor(ball, runner)),
    /** Whether a pass to somebody has to go where they are running to. */
    isHelped: (id: string) => helped().includes(id),
    /** Once for each step, before anybody moves. */
    look(): void {
      if (state.tick % LOOKS_EVERY === 0) paths = new Map();
    },
    /** What somebody asks for, with the help in it. */
    help(runner: Runner, command: Command, dt: number): Command {
      const { id, action, ball: has } = runner.state;
      if (!helped().includes(id)) return command;
      const ball = balls.find((each) => isFor(each, runner));
      if (!ball) locks.delete(id);
      delete state.meeting[id];
      if (has !== null || runner.doing || runner.lunge || (action !== 'run' && action !== 'jump' && action !== 'kick' && action !== 'pass' && action !== 'throw')) return command;
      if (!ball) return pulled(runner, command);

      const lock = locks.get(id)?.ball === ball.state.id ? locks.get(id) : undefined;
      const now: Lock = lock ?? { ball: ball.state.id, meeting: null, stick: command.move, seconds: 0, nearest: Infinity, pastFor: 0, letGo: false };
      if (!lock) locks.set(id, now);
      now.seconds += dt;
      const { past } = cfg('game.receive');
      const away = Math.hypot(ball.state.position.x - runner.state.position.x, ball.state.position.z - runner.state.position.z);
      now.nearest = Math.min(now.nearest, away);
      now.pastFor = away > now.nearest + past.metres ? now.pastFor + dt : 0;
      // It was close and is gone. Running after it to the other end is up to them.
      if (now.pastFor > past.seconds) return command;
      now.meeting = meetingOf(runner, ball);
      if (!now.meeting) return command;
      const { letGoDegrees, sameSeconds } = cfg('game.receive');
      if (pushed(command.move)) {
        const isSame = pushed(now.stick) && now.seconds < sameSeconds
          && Math.abs(turnBetween(headingTo({ x: 0, z: 0 }, now.stick), headingTo({ x: 0, z: 0 }, command.move))) < SAME;
        now.letGo = !isSame && off(runner, command, ball, now.meeting) > letGoDegrees;
      }
      if (now.letGo) return command;
      state.meeting[id] = now.meeting;
      return steered(runner, command, now.meeting);
    },
  };
}
