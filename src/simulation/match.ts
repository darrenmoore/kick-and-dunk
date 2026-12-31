import { cfg } from '../content/config.ts';
import { createRandom } from '../core/random.ts';
import { atan2, sin } from '../core/trig.ts';
import { headed, headingTo, hoopVelocity, isSafeBack, passTo, rollVelocity, shotVelocity, throwVelocity } from './aim.ts';
import { isWayClear } from './ai/team.ts';
import { type End, insideWalls } from './arena_shape.ts';
import { changeHelp, gives, helpOf } from './assist.ts';
import { type Ball, follow, type Hit, isCaughtBy, knockApart, moveBall, newBall } from './ball.ts';
import { createBoosts } from './boost.ts';
import { createDragging } from './dragging.ts';
import { startingPlayers } from './formation.ts';
import { dive, goingIn, inArea, keeperReaches, offTheBar, parry, spread, stopDive, throughLegs } from './keeper.ts';
import { begin, type Button, BUTTONS, heading, jump, movePlayer, newRunner, pushApart, run, type Runner, sprint, turn, watchStick } from './player.ts';
import { knockOn } from './moves/knock.ts';
import { createMoves } from './moves/play.ts';
import { createSurprises } from './surprises/play.ts';
import { bringBack, wallPass } from './pass.ts';
import { createReceive } from './receive.ts';
import { createReferee } from './referee.ts';
import { score, watchForNearMiss } from './scoring.ts';
import { type Timing, timingOf } from './shot.ts';
import { lunge, reaches, trip } from './tackle.ts';
import { bowlOver, isTooHard } from './too_hard.ts';
import { personOf, steeredBy } from './steering.ts';
import { createSwitching } from './switching.ts';
import type { Command, Match, MatchEvent, MatchSetup, MatchState, PassKind, Vec3 } from './types.ts';
import { canBeReached, createWorld } from './world.ts';

const STILL: Command = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };
/** Metres. A ball that stays within this of one place has stopped, even if it is rocking on a rim. */
const STAYED = 0.3;

export function createMatch(setup: MatchSetup): Match {
  const world = createWorld(setup.arena);
  const random = createRandom(setup.seed);
  /** Luck of its own for how a keeper gives the ball out, so that nothing else changes with it. */
  const mixes = createRandom(setup.seed + 501);
  const runners = startingPlayers(setup).map(newRunner);
  const count = setup.balls ?? 1;
  const balls = Array.from({ length: count }, (_, i) => newBall(i, { x: i - (count - 1) / 2, y: cfg('game.ball.radius'), z: 0 }));
  const state: MatchState = {
    tick: 0,
    players: runners.map((runner) => runner.state),
    balls: balls.map((ball) => ball.state),
    score: Object.fromEntries(Object.keys(setup.attacks).map((team) => [team, 0])),
    clock: null,
    help: { ...setup.assist?.help },
    sharper: setup.assist?.sharper ?? 0,
    hype: {},
    meeting: {},
    asks: {},
    surprise: null,
    dragging: 0,
    plays: {},
    next: {},
  };
  let helpedNow: readonly string[] = setup.helped ?? [];
  const receiving = createReceive({ helped: () => helpedNow, runners, balls, world, state });
  const boost = createBoosts(world);
  const drags = createDragging(setup);
  let events: MatchEvent[] = [];
  const switching = createSwitching({ setup, runners, balls, state, emit: (event) => void events.push(event) });
  const referee = setup.rules && createReferee(setup, setup.rules, state, kickOff);
  state.clock = referee?.clock ?? null;
  /** Seconds that time has been up, waiting for a shot to land. */
  let extra = 0;

  const extraFor = ({ state: { id } }: Runner) => gives(helpOf(state, personOf(state, id)));
  const ballOf = ({ state: { ball } }: Runner) => balls.find(({ state: { id } }) => id === ball);
  const endsFor = ({ state: { team } }: Runner) => world.shape.ends.filter(({ side }) => setup.attacks[team]?.includes(side));
  const ready = (ball: Ball, runner: Runner) => {
    const { state: { held, live }, letGo, outOfReach, onlyFor } = ball;
    const { id } = runner.state;
    return held === 'free' && live && outOfReach <= 0 && letGo?.player !== id && (onlyFor === null || onlyFor.player === id) && !isPast(ball, runner);
  };
  /** A pass to somebody that an opponent is behind already. It starts within reach of whoever presses the passer, who would only have to stand there. */
  const isPast = ({ meantFor, state: { position, velocity, lastTouch } }: Ball, runner: Runner) =>
    meantFor !== null && meantFor.by === lastTouch && Math.hypot(velocity.x, velocity.z) > cfg('game.player.runSpeed')
    && (runner.state.position.x - position.x) * velocity.x + (runner.state.position.z - position.z) * velocity.z < 0
    && others(runner).some(({ state: { id } }) => id === meantFor.by);
  const others = ({ state: { team } }: Runner) => runners.filter((other) => other.state.team !== team);
  const mates = (runner: Runner) => runners.filter((other) => other !== runner && other.state.team === runner.state.team).map((mate) => mate.state);
  /** At their feet or in their hands. Not somebody who is winding up a move or going round people: a keeper would pick it off their foot. */
  const carriedBy = (players: readonly Runner[], { state: { held, holder } }: Ball) => held !== 'free'
    && players.some(({ state: { id }, doing }) => id === holder && !(doing && (!doing.hasActed || doing.through)));
  /** The goal a keeper is standing at, if it is theirs to guard. */
  function guarding({ state: { role, team, position } }: Runner): End | undefined {
    if (role !== 'keeper') return undefined;
    return world.shape.ends.find((end) => !setup.attacks[team]?.includes(end.side) && inArea(position, end));
  }

  const moves = createMoves({
    setup, state, world, runners, balls, random, endsFor, others, ask, ballOf, guarding, ready, throwIt, miss,
    take: (runner, ball, held) => take(runner, ball, held, held === 'hands' ? 'flick' : 'control'),
    send: (runner, ball, velocity, type) => send(runner, ball, velocity, type),
    knockOut(keeper, ball, end) {
      const { blockedOut, blockedUp } = cfg('tricks.dunk');
      drop(ball);
      ball.state.velocity = { x: -end.direction * blockedOut, y: blockedUp, z: (random() * 2 - 1) * blockedOut };
      ball.shot = false;
      ball.state.lastTouch = keeper.state.id;
      ball.letGo = { player: keeper.state.id, left: cfg('game.player.kickAgainSeconds') };
      events.push({ type: 'save', player: keeper.state.id, ball: ball.state.id, at: { ...ball.state.position } });
    },
    emit: (event) => void events.push(event),
  });
  const surprises = createSurprises({ setup, state, world, canFill: moves.canFill, fill: moves.fill, hurry, isSuperOn: moves.isSuperOn, emit: (event) => void events.push(event) });

  /** What is in a present. */
  function hurry(id: string): void {
    const player = state.players.find((each) => each.id === id);
    if (player) Object.assign(player, { quick: cfg('surprises.present.quickSeconds'), energy: 1 });
  }

  /** They want back what they have just passed. A computer player sends it at once, and a person sees that they ask. */
  function ask(runner: Runner, came: () => void): void {
    if (!runner.gave) return;
    const { mate, ball } = runner.gave;
    runner.wants = { from: mate.state.id, ball, left: cfg('tricks.giveAndGo.asksSeconds'), came };
    runner.gave = null;
    state.asks[mate.state.id] = runner.state.id;
  }
  function stopAsking(runner: Runner): void {
    if (runner.wants && state.asks[runner.wants.from] === runner.state.id) delete state.asks[runner.wants.from];
    runner.wants = null;
  }
  /** Somebody has got this ball: whoever asked for it has it back, or else it is over. */
  function answerAsks(taker: Runner, { state: { id, lastTouch } }: Ball): void {
    for (const runner of runners) {
      if (runner.gave?.ball === id && runner.gave.mate !== taker) runner.gave = null;
      const { wants } = runner;
      if (wants?.ball !== id || taker.state.id === wants.from) continue;
      stopAsking(runner);
      if (taker === runner && lastTouch === wants.from) wants.came();
    }
  }

  /** Nobody can run onto this ball any more as if they had just passed it. */
  const forgetPass = ({ state: { id } }: Ball) => { for (const runner of runners) if (runner.passed?.ball === id) runner.passed = null; };

  /** Somebody near this goal is winding up a shot at it, or comes running at it with the ball. */
  const aboutToShoot = (keeper: Runner, { goal, direction }: End) => others(keeper).some((runner) => {
    const { position, velocity, ball } = runner.state;
    const { diveBefore, comesFast, comesWithin } = cfg('game.keeper');
    const away = Math.hypot(goal.x - position.x, position.z);
    // With the ball in the hands it is for the hoop.
    return runner.charging && ballOf(runner)?.state.held === 'feet' ? away < diveBefore : ball !== null && away < comesWithin && velocity.x * direction > comesFast;
  });

  /** Everybody in place, and the ball in the middle with somebody from this team. */
  function kickOff(team: string, held: 'feet' | 'hands'): void {
    events.push(...changeHelp(setup, state));
    switching.reset();
    state.meeting = {};
    state.asks = {};
    startingPlayers(setup).forEach((fresh, i) => {
      const runner = runners[i];
      if (runner) Object.assign(runner, newRunner(Object.assign(runner.state, fresh)));
    });
    balls.forEach((ball, i) => reset(ball, { x: i - (count - 1) / 2, y: cfg('game.ball.radius'), z: 0 }));
    const [ball] = balls;
    const taker = runners.find(({ state: one }) => one.team === team && one.role === 'player') ?? runners.find(({ state: one }) => one.team === team);
    if (!ball || !taker) return;
    const { position, facing, id } = taker.state;
    const { x, z } = headed(facing);
    const { handsAhead, handHeight } = cfg('game.player');
    const ahead = held === 'hands' ? handsAhead : cfg('game.ball.dribble.ahead');
    Object.assign(position, { x: ball.state.position.x - x * ahead, y: 0, z: -z * ahead });
    if (held === 'hands') ball.state.position.y = handHeight;
    Object.assign(ball.state, { held, holder: id, lastTouch: id });
    taker.state.ball = ball.state.id;
    taker.safe = cfg('game.tackle.kickOffSafe');
  }

  function take(runner: Runner, ball: Ball, held: 'feet' | 'hands', type: 'control' | 'catch' | 'flick'): void {
    const { id } = runner.state;
    answerAsks(runner, ball);
    ball.state.held = held;
    ball.state.holder = id;
    ball.state.lastTouch = id;
    ball.rising = false;
    ball.shot = false;
    ball.timing = null;
    ball.wallPass = null;
    ball.outOfReach = 0;
    ball.onlyFor = null;
    ball.meantFor = null;
    ball.toHands = false;
    ball.move = null;
    ball.heldBack = 0;
    forgetPass(ball);
    runner.charging = false;
    runner.catching = false;
    runner.tackling = false;
    runner.lunge = null;
    runner.carried = 0;
    runner.state.ball = ball.state.id;
    events.push({ type, player: id, ball: ball.state.id, at: { ...ball.state.position } });
  }

  function drop(ball: Ball): void {
    const runner = runners.find(({ state: { ball: id } }) => id === ball.state.id);
    if (runner) {
      runner.state.ball = null;
      runner.charging = false;
    }
    ball.state.held = 'free';
    ball.state.holder = null;
  }

  function send(runner: Runner, ball: Ball, velocity: Vec3, type: 'kick' | 'pass' | 'throw', timing?: Timing): void {
    const { state: { id }, doing } = runner;
    drop(ball);
    // A header has never been held.
    ball.state.lastTouch = id;
    runner.carried = 0;
    ball.state.velocity = velocity;
    ball.letGo = { player: id, left: cfg('game.player.kickAgainSeconds') };
    ball.from = { ...ball.state.position };
    ball.shot = true;
    // Only a kick is too hard to stop. A throw is only surer.
    ball.timing = type === 'kick' ? timing ?? null : null;
    ball.luck = random();
    ball.wallPass = null;
    ball.offWall = false;
    ball.onlyFor = null;
    ball.meantFor = null;
    ball.toHands = false;
    ball.move = doing?.id ?? null;
    forgetPass(ball);
    // A move goes on by itself.
    if (!doing) {
      begin(runner, type);
      runner.lookAt = atan2(velocity.x, velocity.z);
    }
    const strength = Math.min(1, Math.hypot(velocity.x, velocity.y, velocity.z) / cfg('game.ball.shotSpeedMax'));
    events.push({ type, player: id, ball: ball.state.id, strength, at: { ...ball.state.position }, ...(timing ? { timing } : {}), ...(doing ? { move: doing.id } : {}) });
  }

  function shoot(runner: Runner, ball: Ball, command: Command): void {
    const { charge } = runner.state;
    const { upTo, within } = cfg('game.shot.tap');
    const ends = endsFor(runner);
    // From further than that a tap never goes in and only gives the ball away. So whoever mashes the button runs on with it.
    if (charge < upTo && !guarding(runner) && ends.every(({ goal }) => Math.hypot(goal.x - ball.state.position.x, ball.state.position.z) > within)) {
      runner.charging = false;
      return touch(runner, ball);
    }
    const extra = extraFor(runner);
    send(runner, ball, shotVelocity(ball.state.position, heading(runner, command), endsFor(runner), charge, random, extra, runner.swung), 'kick', timingOf(charge, extra.stripe));
    moves.shot(runner);
  }

  /** At the hoop, or a short way if that is behind her. */
  function throwIt(runner: Runner, ball: Ball, command: Command): void {
    const way = heading(runner, command);
    const extra = extraFor(runner);
    const { within } = cfg('game.aim.crowded');
    const nearest = Math.min(within, ...others(runner).filter((other) => !guarding(other)).map(({ state: { position: { x, z } } }) => Math.hypot(x - runner.state.position.x, z - runner.state.position.z)));
    const arc = hoopVelocity(ball.state.position, way, endsFor(runner), random, extra, 1 - nearest / within, runner.throwCharge);
    const { tossSpeed, tossUp } = cfg('game.ball');
    const { x, z } = headed(way);
    ball.rising = arc !== undefined;
    // Only one at the hoop. A little throw to herself is no shot.
    if (arc) moves.shot(runner);
    send(runner, ball, arc ?? { x: x * tossSpeed, y: tossUp, z: z * tossSpeed }, 'throw', arc && timingOf(runner.throwCharge, extra.stripe));
    runner.throwCharge = 0;
  }

  /** Shoot let go with the ball in the hands: the move that fits, or a plain throw. */
  function letGo(runner: Runner, ball: Ball, command: Command): void {
    runner.charging = false;
    runner.throwCharge = runner.state.charge;
    if (!moves.letGo(runner, command)) throwIt(runner, ball, command);
  }

  /** What a pass that way would do, and how the ball would leave. The button and its hint both ask here, so they always agree. */
  function planPass(runner: Runner, ball: Ball, way: number): { kind: 'mate' | 'wall'; velocity: Vec3; to?: string } | { kind: 'long' | 'keep' } {
    const { position, held } = ball.state;
    const goal = guarding(runner);
    const foes = others(runner).map((other) => other.state.position);
    // To somebody behind a keeper it would go towards their own goal.
    const able = mates(runner).filter((mate) => (goal
      ? (mate.position.x - runner.state.position.x) * goal.direction < cfg('game.keeper.throwBack')
      : mate.role !== 'keeper' || isSafeBack(position, mate.position, foes, held === 'hands')));
    // Whoever asks for it back gets it, whichever way they face.
    const asker = mates(runner).find(({ id }) => id === state.asks[runner.state.id]);
    const to = asker ? { mate: asker } : passTo(position, way, able);
    if (to) {
      const { passSpeed } = cfg('game.ball');
      const { mate } = to;
      const isHelped = mate === asker || receiving.isHelped(mate.id) || (switching.goesAlong(runner.state.id) && receiving.isHelped(runner.state.id));
      const lead = isHelped ? cfg('game.receive.lead') : undefined;
      if (held === 'hands') return { kind: 'mate', to: mate.id, velocity: throwVelocity(position, mate, setup.arena.pitch, goal, lead, mate === asker ? cfg('tricks.giveAndGo.ahead') : undefined) };
      const seconds = (Math.hypot(mate.position.x - position.x, mate.position.z - position.z) / passSpeed) * (lead ?? 0);
      const at = { x: mate.position.x + mate.velocity.x * seconds, z: mate.position.z + mate.velocity.z * seconds };
      const { x, z } = headed(headingTo(position, at));
      return { kind: 'mate', to: mate.id, velocity: { x: x * passSpeed, y: 0, z: z * passSpeed } };
    }
    if (goal) return { kind: 'long' };
    const velocity = wallPass(world, ball, way, runner.state);
    return velocity ? { kind: 'wall', velocity } : { kind: 'keep' };
  }

  /**
   * About half of what a keeper gives a teammate goes along the ground, for a goal, and the others to their hands, for a hoop. Decided here and
   * not in `planPass()`, which the hints ask for every picture. Not with somebody in the way, who would have it at once.
   */
  function roll(runner: Runner, ball: Ball, goal: End, to: string | undefined): Vec3 | undefined {
    const wants = mixes() < cfg('game.keeper.rolls');
    const mate = runners.find(({ state: { id } }) => id === to)?.state;
    const from = { ...ball.state.position, y: cfg('game.ball.radius') };
    if (!wants || !mate || !isWayClear(from, mate.position, others(runner).map(({ state: { position } }) => position))) return undefined;
    ball.state.position = from;
    return rollVelocity(from, mate, goal, receiving.isHelped(mate.id) ? cfg('game.receive.lead') : cfg('game.keeper.throwLead'));
  }

  function pass(runner: Runner, ball: Ball, command: Command): void {
    const plan = planPass(runner, ball, heading(runner, command));
    if (!('velocity' in plan)) return plan.kind === 'long' ? kickLong(runner, ball, command) : touch(runner, ball);
    const goal = guarding(runner);
    const isFromHands = ball.state.held === 'hands';
    if (goal && isFromHands) ball.outOfReach = cfg('game.keeper.clearSeconds');
    const isAnswer = state.asks[runner.state.id] !== undefined;
    const rolled = goal && isFromHands && plan.kind === 'mate' && !isAnswer ? roll(runner, ball, goal, plan.to) : undefined;
    send(runner, ball, rolled ?? plan.velocity, isFromHands && !rolled ? 'throw' : 'pass');
    ball.toHands = isFromHands && !rolled && plan.kind === 'mate';
    ball.wallPass = plan.kind === 'wall' ? 'there' : null;
    ball.meantFor = plan.to === undefined ? null : { player: plan.to, by: runner.state.id };
    delete state.asks[runner.state.id];
    const mate = runners.find(({ state: { id } }) => id === plan.to);
    runner.gave = mate && !isAnswer ? { mate, ball: ball.state.id, left: cfg('tricks.giveAndGo.seconds') } : null;
    runner.passed = { ball: ball.state.id, left: cfg('tricks.passed.seconds') };
    // Run held since before the pass counts as pressed after it.
    if (plan.kind === 'wall') runner.ran = false;
  }

  /** The answer to a pass with nobody to pass to, or a tap at a goal far away. Pressing it very fast is still one touch at a time. */
  function touch(runner: Runner, ball: Ball): void {
    if (runner.state.action === 'touch') return;
    begin(runner, 'touch');
    events.push({ type: 'touch', player: runner.state.id, ball: ball.state.id, at: { ...ball.state.position } });
  }

  /** Where a keeper means to send it: never towards their own goal. */
  function upfield(runner: Runner, command: Command): number {
    const goal = guarding(runner);
    const way = headed(heading(runner, command));
    return goal && way.x * goal.direction > -0.3 ? atan2(-goal.direction, way.z) : atan2(way.x, way.z);
  }

  function kickLong(runner: Runner, ball: Ball, command: Command): void {
    const { longSpeed, longUp, clearSeconds } = cfg('game.keeper');
    ball.outOfReach = clearSeconds;
    const { x, z } = headed(upfield(runner, command));
    send(runner, ball, { x: x * longSpeed, y: longUp, z: z * longSpeed }, 'kick');
  }

  /** Out of somebody's hands it stays in hands, and a keeper by their own goal always has it there. Otherwise it is at their feet. */
  function steal(runner: Runner, ball: Ball, was: Ball['state']['held']): void {
    if (guarding(runner) || was === 'hands') take(runner, ball, 'hands', 'catch');
    else take(runner, ball, 'feet', 'control');
  }

  /** Does what a button is for just now. False if it is for nothing yet, such as a jump while still in the air. */
  function press(runner: Runner, button: Button, command: Command): boolean {
    const { gatherReach, earlyReach } = cfg('game.player');
    if (runner.state.action === 'stumble') return false;
    const used = moves.press(runner, button, command);
    if (used !== undefined) return used;
    let ball = ballOf(runner);
    const goal = guarding(runner);
    // A keeper gathers what is near without pressing, and a dive must not turn into a kick.
    if (!ball && runner.grounded && !goal) {
      // A moment too soon still counts, as the first touch.
      ball = balls.find((loose) => ready(loose, runner) && !isTooHard(loose, runner) && isLowNear(runner, loose, gatherReach * extraFor(runner).reach + earlyReach));
      if (ball && isCaughtBy(ball, runner.state.id)) {
        take(runner, ball, 'hands', 'catch');
        // Pressed for the catch. Or a Shoot a moment too soon would throw it, and Special put it straight down.
        if (button !== 'pass') return true;
      } else if (ball) take(runner, ball, 'feet', 'control');
    }
    if (!ball) {
      if (!runner.grounded) return false;
      if (button === 'pass' && others(runner).length > 0) {
        // Whoever cannot wait for it would throw themselves past it.
        if (receiving.isFor(runner)) return false;
        if (runner.tackleWait > 0) return false;
        lunge(runner, heading(runner, command), others(runner).filter(({ state: other }) => other.ball !== null));
        return true;
      }
      if (button === 'shoot' && goal && dive(runner, balls, goal, command.move.z, aboutToShoot(runner, goal))) {
        events.push({ type: 'dive', player: runner.state.id });
        return true;
      }
      if (button === 'special' && goal && spread(runner, balls, goal, aboutToShoot(runner, goal))) return true;
      jump(runner);
      runner.catching = button === 'shoot';
      events.push({ type: 'jump', player: runner.state.id });
    } else if (ball.state.held === 'hands') {
      if (button === 'special') take(runner, ball, 'feet', 'control');
      else if (button === 'pass') pass(runner, ball, command);
      else if (goal) kickLong(runner, ball, command);
      else runner.charging = true;
    } else if (button === 'pass') {
      pass(runner, ball, command);
    } else if (button === 'special') {
      take(runner, ball, 'hands', 'flick');
      begin(runner, 'flick');
    } else {
      runner.charging = true;
    }
    return true;
  }

  function useButtons(runner: Runner, command: Command, dt: number): void {
    if (runner.early) {
      runner.early.left -= dt;
      if (runner.early.left < 0) runner.early = null;
    }
    for (const button of BUTTONS) {
      if (command[button] && !runner.down[button]) runner.early = { button, left: cfg('game.player.earlyPressSeconds') };
      runner.down[button] = command[button];
    }
    if (runner.early && press(runner, runner.early.button, command)) runner.early = null;
    if (command.run && !runner.ran) moves.pressRun(runner, command);
    runner.ran = command.run;
    if (runner.doing) return;

    const ball = ballOf(runner);
    // First, or a swing of the stick in the very step of letting go would cost nothing.
    watchStick(runner, command, dt);
    // Holding the button since before the ball came counts too.
    if (!command.shoot) runner.ignoresShoot = false;
    if (ball?.state.held === 'feet' && command.shoot && !runner.ignoresShoot) runner.charging = true;
    else if (ball?.state.held === 'hands' && runner.charging) {
      if (!command.shoot) letGo(runner, ball, command);
    } else if (ball && runner.charging) shoot(runner, ball, command);
    runner.state.charge = runner.charging ? Math.min(1, runner.state.charge + dt / cfg('game.ball.shotChargeSeconds')) : 0;
  }

  function act(runner: Runner, command: Command, dt: number): void {
    const { state: player } = runner;
    player.actionTime += dt;
    runner.tackleWait -= dt;
    runner.safe -= dt;
    if (runner.passed && (runner.passed.left -= dt) <= 0) runner.passed = null;
    if (runner.gave && (runner.gave.left -= dt) <= 0) runner.gave = null;
    if (runner.wants && (runner.wants.left -= dt) <= 0) stopAsking(runner);
    if (runner.mistake && (runner.mistake.left -= dt) <= 0) runner.mistake = null;
    if (player.action !== 'run' && player.action !== 'jump' && player.action !== 'move' && player.actionTime > cfg('game.player.actionSeconds')[player.action]) {
      if (runner.tackling) miss(runner);
      begin(runner, runner.grounded ? 'run' : 'jump');
    }
    useButtons(runner, command, dt);
    if (player.action === 'dive') stopDive(runner);
    const steer = moves.goOn(runner, command, dt);
    // Winding up takes a moment of care, so that the stick aims and does not run her into the end wall. A quick tap costs nothing.
    const { after, speed } = cfg('game.shot.windUp');
    player.quick = Math.max(0, player.quick - dt);
    const isQuick = player.quick > 0;
    const helped = steer ? command : receiving.help(runner, command, dt);
    // Without a press, so that she notices it whatever she does.
    const wanted = isQuick ? { ...helped, run: true } : helped;
    const slowly = player.charge > after ? { ...command, move: { x: command.move.x * speed, z: command.move.z * speed }, run: false } : wanted;
    // By their own goal keepers go no faster, or nothing would get past them. They have their hands and the dive.
    if (sprint(runner, slowly, dt, guarding(runner) === undefined && !runner.doing, extraFor(runner).energy)) events.push({ type: 'sprint', player: player.id });
    // A little faster than whoever has the ball, or nobody could ever be caught.
    const chasing = others(runner).some(({ state: other }) => other.ball !== null);
    if (steer === 'fly') turn(runner, command, dt);
    else if (steer) run(runner, { ...command, move: towards(player.position, steer.to) }, world, dt, steer.speed / cfg('game.player.runSpeed'));
    else run(runner, slowly, world, dt, chasing ? cfg('game.player.chaseBoost') : 1, isQuick ? cfg('surprises.present.faster') : 1);
    const flying = !runner.grounded;
    movePlayer(runner, world, dt);
    if (flying && runner.grounded) {
      runner.catching = false;
      if (player.action === 'jump') begin(runner, 'run');
      events.push({ type: 'land', player: player.id });
    }
    const ball = ballOf(runner);
    if (ball?.state.held !== 'hands') return;
    runner.carried += dt;
    if (guarding(runner) && runner.carried > cfg('game.keeper.holdSeconds')) return pass(runner, ball, command);
    if (runner.carried <= cfg('game.player.carrySeconds') || runner.doing) return;
    // Held for as long as anybody may hold it, it goes.
    if (runner.charging) letGo(runner, ball, command);
    else take(runner, ball, 'feet', 'control');
  }

  /** Slower for the last bit, or they would run to and fro over it. */
  function towards(from: Vec3, to: { x: number; z: number }): Command['move'] {
    const away = Math.hypot(to.x - from.x, to.z - from.z);
    return { x: (to.x - from.x) / Math.max(away, 0.4), z: (to.z - from.z) / Math.max(away, 0.4) };
  }

  function miss(runner: Runner): void {
    runner.tackling = false;
    events.push({ type: 'tackle', player: runner.state.id, from: null, at: { ...runner.state.position } });
  }

  /** After everybody has moved and used their buttons, so that a shot in the same step gets away. */
  function tackle(): void {
    for (const runner of runners) {
      if (runner.tackling && runner.state.action !== 'tackle' && !runner.doing?.tackles) miss(runner);
      if (!runner.tackling) continue;
      for (const carrier of others(runner)) {
        const ball = ballOf(carrier);
        // The hands of a keeper by their own goal are safe.
        if (!ball || (ball.state.held === 'hands' && guarding(carrier)) || !reaches(runner, carrier, ball.state.position)) continue;
        runner.tackling = false;
        const { keepShare, looseSpeed, looseUp } = cfg('game.tackle');
        const way = headed(runner.state.facing);
        const was = ball.state.held;
        drop(ball);
        ball.shot = false;
        ball.move = null;
        ball.state.lastTouch = runner.state.id;
        ball.letGo = { player: carrier.state.id, left: cfg('game.tackle.safeSeconds') / 2 };
        events.push({ type: 'tackle', player: runner.state.id, from: carrier.state.id, at: { ...ball.state.position } });
        trip(runner, carrier);
        events.push({ type: 'stumble', player: carrier.state.id });
        if (runner.doing) moves.worked(runner, runner.doing.id);
        if (random() < keepShare) steal(runner, ball, was);
        else {
          const side = random() < 0.5 ? -1 : 1;
          ball.state.velocity = { x: (way.x + side * way.z) * looseSpeed, y: looseUp, z: (way.z - side * way.x) * looseSpeed };
        }
        break;
      }
    }
  }

  /** Where a player wants the ball they have. */
  function placeFor(runner: Runner, held: 'feet' | 'hands', dt: number): Vec3 {
    if (runner.doing?.place) return runner.doing.place();
    const { position, velocity, facing } = runner.state;
    const { handsAhead, handHeight } = cfg('game.player');
    const { dribble, radius } = cfg('game.ball');
    runner.dribbled = (runner.dribbled + Math.hypot(velocity.x, velocity.z) * dt) % dribble.touchEvery;
    const touch = dribble.touch * sin((runner.dribbled / dribble.touchEvery) * Math.PI);
    const { x, z } = headed(facing);
    let ahead = held === 'hands' ? handsAhead : dribble.ahead + touch;
    if (runner.state.action === 'touch') {
      const tapped = dribble.tap * sin(Math.min(1, runner.state.actionTime / cfg('game.player.actionSeconds.touch')) * Math.PI);
      // Never over a goal line, or a press by mistake could score.
      if (Math.abs(position.x + x * (ahead + tapped)) < world.shape.ends[1].goal.x - radius) ahead += tapped;
    }
    return { x: position.x + x * ahead, y: position.y + (held === 'hands' ? handHeight : radius), z: position.z + z * ahead };
  }

  function reset(ball: Ball, at: Vec3): void {
    drop(ball);
    const { state: fresh, ...memory } = newBall(ball.state.id, at);
    Object.assign(ball, memory);
    Object.assign(ball.state, fresh);
    events.push({ type: 'ball-in', ball: ball.state.id, at: { ...at } });
  }

  function putBack(ball: Ball): void {
    reset(ball, { x: 0, y: cfg('game.ball.backHeight'), z: 0 });
  }

  function hit(ball: Ball, found: Hit): void {
    const { solid: { part, end }, speed, at } = found;
    const type = part === 'floor' ? 'bounce' : part === 'above' ? 'wall' : part;
    if (part !== 'floor') ball.offWall = true;
    if (ball.wallPass && part !== 'floor') ball.wallPass = part === 'wall' ? 'back' : null;
    // Or a ball from a wall right in front of her would come back through her feet before she may take it again.
    if (ball.wallPass === 'back') ball.letGo = null;
    if (part === 'post' && end && ball.shot && speed > cfg('game.shot.offTheBar.from')) offTheBar(ball, end);
    if (part !== 'floor') ball.timing = null;
    events.push({ type, ball: ball.state.id, strength: Math.min(1, speed / cfg('game.ball.shotSpeedMax')), at: { ...at } });
    watchForNearMiss(ball, found);
  }

  function moveOn(ball: Ball, dt: number): void {
    ball.outOfReach -= dt;
    if (ball.letGo && (ball.letGo.left -= dt) <= 0) ball.letGo = null;
    if (ball.onlyFor && (ball.onlyFor.left -= dt) <= 0) ball.onlyFor = null;
    // After a score in a match, the kick-off brings it back.
    if (!ball.state.live && state.clock?.phase !== 'scored' && (ball.back -= dt) <= 0) putBack(ball);

    const holder = runners.find(({ state: { ball: id } }) => id === ball.state.id);
    const { held, position } = ball.state;
    // Worked out afresh every time, or a ball lost on the way would go through the ring for ever.
    ball.flown = holder?.doing?.flying?.() ?? false;
    if (holder && held !== 'free') {
      const place = placeFor(holder, held, dt);
      follow(ball, place, holder.state.velocity);
      const { lostDistance, lostSeconds } = cfg('game.ball.dribble');
      const away = Math.hypot(place.x - position.x, place.y - position.y, place.z - position.z);
      ball.heldBack = away > lostDistance ? ball.heldBack + dt : 0;
      if (ball.heldBack > lostSeconds) drop(ball);
    }

    if (ball.wallPass === 'back') {
      const passer = runners.find(({ state: { id } }) => id === ball.state.lastTouch);
      if (!passer || !bringBack(ball.state, passer.state)) ball.wallPass = null;
    }
    const scored = moveBall(ball, world, dt, (found) => hit(ball, found));
    if (scored) {
      drop(ball);
      const event = score(ball, scored.end, scored.into, setup);
      if (event && ball.move) event.move = ball.move;
      if (event && (!state.clock || state.clock.phase === 'play')) {
        state.score[event.team] = (state.score[event.team] ?? 0) + event.points;
        events.push(event);
        const scorer = runners.find(({ state: one }) => one.id === event.player && one.team === event.team);
        if (scorer && event.move) moves.scored(scorer, event.move);
        for (const runner of runners) {
          if (runner.state.team === event.team) begin(runner, 'celebrate');
          else if (event.type === 'goal' && runner.mistake && guarding(runner)?.side === event.side) {
            events.push({ type: 'fooled', player: runner.state.id, how: runner.mistake.how, at: { ...runner.state.position } });
            begin(runner, 'fooled');
            // Back to the pitch, where everybody can see that face.
            runner.lookAt = headingTo(runner.state.position, { x: 0, z: runner.state.position.z });
          }
        }
      }
    }
    if (ball.nearMiss && (ball.nearMiss.left -= dt) <= 0) {
      events.push({ type: 'near-miss', side: ball.nearMiss.side, ball: ball.state.id });
      ball.nearMiss = null;
      ball.shot = false;
    }
    if (isLost(ball, dt)) putBack(ball);
  }

  /** Out of the arena, which should never happen, or stopped where nobody can get to it. */
  function isLost({ state: { position, held, live }, still }: Ball, dt: number): boolean {
    if (!insideWalls(world.shape.walls, position) || !Number.isFinite(position.y)) return true;
    const moved = Math.hypot(position.x - still.at.x, position.y - still.at.y, position.z - still.at.z) > STAYED;
    if (moved || held !== 'free' || !live) {
      still.at = { ...position };
      still.seconds = 0;
    }
    still.seconds += dt;
    if (still.seconds < cfg('game.ball.stuckSeconds')) return false;
    still.seconds = 0;
    return !canBeReached(world, position);
  }

  function isLowNear({ state: { position } }: Runner, { state: { position: ball } }: Ball, reach: number): boolean {
    return Math.hypot(ball.x - position.x, ball.z - position.z) < reach && Math.abs(ball.y - position.y) < cfg('game.player.gatherHeight');
  }

  /**
   * Keepers get what is in reach of their hands, off somebody's feet and out of their hands too: or she could carry it in. Only a shot too hard to hold is knocked away. So
   * the way to score is round them, not through them.
   */
  function keep(): void {
    for (const runner of runners) {
      const goal = guarding(runner);
      if (!goal || runner.state.ball !== null || runner.state.action === 'stumble') continue;
      const ball = balls.find((each) => (ready(each, runner) || carriedBy(others(runner), each)) && !each.rising && keeperReaches(runner.state, each));
      if (!ball) continue;
      // Mashing X in a dive must not kick away what the dive has just caught.
      runner.early = null;
      const { state: { velocity, lastTouch, id, position } } = ball;
      const shot = ball.state.held === 'free' && goingIn(ball.state, goal) && others(runner).some(({ state: other }) => other.id === lastTouch);
      const hard = Math.hypot(velocity.x, velocity.y, velocity.z) > cfg('game.keeper.catchSpeed');
      if (hard && !shot) continue;
      if (shot && throughLegs(runner.state, ball)) {
        const { mistakeSeconds } = cfg('game.keeper');
        ball.letGo = { player: runner.state.id, left: mistakeSeconds };
        runner.mistake = { how: 'legs', left: mistakeSeconds };
        continue;
      }
      runner.mistake = null;
      if (shot) events.push({ type: 'save', player: runner.state.id, ball: id, at: { ...position } });
      if (hard) {
        parry(ball, goal);
        ball.shot = false;
        ball.timing = null;
        ball.wallPass = null;
        ball.move = null;
        ball.state.lastTouch = runner.state.id;
        ball.letGo = { player: runner.state.id, left: cfg('game.player.kickAgainSeconds') };
      } else {
        drop(ball);
        take(runner, ball, 'hands', 'catch');
      }
    }
  }

  /**
   * Runs onto the ball, or catches it in a jump for it. A low ball goes to her feet even in a jump, or a press a moment too
   * soon would carry her right over it.
   */
  function gather(): void {
    const { gatherReach, catchReach, catchHeight, handHeight } = cfg('game.player');
    for (const ball of balls) {
      const { x, y, z } = ball.state.position;
      const awayFrom = ({ state: { position } }: Runner) => Math.hypot(position.x - x, position.y + handHeight - y, position.z - z);
      const isMeant = (one: Runner) => isCaughtBy(ball, one.state.id);
      const furthers = (one: Runner) => (ball.meantFor?.player === one.state.id && receiving.isHelped(one.state.id) ? cfg('game.receive.reach') : 1);
      const catches = (one: Runner) => isMeant(one) && y < one.state.position.y + catchHeight && Math.hypot(one.state.position.x - x, one.state.position.z - z) < gatherReach * furthers(one);
      const toHands = (one: Runner) => one.catching && y > one.state.position.y + handHeight / 2;
      const [runner] = runners
        .filter((one) => one.state.ball === null && one.state.action !== 'stumble' && !(one.doing?.meetsBall && !one.doing.hasActed) && ready(ball, one)
          && (catches(one) || (toHands(one) ? awayFrom(one) < catchReach : !guarding(one) && isLowNear(one, ball, gatherReach * extraFor(one).reach * furthers(one)))))
        .sort((one, two) => awayFrom(one) - awayFrom(two));
      if (!runner) continue;
      if (isTooHard(ball, runner)) {
        bowlOver(ball, runner);
        begin(runner, 'stumble');
        events.push({ type: 'stumble', player: runner.state.id });
      } else if (toHands(runner) || isMeant(runner)) take(runner, ball, 'hands', 'catch');
      else take(runner, ball, 'feet', 'control');
    }
  }

  /** Shot, and still off the ground or rolling into a goal, or about to be by a move. Time waits for it, though not for ever. */
  function shotOnItsWay(dt: number): boolean {
    extra = state.clock?.seconds === 0 ? extra + dt : 0;
    return extra < cfg('game.match.lastShotSeconds')
      && (runners.some(({ doing }) => (doing?.holdsBall || doing?.meetsBall) && !doing.hasActed) || balls.some(({ shot, state: ball }) => shot && ball.live
        && (ball.position.y > cfg('game.ball.radius') * 1.5 || world.shape.ends.some((end) => goingIn(ball, end)))));
  }

  return {
    state,
    passNow(player): PassKind | null {
      const runner = runners.find(({ state: { id } }) => id === player);
      const ball = runner && ballOf(runner);
      return ball ? planPass(runner, ball, runner.state.facing).kind : null;
    },
    step(commands) {
      const dt = 1 / cfg('game.simulation.stepsPerSecond');
      events = [];
      state.tick++;
      if (state.clock?.phase === 'kick-off') {
        // A button held since before the whistle is not a press.
        for (const runner of runners) {
          const command = commands[runner.state.id];
          for (const button of BUTTONS) runner.down[button] = command?.[button] ?? false;
          runner.ran = command?.run ?? false;
        }
        referee?.watch(dt, events, false);
        return events;
      }
      if (setup.switching) helpedNow = (setup.helped ?? []).map((id) => steeredBy(state, id));
      receiving.look();
      for (const runner of runners) act(runner, commands[runner.state.id] ?? STILL, dt);
      pushApart(runners, world);
      tackle();
      knockApart(balls);
      events.push(...boost(runners, balls));
      for (const ball of balls) moveOn(ball, dt);
      if (setup.moves) for (const ball of balls) events.push(...knockOn(runners, ball, (each, runner) => ready(each, runner) && !guarding(runner) && !isTooHard(each, runner)));
      keep();
      gather();
      if (referee) {
        referee.watch(dt, events, shotOnItsWay(dt));
        if (state.clock?.phase === 'over' && state.clock.phaseTime === 0) {
          for (const runner of runners) if (runner.state.team === state.clock.winner) begin(runner, 'celebrate');
        }
      }
      surprises.endStep(events, dt);
      moves.endStep(commands, dt);
      state.dragging = drags(state, events, dt);
      switching.endStep(commands);
      return events;
    },
  };
}
