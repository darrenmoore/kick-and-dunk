import { cfg } from '../../content/config.ts';
import { createRandom } from '../../core/random.ts';
import { arenaShape, type Point } from '../arena_shape.ts';
import { BUTTONS } from '../player.ts';
import { steeredBy } from '../steering.ts';
import type { Command, MatchSetup, MatchState } from '../types.ts';
import { createGoalkeeper } from './goalkeeper.ts';
import type { Intent } from './mind.ts';
import { against, behind, isLevel, type Level, type Now, type Numbers, numbersOf, skillOf, type Style, withFriends } from './numbers.ts';
import { createOutfield } from './outfield.ts';
import { apart, createEyes } from './sight.ts';
import { createTricks, newTogether, type Together } from './tricks.ts';

export interface Bot {
  /** Once for each step, before it is taken: it remembers what it has seen. */
  command(state: MatchState): Command;
  /** What it is trying to do, in a few words. */
  note(): string;
}

/** Seconds of running and not getting anywhere before it goes another way for a moment. */
const STUCK = 0.5;
const ROUND = 0.4;
/** Metres. Waiting somewhere, it sets off again only when it is further away than this, or it would never stand still. */
const NEAR_ENOUGH = 0.4;
/** Steps. Working out how good it is takes longer than all the rest of its thinking. */
const LOOKS_UP_EVERY = 15;
/** So slow that it only turns round. */
const TURNING = 0.01;

/** A player steered by the computer. It only ever gives the same commands as a person can. */
export function createBot({ setup, player, numbers, seed, isHers = false, together = newTogether(), hasSupers = true, people = () => [] }: {
  setup: MatchSetup; player: string; seed: number;
  /** How good it is now. Asked again and again, because help changes during a match, and so do sliders. */
  numbers(state: Now): Numbers;
  /** The keeper behind a person. */
  isHers?: boolean;
  /** The same one for a whole team. */
  together?: Together;
  hasSupers?: boolean;
  /** Whoever is played by a person now. */
  people?: () => readonly string[];
}): Bot {
  const [left, right] = arenaShape(setup.arena).ends;
  const { team, role } = setup.players.find(({ id }) => id === player) ?? { team: '', role: 'player' };
  const attacksRight = setup.attacks[team]?.includes('right') ?? true;
  const look = createEyes(player, attacksRight ? { own: left, theirs: right } : { own: right, theirs: left });
  const mind = { random: createRandom(seed), skill: skillOf(numbers({ help: {}, sharper: 0 })), people };
  const keeper = role === 'keeper' ? createGoalkeeper(setup.arena, mind, isHers) : undefined;
  const tricks = createTricks({ setup, player, mind, seed, together, hasSupers });
  const decide = keeper?.decide ?? createOutfield(setup.arena, mind, tricks);
  let note = '';
  let last: Command = still();
  let stuck = 0;
  let round = { left: 0, side: 1 };
  let isThere = false;
  /** Seconds of running faster that are left, and until it thinks about it again. */
  let rush = { left: 0, wait: 0 };

  function steer({ to, pace = 1, aim, wait }: Intent, me: Point, ball: Point): Command['move'] {
    const target = aim ?? to;
    if (!target) return { x: 0, z: 0 };
    const away = apart(target, me);
    isThere = wait === true && away < (isThere ? NEAR_ENOUGH : 0.12);
    if (isThere) {
      const far = Math.max(0.1, apart(ball, me));
      return { x: ((ball.x - me.x) / far) * TURNING, z: ((ball.z - me.z) / far) * TURNING };
    }
    if (away < 0.05) return { x: 0, z: 0 };
    // Slows down as it gets there, or it would run to and fro over the spot. Aiming needs only the direction.
    const speed = pace * (aim ? 1 : Math.min(1, away / 0.4));
    return { x: ((target.x - me.x) / away) * speed, z: ((target.z - me.z) / away) * speed };
  }

  /** Decided once for each moment, or it would soon be yes however small the chance. */
  function rushes(wanted: boolean, dt: number): boolean {
    rush.wait -= dt;
    if (wanted && rush.wait <= 0) {
      const { chance, seconds } = mind.skill.running;
      rush = { left: mind.random() < chance ? seconds : 0, wait: cfg('ai.play.rushEverySeconds') };
    }
    return wanted && (rush.left -= dt) > 0;
  }

  return {
    note: () => note,
    command(state) {
      if (state.tick % LOOKS_UP_EVERY === 0) mind.skill = skillOf(numbers(state));
      const { keeperSeconds, reactionSeconds } = mind.skill.reactions;
      const sight = look(state, role === 'keeper' ? keeperSeconds : reactionSeconds);
      // Also after a goal, which is when there is something to remember.
      if (sight) keeper?.remember(sight);
      if (!sight || (state.clock && state.clock.phase !== 'play')) {
        note = 'waiting';
        return (last = still());
      }
      const intent = decide(sight);
      const { me, ball } = sight;
      note = intent.note;
      let move = steer(intent, me.position, ball.position);
      const dt = 1 / cfg('game.simulation.stepsPerSecond');
      stuck = Math.hypot(move.x, move.z) > 0.7 && Math.hypot(me.velocity.x, me.velocity.z) < 0.8 ? stuck + dt : 0;
      if (stuck > STUCK) {
        stuck = 0;
        round = { left: ROUND, side: mind.random() < 0.5 ? -1 : 1 };
      }
      if ((round.left -= dt) > 0) move = { x: -move.z * round.side, z: move.x * round.side };
      const next: Command = { ...still(), move, run: rushes(intent.rush === true, dt) };
      // A press only counts after letting go.
      for (const button of BUTTONS) next[button] = intent.hold === button || (intent.tap === button && !last[button]);
      // A keeper by their own goal has no moves, and further out it is no time for tricks.
      if (keeper) return (last = next);
      const { command, note: trick } = tricks.answer(sight, next, last);
      if (trick) note = trick;
      return (last = command);
    },
  };
}

const still = (): Command => ({ move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false });

/** How good the computer is, and what the other team likes to do. Names from difficulty.json, so that its sliders work at once. */
export interface Computer { difficulty: Level; style?: Style; seed: number }

/**
 * Everybody in a match who is not a person. The keeper behind a person is always as good as `ai.herKeeper` says, and better with
 * help. A person's other friends have the level of the match, but not the style: that is what makes the other team the other team.
 */
export function createBots(setup: MatchSetup, { people, difficulty, style, seed }: Computer & { people: readonly string[] }) {
  const teams = new Set(setup.players.filter(({ id }) => people.includes(id)).map(({ team }) => team));
  const together = new Map(setup.players.map(({ team }) => [team, newTogether()]));
  const asked = cfg('ai.herKeeper');
  if (!isLevel(asked)) throw new Error(`Unknown difficulty "${asked}"`);
  const level: Level = asked;
  let steered: readonly string[] = people;
  /** Players from the computer beside a person: in their team, or for the others, in the team of the people they play against. */
  const friendsOf = (team = [...teams][0]) => setup.players.filter((each) => each.team === team && each.role === 'player' && !people.includes(each.id)).length;

  function make({ id, team, role }: MatchSetup['players'][number], luck: number): Bot {
    const isOurs = teams.has(team);
    const isHers = isOurs && role === 'keeper';
    const friends = friendsOf(isOurs ? team : undefined);
    const numbers = isHers ? (state: Now) => behind(withFriends(numbersOf(level), { friends, level: difficulty, who: 'their keeper' }), state, people)
      : isOurs ? () => withFriends(numbersOf(difficulty), { friends, level: difficulty, who: 'friend' })
        : (state: Now) => against(withFriends(numbersOf(difficulty, style), { friends, level: difficulty, who: 'the others' }), state, people);
    return createBot({ setup, player: id, numbers, seed: luck, isHers, together: together.get(team), hasSupers: !isOurs, people: () => steered });
  }

  const others = setup.players.filter(({ id }) => !people.includes(id));
  const bots = new Map(others.map((player, i) => [player.id, make(player, seed + i * 7919)]));

  /** Somebody else has become a person, or is none any more. A new bot, because what the old one remembers seeing is long ago. */
  function changeHands(state: MatchState): void {
    const now = people.map((person) => steeredBy(state, person));
    if (now.every((id, i) => id === steered[i])) return;
    for (const id of now) bots.delete(id);
    setup.players.forEach((player, i) => {
      if (steered.includes(player.id) && !now.includes(player.id)) bots.set(player.id, make(player, seed + i * 7919 + state.tick * 31));
    });
    steered = now;
  }

  return {
    commands(state: MatchState): Record<string, Command> {
      changeHands(state);
      return Object.fromEntries([...bots].map(([id, bot]) => [id, bot.command(state)]));
    },
    notes: (): Record<string, string> => Object.fromEntries([...bots].map(([id, bot]) => [id, bot.note()])),
  };
}
