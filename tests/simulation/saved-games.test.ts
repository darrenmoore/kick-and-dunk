import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { commandsIn, createCommandRuns } from '../../src/game/saved/commands.ts';
import { createPlayback } from '../../src/game/saved/playback.ts';
import { replay } from '../../src/game/saved/replay.ts';
import { createRuns, createWholeNumbers, numbersIn, wordsIn } from '../../src/game/saved/runs.ts';
import { isSavedGame, withParts } from '../../src/game/saved/saved_game.ts';
import { PLAYED_BY, settingsSince } from '../../src/game/saved/settings_kept.ts';
import { startMatch } from '../../src/game/start_match.ts';
import type { Command, MatchState } from '../../src/simulation/types.ts';
import { createClumsy } from './clumsy.ts';
import { playAndKeep, recipeFor } from './saved.ts';

afterEach(resetCfg);
// Whole matches, and the computer may have more to do than this.
vi.setConfig({ testTimeout: 30_000 });

const [arena] = savedArenas();
if (!arena) throw new Error('There is no arena to play in');

/** A stick is never quite the same twice, so this is the most there can be to keep. */
const wobblyStick = (press: (state: MatchState) => Command) => (state: MatchState): Command => ({
  ...press(state), move: { x: Math.sin(state.tick / 40) / 1.1, z: Math.cos(state.tick / 33) / 1.3 },
});

describe('playing a saved game again', () => {
  it.each([1, 2, 5])('gives the same match, with %i a side', (side) => {
    const { game } = playAndKeep(recipeFor(arena, 40 + side, side));
    expect(isSavedGame(game)).toBe(true);
    expect(game.parts.length).toBeGreaterThan(3);
    expect(game.parts.flatMap(({ events }) => events).length).toBeGreaterThan(50);
    expect(replay(game)).toEqual({ result: 'same' });
  });

  it('gives the same match with a stick', () => {
    const recipe = recipeFor(arena, 9);
    const press = wobblyStick(createClumsy(recipe.setup, recipe.people[0] ?? '', 3));
    expect(replay(playAndKeep(recipe, { press }).game)).toEqual({ result: 'same' });
  });

  it('gives the same match with a style and quiet help, and says how much help there was', () => {
    const { setup, people, computer } = recipeFor(arena, 21);
    const [her = ''] = people;
    // So that there is more help at every kick-off, whoever is ahead.
    setCfg('difficulty.assist.behind', { from: -20, full: -10, help: 0.25 });
    const { game, state } = playAndKeep({
      setup: { ...setup, assist: { help: { [her]: 0.3 }, sharper: 0 } }, people, computer: { seed: 1, ...computer, difficulty: 'hard', style: 'japan' },
    });
    resetCfg();
    expect(replay(game)).toEqual({ result: 'same' });
    expect(state.help[her]).not.toBe(0.3);
    const { help, sharper } = createPlayback(game).stateAt(state.tick);
    expect({ help, sharper }).toEqual({ help: state.help, sharper: state.sharper });
  });

  it('uses the settings of then, also those that were changed in the middle', () => {
    setCfg('game.player.runSpeed', 7.5);
    const { game } = playAndKeep(recipeFor(arena, 5), { beforeStep: (step) => step === 700 && setCfg('game.ball.bounce', 0.9) });
    resetCfg();
    expect(game.parts.flatMap(({ changes = [] }) => changes)).toEqual([{ step: 700, path: 'game.ball.bounce', value: 0.9 }]);
    expect(replay(game)).toEqual({ result: 'same' });
  });

  it('says which settings are not as they were, and can play with those of now to try a change', () => {
    const now = cfg('game.player.runSpeed');
    setCfg('game.player.runSpeed', 7.5);
    const { game } = playAndKeep(recipeFor(arena, 5));
    resetCfg();
    expect(settingsSince(game.start.settings)).toEqual([{ path: 'game.player.runSpeed', then: 7.5, now }]);
    expect(replay(game)).toEqual({ result: 'same' });
    expect(replay(game, { settings: 'now' })).toMatchObject({ result: 'different' });
    setCfg('game.player.runSpeed', 7.5);
    expect(settingsSince(game.start.settings)).toEqual([]);
    expect(replay(game, { settings: 'now' })).toEqual({ result: 'same' });
  });

  it('tells of settings that are new or gone, and not of those that only change how it looks', () => {
    const { game } = playAndKeep(recipeFor(arena, 5), { longest: 60 });
    const { ball, ...others } = game.start.settings.game as Record<string, unknown>;
    const settings = { ...game.start.settings, game: { ...others, moon: 3, cues: { old: 1 } } };
    expect(settingsSince(settings)).toEqual([{ path: 'game.moon', then: 3, now: undefined }, { path: 'game.ball', then: undefined, now: ball }]);
  });

  it('says from when it is different, if the game plays differently now', () => {
    const { game } = playAndKeep(recipeFor(arena, 5));
    const part = game.parts[2];
    if (!part) throw new Error('Too short');
    const forgotten = { ...part, commands: {} };
    const played = replay({ ...game, parts: game.parts.map((each) => (each === part ? forgotten : each)) });
    expect(played).toMatchObject({ result: 'different' });
    expect('step' in played && played.step).toBeGreaterThanOrEqual(part.from);
  });

  it('is not possible without the beginning', () => {
    const { game } = playAndKeep(recipeFor(arena, 5));
    expect(replay({ ...game, parts: game.parts.slice(1) })).toEqual({ result: 'no-beginning' });
  });
});

it('changes nothing about the match that is kept', () => {
  const recipe = recipeFor(arena, 12);
  const { state } = playAndKeep(recipe);
  const { match, others } = startMatch(recipe);
  const press = createClumsy(recipe.setup, recipe.people[0] ?? '', recipe.setup.seed + 7);
  while (match.state.clock?.phase !== 'over') match.step({ ...others(match.state), [recipe.people[0] ?? '']: press(match.state) });
  expect(JSON.stringify(state)).toBe(JSON.stringify(match.state));
});

it('keeps every setting that a match reads', () => {
  const code = readdirSync('src/simulation', { recursive: true, encoding: 'utf8' })
    // The match does not know about excitement: a test there says so.
    .filter((file) => file.endsWith('.ts') && !file.startsWith('excitement')).map((file) => readFileSync(`src/simulation/${file}`, 'utf8')).join('\n');
  const read = [...code.matchAll(/cfg\(\s*['"`]([\w.]+)/g)].map(([, path = '']) => path);
  expect(read.length).toBeGreaterThan(20);
  const looks = ['game.cues', 'game.tuning', 'game.settings', 'game.pixelRatio', 'game.light'];
  expect(read.filter((path) => !PLAYED_BY.some((kept) => `${path}.`.startsWith(`${kept}.`)) || looks.some((only) => path.startsWith(only)))).toEqual([]);
});

describe('writing it down short', () => {
  it('gives back the same words and whole numbers', () => {
    const words = ['run', 'run', 'run', 'kick', 'run', '-0', '-0'];
    const runs = createRuns();
    for (const word of words) runs.add(word);
    expect(runs.text()).toBe('run*3 kick run -0*2');
    expect(wordsIn(runs.text())).toEqual(words);
    expect(wordsIn(createRuns().text())).toEqual([]);

    const numbers = [500, 510, 520, 530, -4, -4, -4, 0];
    const whole = createWholeNumbers();
    for (const number of numbers) whole.add(number);
    expect(numbersIn(whole.text())).toEqual(numbers);
  });

  it('gives back exactly the same commands, with buttons nobody has thought of yet', () => {
    const steps = [
      { move: { x: 0.1 + 0.2, z: -0 }, pass: false, dodge: true },
      { move: { x: 1 / 3, z: -Math.SQRT1_2 }, pass: true, dodge: true },
      undefined,
      { move: { x: 1e-17, z: 0 }, pass: true, dodge: false, trick: { spin: true } },
    ] as unknown as Command[];
    const runs = createCommandRuns();
    for (const step of steps) runs.add(step);
    const back = commandsIn(JSON.parse(JSON.stringify(runs.pack())));
    expect(back).toEqual(steps);
    expect(Object.is(back[0]?.move.z, -0)).toBe(true);
  });

  it('keeps a whole match with a stick, five a side, in less than a megabyte', () => {
    const recipe = recipeFor(arena, 9, 5, 40);
    const press = wobblyStick(createClumsy(recipe.setup, recipe.people[0] ?? '', 3));
    const { game } = playAndKeep(recipe, { press });
    const { start, parts } = game;
    // Three minutes, and one of kick-offs and celebrating.
    const share = (4 * 60 * 60) / (parts.at(-1)?.to ?? 0);
    expect(JSON.stringify(start).length + JSON.stringify(parts).length * share).toBeLessThan(1_000_000);
  });
});

describe('the track', () => {
  it.each([21, 22, 23, 24])('has everybody and the ball within a few centimetres at every moment it keeps, and close to it in between (%i)', (seed) => {
    const seen: MatchState[] = [];
    const recipe = recipeFor(arena, seed);
    const press = createClumsy(recipe.setup, recipe.people[0] ?? '', 3);
    const { game } = playAndKeep(recipe, { press: (state) => (seen.push(structuredClone(state)), press(state)) });
    const { stateAt } = createPlayback(game);
    let furthest = 0;
    let between = 0;
    let fastest = cfg('game.player.sprintSpeed');
    for (const real of seen) {
      const drawn = stateAt(real.tick);
      expect(drawn.score).toEqual(real.score);
      real.players.forEach(({ position, velocity }, i) => {
        // A boost pad is faster than running.
        fastest = Math.max(fastest, Math.hypot(velocity.x, velocity.z));
        const at = drawn.players[i]?.position ?? { x: NaN, z: NaN };
        const off = Math.hypot(at.x - position.x, at.z - position.z);
        between = Math.max(between, off);
        if (real.tick % 6 === 0) furthest = Math.max(furthest, off);
      });
      if (real.tick % 6) continue;
      const [ball, shown] = [real.balls[0], drawn.balls[0]];
      expect(Math.hypot((shown?.position.x ?? NaN) - (ball?.position.x ?? 0), (shown?.position.z ?? NaN) - (ball?.position.z ?? 0))).toBeLessThan(0.02);
      expect(shown).toMatchObject({ held: ball?.held, holder: ball?.holder });
      expect(drawn.players.map(({ action, ball: has }) => ({ action, has }))).toEqual(real.players.map(({ action, ball: has }) => ({ action, has })));
    }
    expect(furthest).toBeLessThan(0.02);
    // The most is just before everybody is put back for a kick-off: up to five steps of running that no moment has kept.
    expect(between).toBeLessThan((5 / 60) * fastest + 0.02);
  });

  it('still says where everybody was when only the end of a long practice is kept', () => {
    const { game } = playAndKeep(recipeFor(arena, 21));
    const whole = createPlayback(game);
    const late = createPlayback({ ...game, parts: game.parts.slice(3) });
    expect(late.first).toBeGreaterThan(1700);
    for (let step = late.first; step <= late.last; step += 50) expect(late.stateAt(step).score).toEqual(whole.stateAt(step).score);
    expect(late.stateAt(late.last).players).toEqual(whole.stateAt(whole.last).players);
  });
});

it('puts parts on the end once, in order, and lets go of the oldest', () => {
  const { game } = playAndKeep(recipeFor(arena, 3));
  const [one, two, three] = game.parts;
  if (!one || !two || !three) throw new Error('Too short');
  const empty = { ...game, parts: [] };
  const twice = withParts(withParts(empty, [one, two]), [one, two, three]);
  expect(twice.parts.map(({ from }) => from)).toEqual([1, 601, 1201]);
  const short = { ...empty, start: { ...game.start, keepSteps: 900 } };
  expect(withParts(withParts(short, [one, two]), [three]).parts.map(({ from }) => from)).toEqual([601, 1201]);
});
