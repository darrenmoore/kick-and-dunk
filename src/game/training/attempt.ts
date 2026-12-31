import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { matchType, move as moveCalled } from '../../content/lookup.ts';
import { createRandom } from '../../core/random.ts';
import { startMatch } from '../start_match.ts';
import type { Level } from '../../simulation/ai/numbers.ts';
import { momentCalled } from '../../simulation/moves/moments.ts';
import { arrange, type Scene } from '../../simulation/moves/scenes.ts';
import type { AnyButton, Command, Match, MatchEvent, MatchSetup, MatchState, PlayerState } from '../../simulation/types.ts';

/** What the one in her way does, and what the button for it says. */
export const DEFENDERS = { stands: 'Stands still', walks: 'Walks', tackles: 'Tackles', friend: 'A friend', nobody: 'Nobody' } as const;
export type Defender = keyof typeof DEFENDERS;

/** Her, somebody of the other team, their keeper, and a friend for whatever needs one. */
export interface Cast { her: Member; them: Member; keeper: Member; mate?: Member }
interface Member { id: string; team: string }

export interface Circumstances {
  arena: Arena;
  cast: Cast;
  defender: Defender;
  /** How good the keeper is, or nothing for an empty goal. */
  keeper: Level | undefined;
  seed: number;
  /** Where she stands, in place of the usual spot for this moment. */
  at?: { out: number; z: number };
}

export interface Attempt {
  readonly id: string;
  readonly button: AnyButton;
  readonly match: Match;
  /** Everybody in it, by id. */
  readonly players: readonly string[];
  readonly her: PlayerState;
  /** Its moment goes by, so that somebody who is learning it needs more time. */
  readonly isBrief: boolean;
  /** She is in place, and it is up to whoever presses. */
  readonly isReady: boolean;
  /** The button would start this move now. */
  readonly isOffered: boolean;
  readonly hasStarted: boolean;
  /** It scored, or for a move that does not score, it did what it is for. */
  readonly cameOff: boolean;
  /** One step. `hers` is what a person holds down, which wins from the script. */
  step(hers?: Command, friends?: Command): MatchEvent[];
}

export const STILL: Command = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };
const PRESS_STEPS = 3;
/** Where a tackle is worth trying from, in metres, and how many steps there are between two. */
const TACKLES = { from: 2.2, every: 24 };
const WALKING = 0.45;
/** Further from her than this, somebody is there for nothing, and then he comes from behind her instead. Both in metres. */
const SENT_AWAY = 5;
const COMES_FROM = 2.8;
/** How far in front of the goal line the keeper starts, in metres. */
const KEEPER_OUT = 0.6;

const isTouching = ({ move, pass, shoot, special, run }: Command) => pass || shoot || special || run || Math.hypot(move.x, move.z) > 0;
export const isScoring = (id: string): boolean => moveCalled(id).scored !== null;

/** Somebody of her team, if the move needs one. */
function friendFor(id: string, { cast: { mate } }: Circumstances): Member | undefined {
  if (!momentCalled(moveCalled(id).moment)?.friend) return undefined;
  if (!mate) throw new Error(`${id} needs a friend`);
  return mate;
}

function setupFor(id: string, circumstances: Circumstances): MatchSetup {
  const { arena, cast: { her, them, keeper }, defender, keeper: level, seed } = circumstances;
  const friend = friendFor(id, circumstances);
  const mine = [id, ...cfg('tricks.usual').filter((other) => other !== id)];
  return {
    arena, seed,
    points: matchType().points,
    players: [
      { ...her, role: 'player' as const },
      ...(defender === 'nobody' ? [] : [{ ...them, role: 'player' as const }]),
      ...(friend ? [{ ...friend, role: 'player' as const }] : []),
      ...(level ? [{ ...keeper, role: 'keeper' as const }] : []),
    ].map((each) => ({ id: each.id, team: each.team, role: each.role })),
    attacks: { [her.team]: ['right'], [them.team]: ['left'] },
    // First in the list, so that of two moves for one moment it is this one.
    moves: { [her.team]: mine, [them.team]: [] },
  };
}

/** A friend waits, and gives the ball back when she asks for it. */
const befriend = ({ asks }: MatchState, { id, ball }: PlayerState): Command => ({ ...STILL, pass: ball !== null && asks[id] !== undefined });

/** What somebody does who only stands, walks or tackles. */
function defend(state: MatchState, me: PlayerState, how: Defender, tick: number): Command {
  if (how === 'stands') return STILL;
  const ball = state.balls[0];
  const other = state.players.find(({ team, role }) => team !== me.team && role === 'player');
  if (!ball || !other) return STILL;
  // With the ball he goes away from her, or there would be nobody to run after.
  const isMine = ball.holder === me.id;
  const to = isMine ? { x: 2 * me.position.x - other.position.x, z: 2 * me.position.z - other.position.z } : other.position;
  const [x, z] = [to.x - me.position.x, to.z - me.position.z];
  const away = Math.hypot(x, z);
  // Running with the ball, he would be gone before she gets there.
  const speed = away < 0.5 ? 0 : how === 'walks' || isMine ? WALKING : 1;
  const isNear = !isMine && ball.holder === other.id && away < TACKLES.from;
  return { ...STILL, move: { x: (x / (away || 1)) * speed, z: (z / (away || 1)) * speed }, pass: how === 'tackles' && isNear && tick % TACKLES.every < 2 };
}

/**
 * One go at a move, in a match of its own, because a match that is going on remembers more than its state. With `byHand` nobody presses for
 * her. It goes through the match's own buttons in either case, so what works here works in a game.
 */
export function createAttempt(id: string, circumstances: Circumstances, { byHand = false } = {}): Attempt {
  const { cast: { her: { id: her }, them }, defender, keeper, seed, at, arena } = circumstances;
  const setup = setupFor(id, circumstances);
  const friend = friendFor(id, circumstances);
  const { match, others } = startMatch({
    setup, people: [her, ...(defender === 'nobody' ? [] : [them.id]), ...(friend ? [friend.id] : [])],
    ...(keeper ? { computer: { difficulty: keeper, seed: seed + 1 } } : {}),
  });
  const scene: Scene = arrange(match, setup, moveCalled(id).moment, { her, them: them.id, ...(friend ? { friend: friend.id } : {}), ...(at ? { at } : {}) });
  const me = match.state.players.find((each) => each.id === her);
  const other = match.state.players.find((each) => each.id === them.id);
  if (me && other && Math.hypot(other.position.x - me.position.x, other.position.z - me.position.z) > SENT_AWAY) {
    // The scene has no use for him. One who only stands there would do nothing but make the picture wider.
    if (defender === 'stands') return createAttempt(id, { ...circumstances, defender: 'nobody' }, { byHand });
    Object.assign(other.position, { x: me.position.x - COMES_FROM, z: me.position.z });
    other.facing = Math.PI / 2;
  }
  if (!me) throw new Error(`${her} is not in the match`);
  // Without anybody else on his team the match would start him further up the pitch.
  const inGoal = match.state.players.find((each) => each.id === circumstances.cast.keeper.id);
  if (inGoal) Object.assign(inGoal.position, { x: arena.pitch.length / 2 - KEEPER_OUT, z: 0 });
  const holds = momentCalled(moveCalled(id).moment)?.holds;
  const held = { ...STILL, move: scene.move, ...(holds ? { [holds]: true } : {}) };
  const script: Command[] = [...scene.first];
  // Nobody knows what a button would do before the first step.
  if (!script.length) script.push(byHand ? STILL : held);
  let ready = script.length;
  if (!byHand) for (let i = 0; i < PRESS_STEPS; i++) script.push({ ...held, [scene.button]: true });
  let [ticks, started, cameOff] = [0, false, false];

  function commandFor(hers: Command): Command {
    const next = script.shift();
    if (next) return next;
    if (Math.hypot(hers.move.x, hers.move.z) > 0) return hers;
    // The stick is held for her until she takes it: while a move goes on, in a moment that needs her running, and for the way she aims.
    const isWaiting = byHand && !started && scene.first.length > 0;
    if (!(me?.move || isWaiting || (!started && isTouching(hers)))) return hers;
    return { ...hers, move: scene.move, ...(isWaiting && holds ? { [holds]: true } : {}) };
  }

  return {
    id, match, button: scene.button, her: me, isBrief: true,
    players: setup.players.map((each) => each.id),
    get isReady() { return ready <= 0; },
    get isOffered() { return me.can[scene.button] === id; },
    get hasStarted() { return started; },
    get cameOff() { return cameOff; },
    step(hers = STILL, friends = STILL) {
      const defending = match.state.players.find((each) => each.id === them.id);
      const helping = match.state.players.find((each) => each.id === friend?.id);
      const events = match.step({
        ...others(match.state),
        ...(helping ? { [helping.id]: befriend(match.state, helping) } : {}),
        ...(defending ? { [them.id]: defender === 'friend' ? friends : defend(match.state, defending, defender, ticks) } : {}),
        [her]: commandFor(hers),
      });
      ticks++;
      ready--;
      for (const event of events) {
        if (event.type === 'move' && event.stage === 'start' && event.player === her && event.move === id) started = true;
        if (isScoring(id) ? (event.type === 'goal' || event.type === 'hoop') && event.move === id : event.type === 'trick' && event.move === id) cameOff = true;
      }
      return events;
    },
  };
}

const TRIES = 40;
/** Long enough for a header to come down through the hoop. */
const LONGEST_SECONDS = 3.5;
/** How far from the usual spot she may stand, in metres. */
const SPREAD = { out: 1, z: 0.75 };

/**
 * How many out of so many tries come off, from places round the usual spot. Hands back after every try, so that a page can go on drawing. A
 * place where the button would do something else is not a try.
 */
export function* tryOften(id: string, circumstances: Circumstances, tries = TRIES): Generator<{ tried: number; cameOff: number }> {
  const random = createRandom(circumstances.seed);
  const around = (metres: number) => (random() * 2 - 1) * metres;
  const { x, z } = createAttempt(id, circumstances).her.position;
  const out = circumstances.arena.pitch.length / 2 - x;
  let [tried, cameOff] = [0, 0];
  for (let i = 0; i < tries * 3 && tried < tries; i++) {
    const at = { out: out + around(SPREAD.out), z: z + around(SPREAD.z) };
    const attempt = createAttempt(id, { ...circumstances, at, seed: circumstances.seed + i });
    for (let step = 0; step < LONGEST_SECONDS * cfg('game.simulation.stepsPerSecond') && !attempt.cameOff; step++) {
      attempt.step();
      if (attempt.isReady && step > PRESS_STEPS + 60 && !attempt.hasStarted) break;
    }
    if (attempt.hasStarted) tried++;
    if (attempt.cameOff) cameOff++;
    yield { tried, cameOff };
  }
}
