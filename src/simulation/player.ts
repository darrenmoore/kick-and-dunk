import { cfg } from '../content/config.ts';
import { atan2 } from '../core/trig.ts';
import { headed, turnBetween } from './aim.ts';
import type { Point } from './arena_shape.ts';
import type { Doing } from './moves/rule.ts';
import type { Action, Command, Mistake, PlayerState } from './types.ts';
import { groundAt, STEP, touching, type World } from './world.ts';

export type Button = 'pass' | 'shoot' | 'special';
export const BUTTONS: readonly Button[] = ['special', 'pass', 'shoot'];

/** Steering less than this is standing still. */
const MOVING = 0.1;
/** And slower than this share of running is being held up by something. */
const GOING = 0.25;

/** A player, with what the match has to remember about them that nobody outside needs. */
export interface Runner {
  state: PlayerState;
  /** Which buttons were down on the last step, to tell a press from holding one. */
  down: Record<Button, boolean>;
  /** A press that could not be used yet, and the seconds it is remembered for. */
  early: { button: Button; left: number } | null;
  charging: boolean;
  /** How far the bar was when she let go of a throw. The ball may leave a little later, from up in the air. */
  throwCharge: number;
  /** Which way they aimed on the last step of winding up a shot, and how much of a swing that was lately, from 0 to 1. */
  aimed: number | null;
  swung: number;
  /** How much of the way from running to running faster, from 0 to 1. */
  haste: number;
  /** Used up all their energy, and still holding the button. */
  spent: boolean;
  /** Extra speed from a boost, on top of running. It wears off. */
  push: Point;
  /** Which way the body turns during a kick or throw, whichever way they run. */
  lookAt: number | null;
  grounded: boolean;
  /** Jumped to catch the ball. */
  catching: boolean;
  /** Which way a tackle or dive goes, whichever way they steer. */
  lunge: Point | null;
  /** How far across the goal a dive is meant to get. */
  diveTo: number;
  /** What this keeper has just done wrong, and the seconds in which a goal is because of it. */
  mistake: { how: Mistake; left: number } | null;
  /** A tackle that has not reached anybody yet. */
  tackling: boolean;
  /** Seconds until they can tackle again, and until they can be tackled. */
  tackleWait: number;
  safe: number;
  /** Metres run with the ball at their feet, for the small touches. */
  dribbled: number;
  /** Seconds the ball has been in their hands. */
  carried: number;
  /** The move going on. `begin()` ends it. */
  doing: Doing | null;
  /** The ball they passed themselves, and the seconds in which they can still run onto it. */
  passed: { ball: number; left: number } | null;
  /** The friend they passed to, and the seconds in which they can still ask for it back. */
  gave: { mate: Runner; ball: number; left: number } | null;
  /** They have asked for it back. `came` is for when it does. */
  wants: { from: string; ball: number; left: number; came(): void } | null;
  /** Shoot is still down from a shot that was only a fake, and starts no other. */
  ignoresShoot: boolean;
  /** Whether run was down on the last step. */
  ran: boolean;
}

export const newRunner = (state: PlayerState): Runner => ({
  state,
  down: { pass: false, shoot: false, special: false },
  early: null,
  charging: false,
  throwCharge: 0,
  aimed: null,
  swung: 0,
  haste: 0,
  spent: false,
  push: { x: 0, z: 0 },
  lookAt: null,
  grounded: true,
  catching: false,
  lunge: null,
  diveTo: 0,
  mistake: null,
  tackling: false,
  tackleWait: 0,
  safe: 0,
  dribbled: 0,
  carried: 0,
  doing: null,
  passed: null,
  gave: null,
  wants: null,
  ignoresShoot: false,
  ran: false,
});

export function begin(runner: Runner, action: Action): void {
  runner.state.action = action;
  runner.state.actionTime = 0;
  runner.lookAt = null;
  runner.lunge = null;
  runner.doing = null;
  runner.state.move = null;
}

/** Which way they mean to go: where they are being steered, or else where they face. */
export const heading = ({ state }: Runner, { move }: Command) => (move.x || move.z ? atan2(move.x, move.z) : state.facing);

/** Remembers for a moment that the stick has moved while they wind up a shot: aiming takes a little time. */
export function watchStick(runner: Runner, command: Command, dt: number): void {
  const { degrees, seconds } = cfg('game.shot.swing');
  const way = runner.charging ? heading(runner, command) : null;
  const turned = way === null || runner.aimed === null ? 0 : Math.abs(turnBetween(runner.aimed, way));
  runner.swung = Math.min(1, Math.max(0, runner.swung - dt / seconds) + turned / ((degrees * Math.PI) / 180));
  runner.aimed = way;
}

/** Off the ground, so many metres up. */
export function lift(runner: Runner, height: number): void {
  runner.state.velocity.y = Math.sqrt(2 * cfg('game.player.gravity') * height);
  runner.grounded = false;
}

export function jump(runner: Runner): void {
  lift(runner, cfg('game.player.jumpHeight'));
  begin(runner, 'jump');
}

/**
 * Faster while the button is held, for as long as there is energy. True when it has just begun. With nothing left she runs as
 * usual until it is full again or the button is pressed again: starting on every drop of it would only be a stutter.
 */
export function sprint(runner: Runner, command: Command, dt: number, allowed: boolean, refill = 1): boolean {
  const { state } = runner;
  const { seconds, refillSeconds, withBall, easeSeconds } = cfg('game.sprint');
  if (!command.run || state.energy >= 1) runner.spent = false;
  const moving = Math.hypot(command.move.x, command.move.z) > MOVING
    && Math.hypot(state.velocity.x, state.velocity.z) > cfg('game.player.runSpeed') * GOING;
  const was = state.sprinting;
  state.sprinting = command.run && allowed && moving && !runner.spent && !runner.lunge && state.energy > 0 && state.action !== 'stumble';
  if (state.quick > 0) state.energy = 1;
  else state.energy = Math.max(0, Math.min(1, state.energy + (state.sprinting ? -dt / seconds : (dt * refill) / refillSeconds)));
  if (state.energy === 0) runner.spent = true;
  const wanted = state.sprinting ? (state.ball === null ? 1 : withBall) : 0;
  const most = dt / easeSeconds;
  runner.haste += Math.max(-most, Math.min(most, wanted - runner.haste));
  return state.sprinting && !was;
}

/** `boost` is how many times as fast as usual, and `quick` how many times as fast as the fastest there is without a present. */
export function run(runner: Runner, command: Command, { arena }: World, dt: number, boost = 1, quick = 1): void {
  const { state, push, lunge } = runner;
  const { velocity } = state;
  const move = lunge ?? command.move;
  const able = state.action === 'fooled' ? 0 : state.action === 'stumble' || state.action === 'spread' ? cfg('game.tackle.stumbleSpeed') : 1;
  const { runSpeed, sprintSpeed, acceleration, stopping, pushSlowdown } = cfg('game.player');
  const { grip } = arena.floor;

  // A boost makes the usual speed higher, and never the fastest one.
  const usual = runSpeed * boost;
  const fastest = (usual + Math.max(0, sprintSpeed - usual) * runner.haste) * quick;
  const top = (fastest * able) / Math.max(1, Math.hypot(move.x, move.z));
  const wanted = { x: move.x * top, z: move.z * top };
  const running = { x: velocity.x - push.x, z: velocity.z - push.z };
  const change = { x: wanted.x - running.x, z: wanted.z - running.z };
  // Turning back is stopping and starting at once.
  const turning = wanted.x * running.x + wanted.z * running.z < 0;
  const starting = Math.hypot(wanted.x, wanted.z) >= Math.hypot(running.x, running.z);
  const rate = (turning ? acceleration + stopping : starting ? acceleration : stopping) * grip * dt;
  const share = Math.min(1, rate / Math.max(rate, Math.hypot(change.x, change.z)));
  const pushed = Math.hypot(push.x, push.z);
  const left = pushed > 0 ? Math.max(0, pushed - pushSlowdown * dt) / pushed : 0;
  runner.push = { x: push.x * left, z: push.z * left };
  velocity.x = running.x + change.x * share + runner.push.x;
  velocity.z = running.z + change.z * share + runner.push.z;

  turn(runner, command, dt);
}

/** Turns the body towards where they go or look. */
export function turn(runner: Runner, command: Command, dt: number): void {
  const { state } = runner;
  const wanted = turnBetween(state.facing, runner.lookAt ?? heading(runner, command));
  const most = cfg('game.player.turnDegreesPerSecond') * (Math.PI / 180) * dt;
  state.facing = turnBetween(0, state.facing + Math.max(-most, Math.min(most, wanted)));
}

/** Moves a player by one step, sliding along whatever is in the way. */
export function movePlayer(runner: Runner, world: World, dt: number): void {
  const { state: { position, velocity } } = runner;
  const { radius, gravity } = cfg('game.player');
  const parts = Math.max(1, Math.ceil((Math.hypot(velocity.x, velocity.z) * dt) / (radius / 2)));
  const time = dt / parts;
  for (let part = 0; part < parts; part++) {
    position.x += velocity.x * time;
    position.z += velocity.z * time;
    position.y += velocity.y * time - (runner.grounded ? 0 : (gravity * time * time) / 2);
    if (!runner.grounded) velocity.y -= gravity * time;
    // From where the feet were, or falling onto an element would look like walking into its side.
    const ground = groundAt(world, { ...position, y: position.y - velocity.y * time }, radius);
    runner.grounded = position.y <= ground && velocity.y <= 0;
    if (runner.grounded) {
      position.y = ground;
      velocity.y = 0;
    }
    keepOut(runner, world);
  }
}

function keepOut({ state: { position, velocity }, push, doing }: Runner, world: World): void {
  const isFlying = doing?.flying?.() ?? false;
  const { radius, height } = cfg('game.player');
  // Twice, because being pushed out of one wall in a corner can push into the next.
  let pushed = true;
  for (let pass = 0; pass < 2 && pushed; pass++) {
    pushed = false;
    for (const solid of world.forPlayers) {
      if (isFlying && solid.part !== 'wall' && solid.part !== 'above') continue;
      const { x, y, z } = position;
      const at = touching(solid, { x, y: y + STEP, z }, radius) ?? touching(solid, { x, y: y + height, z }, radius);
      if (!at) continue;
      pushed = true;
      position.x += at.out.x * at.deep;
      position.z += at.out.z * at.deep;
      for (const speed of [velocity, push]) {
        const into = Math.min(0, speed.x * at.out.x + speed.z * at.out.z);
        speed.x -= at.out.x * into;
        speed.z -= at.out.z * into;
      }
    }
  }
  // Under the bar and the net there is no room to jump.
  const room = world.shape.ends.find(({ goal, direction }) => position.x * direction > goal.x * direction - radius + STEP
    && Math.abs(position.z) < goal.halfWidth);
  if (!room) return;
  const highest = Math.max(0, room.goal.height - height);
  if (position.y > highest) {
    position.y = highest;
    velocity.y = Math.min(0, velocity.y);
  }
}

/** Players push each other aside rather than run through. */
export function pushApart(runners: readonly Runner[], world: World): void {
  const { radius, height } = cfg('game.player');
  const goesThrough = ({ doing }: Runner) => doing?.through || doing?.flying?.();
  runners.forEach((one, i) => {
    for (const two of runners.slice(i + 1)) {
      const [a, b] = [one.state.position, two.state.position];
      if (Math.abs(a.y - b.y) >= height || goesThrough(one) || goesThrough(two)) continue;
      const distance = Math.hypot(b.x - a.x, b.z - a.z);
      if (distance >= radius * 2) continue;
      const way = distance > 0 ? { x: (b.x - a.x) / distance, z: (b.z - a.z) / distance } : headed(one.state.facing);
      // No more than this at once, because a big push could put one through a wall.
      const push = Math.min(radius / 2, radius - distance / 2);
      const closing = Math.max(0, (one.state.velocity.x - two.state.velocity.x) * way.x + (one.state.velocity.z - two.state.velocity.z) * way.z);
      for (const [{ position, velocity }, side] of [[one.state, -1], [two.state, 1]] as const) {
        position.x += side * way.x * push;
        position.z += side * way.z * push;
        velocity.x += (side * way.x * closing) / 2;
        velocity.z += (side * way.z * closing) / 2;
      }
      keepOut(one, world);
      keepOut(two, world);
    }
  });
}
