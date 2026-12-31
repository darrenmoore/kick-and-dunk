import { afterEach, describe, expect, it } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg, resetCfg } from '../../src/content/config.ts';
import { superTip } from '../../src/game/hud/super_tip.ts';
import { createPlayback } from '../../src/game/saved/playback.ts';
import { replay } from '../../src/game/saved/replay.ts';
import { createRandom } from '../../src/core/random.ts';
import { createBots } from '../../src/simulation/ai/bot.ts';
import { isLevel, type Level, levelIds } from '../../src/simulation/ai/numbers.ts';
import { arenaShape } from '../../src/simulation/arena_shape.ts';
import { createMatch } from '../../src/simulation/match.ts';
import { afterShot, countMove, forgetCombo, newHype } from '../../src/simulation/moves/hype.ts';
import { momentCalled } from '../../src/simulation/moves/moments.ts';
import { arrange, type Arranged } from '../../src/simulation/moves/scenes.ts';
import type { Command, MatchEvent, MatchRules, MatchSetup, PlayerState } from '../../src/simulation/types.ts';
import { playMatch, setUp, withoutMoves } from './bots.ts';
import { only, plainArena, practice, seconds, types, withBall } from './practice.ts';
import { playAndKeep, recipeFor } from './saved.ts';

const STILL: Command = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };
const EVERYBODY = cfg('tricks.usual');
const SUPERS = EVERYBODY.filter((id) => momentCalled(cfg('moves')[id]?.moment ?? '')?.super);
const { width } = plainArena().pitch;

afterEach(resetCfg);

interface Scenery extends Partial<Omit<Arranged, 'her'>> { moves?: MatchSetup['moves']; rules?: Partial<MatchRules>; setup?: Partial<MatchSetup>; seed?: number; without?: readonly string[] }

/** Ann of blue against Bo and his keeper Lee, just before the moment of this move. */
function scene(id: string, { moves, rules, setup: change, seed = 3, without = [], ...where }: Scenery = {}) {
  const { points, rules: usual } = { points: { goal: 1, hoop: 2, longHoop: 3 }, rules: { halves: 1, secondsPerHalf: 60, targetScore: 0, draw: 'golden-goal' } as const };
  const setup: MatchSetup = {
    arena: plainArena(), seed, points,
    players: [
      { id: 'ann', team: 'blue', role: 'player' as const }, { id: 'bo', team: 'red', role: 'player' as const }, { id: 'lee', team: 'red', role: 'keeper' as const },
      ...(momentCalled(cfg('moves')[id]?.moment ?? '')?.friend ? [{ id: 'joe', team: 'blue', role: 'player' as const }] : []),
    ].filter((each) => !without.includes(each.id)),
    attacks: { blue: ['right'], red: ['left'] },
    moves: moves ?? { blue: [id], red: [id] },
    ...(rules ? { rules: { ...usual, ...rules } } : {}),
    ...change,
  };
  const match = createMatch(setup);
  const { first, button, move } = arrange(match, setup, cfg('moves')[id]?.moment ?? '', { her: 'ann', ...where });
  const [ann] = match.state.players;
  const [ball] = match.state.balls;
  if (!ann || !ball) throw new Error('Nobody here');
  const events: MatchEvent[] = [];
  const step = (command: Partial<Command> = {}, others: Record<string, Command> = {}) => {
    const now = match.step({ ...others, ann: { ...STILL, ...command } });
    events.push(...now);
    return now;
  };
  for (const command of first) step(command);
  // Everybody has to have looked round once before a button knows what it would do.
  if (!first.length) step({ move });
  return {
    match, ann, ball, events, step, button, move,
    play: (time: number, command: Partial<Command> = {}) => Array.from({ length: seconds(time) }, () => step(command)).flat(),
    /** Down for three steps, and then only the stick. */
    press: (what: typeof button = button, stick = move) => [...Array.from({ length: 3 }, () => step({ move: stick, [what]: true })), step({ move: stick })].flat(),
  };
}
type Scene = ReturnType<typeof scene>;

/** Until a move is over, or a good while. */
const finish = (game: Scene, command: Partial<Command> = { move: game.move }) =>
  Array.from({ length: seconds(3) }, () => (game.ann.move ? game.step(command) : [])).flat();
const find = (game: Scene, id: string): PlayerState => {
  const player = game.match.state.players.find((each) => each.id === id);
  if (!player) throw new Error(`No ${id}`);
  return player;
};
const started = (events: readonly MatchEvent[]) => only(events, 'move').filter(({ stage }) => stage === 'start').map(({ move }) => move);

describe('every move', () => {
  it.each(EVERYBODY)('%s starts with the button that says so, and lets her go again', (id) => {
    const game = scene(id);
    expect(game.ann.can[game.button]).toBe(id);
    expect(started(game.press())).toEqual([id]);
    finish(game);
    expect(game.ann).toMatchObject({ move: null });
    expect(game.ann.action).not.toBe('move');
    game.play(0.5);
    const { x, z } = game.ann.position;
    game.play(0.5, { move: { x: x > 0 ? -1 : 1, z: 0 } });
    expect(Math.hypot(game.ann.position.x - x, game.ann.position.z - z)).toBeGreaterThan(1.5);
  });

  it.each(EVERYBODY)('%s is passed over by a team that does not have it', (id) => {
    const game = scene(id, { moves: { blue: [], red: [id] } });
    expect(game.ann.can).toEqual({});
    expect(types([...game.press(), ...game.play(1)])).not.toContain('move');
    expect(game.match.state.hype.blue).toBeUndefined();
  });

  it.each(EVERYBODY)('%s ends when the match does', (id) => {
    const game = scene(id, { rules: { draw: 'none', halves: 1, secondsPerHalf: 60 } });
    game.press();
    const { clock } = game.match.state;
    if (!clock) throw new Error('No clock');
    clock.seconds = 0.01;
    game.play(0.1);
    expect(game.match.state.players.filter(({ move }) => move)).toEqual([]);
  });

  it('is left out when nobody knows it, and the button does what it always did', () => {
    const game = scene('slam-dunk', { moves: { blue: ['moonwalk', 'constructor'], red: [] } });
    expect(game.ann.can).toEqual({});
    expect(types([...game.press(), ...game.play(1)])).toContain('throw');
  });
});

describe('Wall Run', () => {
  const near = { at: { out: 14, z: 3.2 - width / 2 } };

  it('gets the ball back that she played against the wall, and counts', () => {
    const game = scene('wall-run', near);
    const events = [...game.press(), ...finish(game)];
    expect(game.ball.holder).toBe('ann');
    expect(only(events, 'trick')).toMatchObject([{ move: 'wall-run', player: 'ann', team: 'blue', count: 1 }]);
  });

  it('works with run held down all the time', () => {
    const game = scene('wall-run', near);
    expect(started(game.play(1, { move: game.move, run: true }))).toEqual(['wall-run']);
    expect(game.ball.holder).toBe('ann');
  });

  it('lets go when she steers the other way', () => {
    const game = scene('wall-run', near);
    game.press();
    game.play(0.35, { move: { x: -1, z: 0 } });
    expect(game.ann.move).toBeNull();
  });

  it('is only for a wall, not for a pass to a friend', () => {
    const players = ['ann', 'cat'].map((id) => ({ id, team: 'blue', role: 'player' as const }));
    const game = practice({ players, moves: { blue: EVERYBODY } });
    withBall(game, 0, 1.5 - width / 2, 'right');
    Object.assign(game.match.state.players[1] ?? {}, { position: { x: 6, y: 0, z: 1.5 - width / 2 } });
    game.tap('pass', { x: 1, z: 0 });
    expect(game.ball.holder).toBeNull();
    expect(game.ann.can.run).toBeUndefined();
  });

  it('cannot fill the bar on the spot', () => {
    const game = practice({ moves: { blue: EVERYBODY } });
    withBall(game, 0, 1.6 - width / 2, 'back');
    for (let i = 0; i < 40; i++) game.play(0.125, { move: { x: 0, z: -0.2 }, pass: i % 2 === 0, run: true });
    expect(game.match.state.hype.blue?.full).toBeLessThan(0.3);
  });
});

describe('getting past somebody', () => {
  it.each(['rainbow-flick', 'dodge'])('%s brings her and the ball to the other side of them', (id) => {
    const game = scene(id);
    const bo = find(game, 'bo');
    const events = [...game.press(), ...finish(game)];
    expect(game.ball.holder).toBe('ann');
    expect(game.ann.position.x).toBeGreaterThan(bo.position.x);
    expect(only(events, 'trick')).toMatchObject([{ move: id }]);
  });

  it('puts a flick in her hands, ready to dunk', () => {
    const game = scene('rainbow-flick', { moves: { blue: EVERYBODY, red: [] }, at: { out: 6, z: 1 } });
    game.press();
    finish(game);
    expect(game.ball.held).toBe('hands');
    expect(game.ann.can.shoot).toBe('slam-dunk');
  });

  it('lets her head her own flick, and both count', () => {
    const game = scene('rainbow-flick', { moves: { blue: EVERYBODY, red: [] }, at: { out: 7, z: 1 } });
    const events = [...game.press(), ...game.play(0.25, { move: game.move })];
    expect(game.ann.can.shoot).toBe('header');
    events.push(...game.press('shoot'), ...finish(game));
    expect(only(events, 'trick').map(({ move, count }) => ({ move, count }))).toEqual([{ move: 'rainbow-flick', count: 1 }, { move: 'header', count: 2 }]);
  });

  it('is not cut short by pressing the button again and again', () => {
    const game = scene('dodge');
    const events = Array.from({ length: 30 }, (_, i) => game.step({ move: game.move, special: i % 4 < 2 })).flat();
    expect(only(events, 'trick')).toMatchObject([{ move: 'dodge' }]);
  });

  it('takes the ball round a keeper who stands in the way', () => {
    const game = scene('dodge', { them: 'lee', without: ['bo'], at: { out: 3, z: 0 } });
    const events = [...game.press(), ...finish(game)];
    expect(types(events)).not.toContain('catch');
    expect(only(events, 'trick')).toMatchObject([{ move: 'dodge' }]);
  });

  it('is nothing without somebody in front of her', () => {
    const game = practice({ moves: { blue: ['rainbow-flick', 'dodge'] } });
    withBall(game, 0, 0, 'right');
    expect(game.ann.can).toEqual({});
    game.tap('special');
    game.play(0.2);
    expect(game.ball.held).toBe('hands');
  });
});

describe('Slam It Back', () => {
  it('slams in her own throw that was going to miss', () => {
    const { press, play, events } = scene('slam-it-back', { without: ['lee'] });
    press();
    play(1.5);
    expect(only(events, 'hoop')).toMatchObject([{ player: 'ann', move: 'slam-it-back' }]);
  });

  it('does not get the ball at her feet as she takes off under it', () => {
    const { ann, ball, press, play, events } = scene('slam-it-back', { without: ['lee'], at: { out: 3.2, z: 0 } });
    // Coming back off the board towards her, low enough to run onto.
    Object.assign(ann.position, { x: ball.position.x - 0.5, z: ball.position.z });
    press();
    play(1.5);
    expect(types(events)).not.toContain('control');
    expect(only(events, 'hoop')).toHaveLength(1);
  });

  it('says nothing about a throw that goes in by itself', () => {
    const { ann, ball, match, step } = scene('slam-it-back', { without: ['lee'] });
    const [, right] = arenaShape(plainArena()).ends;
    if (!right) throw new Error('No hoop');
    const { hoop } = right;
    Object.assign(ball, { position: { x: hoop.x, y: hoop.y + 1.2, z: hoop.z }, velocity: { x: 0, y: 1, z: 0 } });
    for (let i = 0; i < 60 && ball.live; i++) {
      step();
      expect(ann.can.shoot).toBeUndefined();
    }
    expect(match.state.score.blue).toBeGreaterThan(0);
  });
});

describe('Give and Go', () => {
  const GIVES_BACK = { ...STILL, pass: true };
  it('counts when the friend has sent it back to her', () => {
    const { match, press, step, events, ann } = scene('give-and-go', { without: ['lee', 'bo'] });
    press();
    expect(only(events, 'trick')).toEqual([]);
    for (let i = 0; i < seconds(1.6) && ann.ball === null; i++) {
      const joe = match.state.players.find(({ id }) => id === 'joe');
      step({ move: { x: 1, z: 0 } }, joe && joe.ball !== null && match.state.asks.joe ? { joe: GIVES_BACK } : {});
    }
    expect(ann.ball).not.toBeNull();
    expect(only(events, 'trick')).toMatchObject([{ player: 'ann', move: 'give-and-go' }]);
    expect(match.state.asks).toEqual({});
  });

  it('is over after a while with a friend who keeps the ball', () => {
    const { match, press, play, events } = scene('give-and-go', { without: ['lee', 'bo'] });
    press();
    expect(match.state.asks).toEqual({ joe: 'ann' });
    play(cfg('tricks.giveAndGo.asksSeconds') + 0.1);
    expect(match.state.asks).toEqual({});
    expect(only(events, 'trick')).toEqual([]);
  });
});

describe('Fake Shot', () => {
  it('keeps the ball, runs off with it, and shoots only after Shoot was let go', () => {
    const { ann, play, events, move } = scene('fake-shot', { without: ['lee'] });
    const from = { ...ann.position };
    play(0.05, { move, shoot: true, run: true });
    play(0.6, { move, shoot: true });
    expect(types(events)).not.toContain('kick');
    expect(ann).toMatchObject({ ball: 0, charge: 0 });
    expect(Math.hypot(ann.position.x - from.x, ann.position.z - from.z)).toBeGreaterThan(1.5);
    play(0.3, { move });
    play(0.2, { move, shoot: true });
    expect(ann.charge).toBeGreaterThan(0);
  });
});

describe('Alley-oop', () => {
  it('is slammed in by the friend, and is the trick of who threw it', () => {
    const { press, play, events } = scene('alley-oop', { without: ['lee', 'bo'] });
    press();
    play(2);
    expect(only(events, 'hoop')).toMatchObject([{ player: 'joe', move: 'alley-dunk' }]);
    expect(only(events, 'trick')).toMatchObject([{ player: 'ann', move: 'alley-oop' }]);
  });

  it('needs a friend by the hoop', () => {
    const { ann, match, step } = scene('alley-oop', { without: ['lee', 'bo'] });
    const joe = match.state.players.find(({ id }) => id === 'joe');
    if (!joe) throw new Error('No Joe');
    joe.position.x = 0;
    step();
    expect(ann.can.pass).toBeUndefined();
  });
});

it('a sliding tackle wins the ball from further away than a plain one', () => {
  const game = scene('sliding-tackle');
  const bo = find(game, 'bo');
  const gap = Math.hypot(bo.position.x - game.ann.position.x, bo.position.z - game.ann.position.z);
  expect(gap).toBeGreaterThan(cfg('game.tackle.reach') + 0.5);
  const events = [...game.press(), ...finish(game)];
  expect(only(events, 'tackle')).toMatchObject([{ player: 'ann', from: 'bo' }]);
  expect(only(events, 'trick')).toMatchObject([{ move: 'sliding-tackle' }]);
});

describe('a shot out of a move', () => {
  /** How often it goes in past a computer keeper, and how often he has it. */
  function shots(id: string, level: Level, times: number) {
    const count = { in: 0, saved: 0 };
    for (let seed = 0; seed < times; seed++) {
      const game = scene(id, { seed, without: ['bo'], at: { out: 3 + (seed % 4) * 0.8, z: ((seed % 5) - 2) * 0.8 } });
      const bots = createBots({ ...setUp(plainArena(), seed), players: game.match.state.players, attacks: { blue: ['right'], red: ['left'] } }, { people: ['ann'], difficulty: level, seed });
      Object.assign(find(game, 'lee').position, { x: game.ann.position.x + 3 + (seed % 4) * 0.8 - 1, z: 0 });
      const events = Array.from({ length: seconds(1.6) }, (_, i) => game.step({ [game.button]: i < 3 }, bots.commands(game.match.state))).flat();
      if (events.some(({ type }) => type === 'goal' || type === 'hoop')) count.in++;
      else if (events.some(({ type }) => type === 'save' || type === 'catch')) count.saved++;
    }
    return count;
  }

  it.each(['header', 'bicycle-kick', 'slam-dunk'])('%s goes in often, and can be saved', (id) => {
    const { in: went, saved } = shots(id, 'medium', 60);
    expect(went).toBeGreaterThan(15);
    expect(saved).toBeGreaterThan(5);
  });

  it.each(SUPERS)('%s is as good as sure, on every level', (id) => {
    for (const level of levelIds().filter(isLevel)) expect(shots(id, level, 25).in).toBeGreaterThanOrEqual(24);
  });

  it('says which move it was', () => {
    const game = scene('slam-dunk', { without: ['bo', 'lee'] });
    game.press();
    expect(only(game.play(1.5), 'hoop')).toMatchObject([{ move: 'slam-dunk', player: 'ann', team: 'blue' }]);
  });

  it('is hers when she heads in what the keeper knocked away', () => {
    const game = scene('header', { without: ['bo', 'lee'] });
    game.ball.lastTouch = 'lee';
    game.press();
    expect([...only(game.play(1.5), 'goal'), ...only(game.events, 'hoop')]).toMatchObject([{ player: 'ann', team: 'blue', move: 'header' }]);
  });
});

describe('combo and Hype', () => {
  it('is worth more with every different move', () => {
    const hype = newHype();
    expect(['a', 'b', 'c', 'd', 'e'].map((id) => countMove(hype, id, 100).points)).toEqual([100, 200, 300, 400, 400]);
    expect(hype.count).toBe(5);
  });

  it('does not count the same move twice in a row, and gives little for it', () => {
    const hype = newHype();
    countMove(hype, 'a', 100);
    expect(countMove(hype, 'a', 100).points).toBe(25);
    expect(hype.count).toBe(1);
  });

  it('gives less for the same move each time, and in the end nothing, however long she waits in between', () => {
    const hype = newHype();
    const again = () => {
      forgetCombo(hype, cfg('tricks.combo.seconds') + 0.1);
      return countMove(hype, 'a', 100).points;
    };
    expect([again(), again(), again(), again(), again(), again()]).toEqual([100, 25, 13, 6, 0, 0]);
    // Something else is worth all of it, and so is the first one after that.
    expect(countMove(hype, 'b', 100).points).toBeGreaterThanOrEqual(100);
    expect(countMove(hype, 'a', 100).points).toBeGreaterThanOrEqual(100);
  });

  it('is fresh again after a shot, but a shot is no other move for the combo', () => {
    const hype = newHype();
    countMove(hype, 'a', 100);
    countMove(hype, 'a', 100);
    afterShot(hype);
    expect(countMove(hype, 'a', 100).points).toBe(100);
    expect(hype.count).toBe(1);
  });

  it('is forgotten after a while, but the bar stays', () => {
    const hype = newHype();
    countMove(hype, 'a', 100);
    const { full } = hype;
    forgetCombo(hype, cfg('tricks.combo.seconds') + 0.1);
    expect(hype).toMatchObject({ full, count: 0, left: 0 });
    expect(full).toBeGreaterThan(0);
  });

  it('says once that the bar is full, and it stays full', () => {
    const hype = newHype();
    const said = ['a', 'b', 'c', 'd', 'e'].map((id) => countMove(hype, id, 200).isNowFull);
    expect(said.filter(Boolean)).toHaveLength(1);
    expect(hype.full).toBe(1);
  });

  it('belongs to each team', () => {
    const game = scene('dodge', { moves: { blue: ['dodge', 'mega-dunk'], red: ['dodge', 'mega-dunk'] } });
    game.press();
    finish(game);
    expect(game.match.state.hype.blue?.full).toBeGreaterThan(0);
    expect(game.match.state.hype.red?.full).toBe(0);
  });

  it('promises no super to a team that has none', () => {
    const game = scene('dodge', { moves: { blue: ['dodge'], red: [] } });
    Object.assign(game.match.state.hype.blue ?? {}, { full: 0.99 });
    game.press();
    finish(game);
    expect(types(game.events)).toContain('trick');
    expect(types(game.events)).not.toContain('hype-full');
    // With one it would be full now.
    const rich = scene('dodge', { moves: { blue: ['dodge', 'rocket-kick'], red: [] } });
    Object.assign(rich.match.state.hype.blue ?? {}, { full: 0.99 });
    rich.press();
    finish(rich);
    expect(types(rich.events)).toContain('hype-full');
  });

  it('says only what works with the supers that she has', () => {
    const said = (supers: string[]) => (['feet', 'hands', undefined] as const).map((held) => superTip(supers, held));
    expect(said(['mega-dunk'])).toEqual(['To the hoop!', 'To the hoop!', 'Get the ball!']);
    expect(said(['rocket-kick'])).toEqual(['', 'Put it down!', 'Get the ball!']);
    expect(said(['mega-dunk', 'rocket-kick'])).toEqual(['', 'To the hoop!', 'Get the ball!']);
  });

  it.each(SUPERS)('is all used up by %s, which has to be earned', (id) => {
    const game = scene(id);
    game.press();
    expect(game.match.state.hype.blue?.full).toBe(0);
    finish(game);
    expect(types(game.events)).not.toContain('trick');
    const poor = scene(id);
    Object.assign(poor.match.state.hype.blue ?? {}, { full: 0.99 });
    poor.step();
    expect(poor.ann.can.special).toBeUndefined();
  });
});

describe('in a match', () => {
  const [arena] = savedArenas();
  if (!arena) throw new Error('There is no arena to play in');

  it('does what the button said, whoever presses whatever', { timeout: 60_000 }, () => {
    const setup = setUp(arena, 8, 2, { secondsPerHalf: 90 });
    const match = createMatch(setup);
    const bots = createBots(setup, { people: [], difficulty: 'medium', seed: 6 });
    const random = createRandom(5);
    const [asSaid, other]: [string[], string[]] = [[], []];
    let sticks: Record<string, Command> = {};
    for (let i = 0; i < 9000 && match.state.clock?.phase !== 'over'; i++) {
      const said = Object.fromEntries(match.state.players.map(({ id, can }) => [id, { ...can }]));
      const theirs = bots.commands(match.state);
      // The stick stays as it was in the step that said it.
      if (i % 5 === 0) sticks = theirs;
      const press = () => i % 5 === 3 && random() < 0.35;
      const commands = Object.fromEntries(setup.players.map(({ id }) =>
        [id, { move: sticks[id]?.move ?? STILL.move, pass: press(), shoot: press(), special: press(), run: press() }]));
      for (const event of match.step(commands)) {
        if (event.type !== 'move' || event.stage !== 'start') continue;
        const button = momentCalled(cfg('moves')[event.move]?.moment ?? '')?.button;
        const can = button && said[event.player]?.[button];
        // Pressed a moment too early, a button waits for its move. Then nothing was said yet.
        if (can) (can === event.move ? asSaid : other).push(event.move);
      }
    }
    expect(asSaid.length).toBeGreaterThan(15);
    expect(new Set(asSaid).size).toBeGreaterThan(4);
    expect(other).toEqual([]);
  });

  it.each([31, 32, 33])('leaves nobody in a move, in a wall or in the air (%i)', { timeout: 60_000 }, (seed) => {
    const setup = setUp(arena, seed, 3, { secondsPerHalf: 60 });
    const since: Record<string, number> = {};
    let longest = 0;
    let furthest = -Infinity;
    const { problems } = playMatch(setup, 'hard', 'clumsy', (state, events) => {
      for (const event of events) if (event.type === 'move' && event.stage === 'start') since[event.player] = state.tick;
      for (const { id, move, position } of state.players) {
        if (move) longest = Math.max(longest, state.tick - (since[id] ?? 0));
        furthest = Math.max(furthest, Math.abs(position.z) - arena.pitch.width / 2, position.y - 4);
      }
    });
    expect(problems).toEqual([]);
    expect(longest).toBeLessThanOrEqual(seconds(cfg('tricks.longestSeconds')) + 1);
    expect(furthest).toBeLessThan(0);
  });

  it('plays a saved one again just as it was, and shows the moves in it', { timeout: 60_000 }, () => {
    const recipe = recipeFor(arena, 44, 3, 60);
    const seen: Record<number, (string | null)[]> = {};
    const { game } = playAndKeep(recipe);
    expect(only(game.parts.flatMap(({ events }) => events), 'move').length).toBeGreaterThan(5);
    expect(replay(game)).toEqual({ result: 'same' });
    const { stateAt, last } = createPlayback(game);
    for (let step = 0; step < last; step += 6) seen[step] = stateAt(step).players.map(({ move }) => move?.id ?? null);
    expect(new Set(Object.values(seen).flat()).size).toBeGreaterThan(2);
  });

  it('has no moves and no Hype when nobody was given any', () => {
    const setup = withoutMoves(setUp(arena, 12, 2, { secondsPerHalf: 20 }));
    playMatch(setup, 'medium', 'clumsy', ({ players, hype }, events) => {
      expect(types(events)).not.toContain('move');
      expect(players.map(({ move, can }) => ({ move, can }))).toEqual(players.map(() => ({ move: null, can: {} })));
      expect(hype).toEqual({});
    });
  });
});
