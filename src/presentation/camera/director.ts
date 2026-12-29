import { MathUtils, PerspectiveCamera } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { cameraMoment, cameraView } from '../../content/lookup.ts';
import type { Stick } from '../../core/input.ts';
import type { MatchEvent, MatchState, Phase, Side, Vec3 } from '../../simulation/types.ts';
import { aimArenaCamera } from '../arena/camera.ts';
import { createGlide, wasPut } from '../match/glide.ts';
import { isSuper } from '../match/move_looks.ts';
import { type About, createMoment, type Moment } from './moments.ts';
import { type Along, createRig, edges, fit, place, type Seen, spring } from './rig.ts';
import { standFrom } from './stand.ts';
import { type Moving, viewOf } from './view.ts';

/** Nearer home than this, in metres, is home. */
const THERE = 0.001;
/** How much of the painted cloth a view may use, so that there is some left when a ball pushes the camera further than was thought. */
const CLOTH_TO_SPARE = 0.94;
/** Going back to get everything in shows more cloth again, so it is looked at a few times. */
const NARROWER = 4;
/** A shot that went in off somebody of the other team belongs to whoever kicked it, if that was no longer ago than this in seconds. */
const STILL_HERS = 2.5;

export interface DirectorSettings {
  /** An id from `views` in content/config/camera.json. */
  view: string;
  /** Less movement: the camera stays on the whole pitch. */
  calm: boolean;
}

export type Director = ReturnType<typeof createDirector>;

const mix = (from: Along, to: Along, share: number): Along => ({
  a: MathUtils.lerp(from.a, to.a, share), b: MathUtils.lerp(from.b, to.b, share), c: MathUtils.lerp(from.c, to.c, share),
});

/**
 * Moves the camera during a match. A view says where it would like to look; this gets there smoothly and has the last word, so
 * that every ball and every person is always in the picture. It only ever reads the match.
 */
export function createDirector({ arena, people, settings, towards = () => undefined }: {
  arena: Arena;
  /** Whoever a person is playing, by id: none, one or more. Asked for every picture, so it may change in the middle of play. */
  people(): readonly string[];
  settings(): DirectorSettings;
  /** The end where this player scores, if it is only one. The view leans that way while they have the ball. */
  towards?(player: string): Side | undefined;
}) {
  const rig = createRig(arena);
  const { pitch, goal } = arena;
  const home = new PerspectiveCamera();
  const still = { a: 0, b: 0, c: 0, wider: 0 };
  const start = { ...rig.home, wider: 1 };
  let at = start;
  let speed = still;
  let wanted = start;
  let atHome = true;
  let stick: Stick = { x: 0, z: 0 };
  let who = people().join(' ');
  /**
   * From 0 to 1: how much of the guarantee counts. Less than 1 just after somebody else became hers, or the ball was put back in the
   * middle for a new half, or the camera would jump there.
   */
  let trust = 1;
  let lastPhase: Phase | undefined;
  /** From -1 to 1: how far the view leans towards the goal of whoever has the ball. */
  let lean = 0;
  let moment: Moment | undefined;
  /** While a moment is over the view, how many metres fit where one does in the whole pitch. */
  let closeUp: number | undefined;
  /** By team, whoever last sent the ball somewhere, and at which step. */
  const senders = new Map<string, { player: string; tick: number }>();
  const glides = new Map<string, ReturnType<typeof createGlide>>();

  function goHome() {
    [at, speed, wanted, atHome] = [start, still, start, true];
  }

  const isStill = () => settings().calm || cameraView(settings().view).still;

  function play(id: string, about: About = {}): boolean {
    // A push into the picture gives way to a close-up.
    if ((moment && (moment.hasAngles || cameraMoment(id).angles.length === 0)) || isStill()) return false;
    moment = createMoment(arena, id, about);
    return true;
  }

  /** Who a score is really of. Nobody is shown close up for putting it in their own goal. */
  function scorerOf({ team, player }: Extract<MatchEvent, { type: 'goal' | 'hoop' }>, { players, tick }: MatchState): string | undefined {
    if (players.some(({ id, team: of }) => id === player && of === team)) return player ?? undefined;
    const sent = senders.get(team);
    return sent && (tick - sent.tick) / cfg('game.simulation.stepsPerSecond') < STILL_HERS ? sent.player : undefined;
  }

  /** Where people and balls are drawn, which is not where the match has them just after everybody was put back in place. */
  function drawn(before: MatchState, now: MatchState, share: number, seconds: number) {
    const ids = people();
    const putBack = now.clock?.phase === 'kick-off' && lastPhase !== 'kick-off';
    lastPhase = now.clock?.phase;
    if (ids.join(' ') !== who || putBack) [who, trust] = [ids.join(' '), 0];
    trust = Math.min(1, trust + seconds / cfg('camera.keepIn.easeSeconds'));
    const hers = now.players.flatMap((player, i): Moving[] => {
      const glide = glides.get(player.id) ?? createGlide();
      glides.set(player.id, glide);
      glide.move((before.players[i] ?? player).position, player.position, share, seconds);
      const { x, y, z } = glide.at;
      return ids.includes(player.id) ? [{ at: { x, y, z }, velocity: player.velocity }] : [];
    });
    const balls = now.balls.map(({ position, velocity }, i): Moving => {
      const last = before.balls[i]?.position ?? position;
      const by = wasPut(last, position) ? 1 : share;
      const along = (key: 'x' | 'y' | 'z') => MathUtils.lerp(last[key], position[key], by);
      return { at: { x: along('x'), y: along('y'), z: along('z') }, velocity };
    });
    const holding = now.players.find(({ id, ball }) => ball !== null && ids.includes(id));
    const end = holding && towards(holding.id);
    const leaning = end ? (end === 'left' ? -1 : 1) : 0;
    const most = seconds / cfg('camera.leanSeconds');
    lean += MathUtils.clamp(leaning - lean, -most, most);
    return { hers, balls };
  }

  function seenBalls(balls: readonly Vec3[]): Seen[] {
    const { ball } = cfg('camera.keepIn');
    return balls.map((at) => ({ at: rig.to(at), room: ball }));
  }

  function seenPeople(people: readonly Vec3[]): Seen[] {
    const { feet, head, headHeight } = cfg('camera.keepIn');
    return people.flatMap(({ x, y, z }) => [
      { at: rig.to({ x, y, z }), room: feet }, { at: rig.to({ x, y: y + headHeight, z }), room: head },
    ]);
  }

  /** Where something will be in a moment and how high it gets on the way, inside the walls and the goals. */
  function soon({ at: { x, y, z }, velocity }: Moving, gravity: number): Vec3 {
    const { lookAhead } = cfg('camera.keepIn');
    const [endX, endZ] = [pitch.length / 2 + goal.depth, pitch.width / 2];
    const rising = MathUtils.clamp(velocity.y / gravity, 0, lookAhead);
    return {
      x: MathUtils.clamp(x + velocity.x * lookAhead, -endX, endX),
      y: y + velocity.y * rising - (gravity * rising ** 2) / 2,
      z: MathUtils.clamp(z + velocity.z * lookAhead, -endZ, endZ),
    };
  }

  /** Lays the moment over what the view has just made of the camera. */
  function showMoment(camera: PerspectiveCamera, { players, clock }: MatchState, slope: number) {
    closeUp = undefined;
    if (!moment) return;
    const { aspect, position } = camera;
    const whole = rig.slope(1, aspect);
    const { player, first, passed, share } = moment;
    // Everybody runs back for a kick-off, and the camera has to be back before them.
    const follows = clock?.phase !== 'kick-off' && player !== undefined;
    const them = follows ? glides.get(player)?.at : undefined;
    const before = first === undefined || passed === 1 ? undefined : glides.get(first)?.at;
    const over = moment.over(
      (spot) => standFrom(position, rig.down, slope, spot, aspect), them && before ? before.clone().lerp(them, passed) : them,
      players.flatMap(({ id }) => (id === player || id === first ? [] : glides.get(id)?.at ?? [])), whole, aspect);
    if (!over) return;
    closeUp = MathUtils.lerp(rig.near(at, at.wider), (over.depth * over.slope) / (home.position.length() * whole), share);
    place(camera, over.position, over.rotation, over.slope);
    // Nobody sees the view now, so it may as well be where everybody will be for the kick-off.
    if (share === 1 && clock && clock.phase !== 'play') [at, speed, wanted] = [start, still, start];
  }

  return {
    /** Always on the whole pitch, whatever the view. The show aims fireworks with it. */
    home,

    /** From the right stick, -1 to 1 each way. It springs back because the stick does. */
    lookAround(to: Stick): void {
      stick = to;
    },

    /** How many metres fit where one does in the whole pitch: 1 there, and less when nearer. The shake is made smaller by it. */
    get near(): number {
      return closeUp ?? rig.near(at, at.wider);
    },

    /**
     * Shows a big moment from camera.json over the view, such as `score`, for as long as its entry says. False if nothing may move or
     * another one is still going on. Whoever wants one only has to ask for it here.
     */
    play,
    /** Ends it, if there is one, and goes back to the view. */
    stop: () => moment?.stop(),
    /** Which one is going on, while there is something of it to see and until it leaves. */
    get showing(): string | undefined { return moment && moment.isShowing ? moment.id : undefined; },
    /** The match has to wait for it. */
    get holds(): boolean { return moment?.holds ?? false; },

    /** Everything that happens in the match. Only a score by the team of one of the people is worth a close-up, and only in a match. */
    onEvent(event: MatchEvent, state: MatchState): void {
      const teamOf = (player: string) => state.players.find(({ id }) => id === player)?.team;
      switch (event.type) {
        case 'move':
          // Everybody holds their breath with her.
          if (event.stage === 'start' && isSuper(event.move) && people().some((id) => teamOf(id) === teamOf(event.player))) play('super');
          return;
        case 'kick':
        case 'throw':
          return void senders.set(teamOf(event.player) ?? '', { player: event.player, tick: state.tick });
        case 'goal':
        case 'hoop': {
          // In practice play goes on, and she has to see it.
          if (!state.clock || !people().some((id) => teamOf(id) === event.team)) return;
          const player = scorerOf(event, state);
          if (player) play('score', { player });
          return;
        }
        case 'fooled':
          // It comes right after the goal. Their face is the joke, so they are seen first and then whoever scored.
          if (moment?.id === 'score' && moment.player !== undefined) moment = createMoment(arena, 'fooled', { player: moment.player, first: event.player });
          return;
        case 'ball-in':
        case 'over':
          moment?.stop();
      }
    },

    /**
     * Once a picture, before anything is drawn, with the same `before`, `now` and `share` that the players are drawn with.
     * `seconds` is real time, and 0 while paused.
     */
    update(camera: PerspectiveCamera, before: MatchState, now: MatchState, share: number, seconds: number): void {
      const { aspect } = camera;
      home.aspect = aspect;
      aimArenaCamera(home, arena);
      home.updateMatrixWorld();

      const { view: id, calm } = settings();
      const { hers, balls } = drawn(before, now, share, seconds);
      const numbers = cameraView(id);
      if (calm) goHome();
      if (calm) moment = closeUp = undefined;
      // She has just changed to a view without moments. It leaves as when she skips it, or the picture would jump.
      if (numbers.still) moment?.stop();
      moment?.goOn(seconds);
      if (moment?.isOver) moment = undefined;
      const push = moment?.push ?? 1;
      if (atHome && !moment && (calm || numbers.still)) {
        closeUp = undefined;
        place(camera, home.position, home.quaternion, rig.slope(1, aspect));
        return;
      }

      const seen = [...seenBalls(balls.map(({ at }) => at)), ...seenPeople(hers.map(({ at }) => at))];
      const last = wanted;
      const inPlay = !now.clock || now.clock.phase === 'play';
      if (numbers.still) wanted = start;
      // Stays where it was until the close-up is there, or it would go out first and then in.
      else if (!inPlay) wanted = moment?.isComing ? wanted : start;
      else {
        const { across, deep } = cfg('camera.lookAround');
        const { beyondGoal } = cfg('camera.keepIn');
        const { x, z, near } = viewOf(id).wants({ people: hers, balls, pitch, lean, numbers });
        let slope = rig.slope(numbers.wider, aspect);
        // Looking round starts from what she sees, or the stick would do nothing for its first metres beside a goal.
        const liked = rig.limit(rig.over(x, z, near * push, numbers.wider), slope, aspect, beyondGoal);
        const round = rig.to({ x: stick.x * across, y: 0, z: stick.z * deep });
        const looking = { a: liked.a + round.a, b: liked.b + round.b, c: liked.c + round.c };
        // Also where they will be soon, and the middle, which is where a ball is put back. Without this a ball or a jump
        // reaches the edge first, and pulls the camera along with a jolt.
        const next = [
          ...seenBalls([{ x: 0, y: 0, z: 0 }, ...balls.map((each) => soon(each, cfg('game.ball.gravity')))]),
          ...seenPeople(hers.map((each) => soon(each, cfg('game.player.gravity')))),
        ];
        const getIn = () => fit(rig.limit(looking, slope, aspect, beyondGoal), [...seen, ...next], slope, aspect, edges('aim', aspect));
        let fitted = getIn();
        // Pushed far back, a wide view would see past the scenery on a wide screen. A bit less wide shows as much of the pitch.
        const whole = rig.slope(1, aspect);
        for (let i = 0; i < NARROWER; i++) {
          const most = Math.max(whole, rig.widest(fitted.c, aspect) * CLOTH_TO_SPARE);
          if (slope <= most) break;
          slope = most;
          fitted = getIn();
        }
        wanted = { ...rig.limit(fitted, slope, aspect, beyondGoal), wider: slope / whole };
      }

      // Quickly out, so that nothing is lost, and gently back in. Nobody is in a hurry when play has stopped.
      const lag = inPlay ? numbers.slideSeconds : cfg('camera.stoppedSeconds');
      const zoom = !inPlay ? lag : wanted.c < at.c || push !== 1 ? numbers.outSeconds : numbers.inSeconds;
      const [a, aSpeed] = spring(at.a, speed.a, last.a, wanted.a, lag, seconds);
      const [b, bSpeed] = spring(at.b, speed.b, last.b, wanted.b, lag, seconds);
      const [c, cSpeed] = spring(at.c, speed.c, last.c, wanted.c, zoom, seconds);
      const [wider, widerSpeed] = spring(at.wider, speed.wider, last.wider, wanted.wider, zoom, seconds);
      at = { a, b, c, wider };
      speed = { a: aSpeed, b: bSpeed, c: cSpeed, wider: widerSpeed };

      const slope = rig.slope(wider, aspect);
      const kept = fit(rig.limit(at, slope, aspect), seen, slope, aspect, edges('must', aspect));
      const shown = trust < 1 ? mix(at, kept, MathUtils.smoothstep(trust, 0, 1)) : kept;
      if (trust >= 1) at = { ...kept, wider };
      place(camera, rig.from(shown), home.quaternion, slope);
      showMoment(camera, now, slope);

      const off = Math.hypot(at.a - start.a, at.b - start.b, at.c - start.c, wider - 1);
      atHome = numbers.still && off < THERE;
      if (atHome) goHome();
    },
  };
}
