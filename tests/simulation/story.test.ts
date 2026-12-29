import { beforeEach, describe, expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { createRecorder } from '../../src/game/saved/recorder.ts';
import type { SavedGame } from '../../src/game/saved/saved_game.ts';
import { type Entry, storyOf } from '../../src/game/saved/story.ts';
import { closeUp, entryWords, namesOf, placeOf, shotWords, wayOf } from '../../src/game/saved/words.ts';
import type { MatchSetup } from '../../src/simulation/types.ts';
import { plainArena, put, sureShots, versus, withBall } from './practice.ts';

const arena = plainArena();
const line = arena.pitch.length / 2;
const UP = { x: 0, z: -1 };

/** Ann against Bo and his keeper Lee, all kept from the first step. */
function kept() {
  const game = versus();
  const { match } = game;
  const setup: MatchSetup = {
    arena, seed: 1, points: { goal: 1, hoop: 2, longHoop: 3 },
    players: match.state.players.map(({ id, team, role }) => ({ id, team, role })),
    attacks: { blue: ['right'], red: ['left'] },
  };
  const stepsPerSecond = cfg('game.simulation.stepsPerSecond');
  const recorder = createRecorder(match.state, { people: ['ann'], stepsPerSecond });
  const { step } = match;
  match.step = (commands) => {
    const events = step(commands);
    recorder.step(commands, events);
    return events;
  };
  const read = () => {
    const part = recorder.cut()?.();
    if (!part) throw new Error('Nothing was played');
    const saved = { start: { recipe: { setup, people: ['ann'] }, stepsPerSecond }, parts: [part] };
    return storyOf(JSON.parse(JSON.stringify(saved)) as SavedGame);
  };
  return { ...game, read };
}
type Kept = ReturnType<typeof kept>;

/** The owner's own trick: at the bottom right, hold up and shoot. Lee stands where he is told. */
function cornerShot(game: Kept, leeAt = { x: line - 1, z: -1.2 }, held = 0.4) {
  Object.assign(game.lee.position, { ...leeAt, y: 0 });
  withBall(game, line - 4, 3.6, 'back');
  game.play(held, { shoot: true });
  game.play(0.1, { move: UP });
  game.play(3);
}

const only = <K extends Entry['kind']>(entries: readonly Entry[], kind: K) => entries.filter((entry): entry is Entry & { kind: K } => entry.kind === kind);

describe('the story of a match', () => {
  beforeEach(sureShots);

  it('says where a goal was shot from, with which stick, how hard, and where the keeper stood', () => {
    const game = kept();
    cornerShot(game, { x: 0, z: -5 });
    const { entries } = game.read();
    const [goal] = only(entries, 'score');
    expect(goal).toMatchObject({ into: 'goal', team: 'blue', player: 'ann', points: 1, ownGoal: false, score: { blue: 1, red: 0 } });
    expect(goal?.shot).toMatchObject({ how: 'shot', player: 'ann', side: 'right', stick: 'up', keeper: { player: 'lee' } });
    expect(goal?.shot?.place).toBe('bottom right');
    expect(goal?.shot?.fromLine).toBeCloseTo(4, 0);
    expect(goal?.shot?.charge).toBeCloseTo(0.4 / cfg('game.ball.shotChargeSeconds'), 1);
    expect(goal?.shot?.keeper?.fromMiddle).toBeCloseTo(-5, 0);
    expect(goal?.shot?.keeper?.fromLine).toBeCloseTo(line, 0);
  });

  it('finds the way of scoring that is used again and again, and counts shots by place', () => {
    const game = kept();
    for (let i = 0; i < 3; i++) cornerShot(game, { x: 0, z: -5 });
    withBall(game, line - 3, 0, 'right');
    game.tap('shoot');
    game.play(3);
    const { totals } = game.read();
    const ann = totals.find(({ player }) => player === 'ann');
    expect(ann).toMatchObject({ isPerson: true, goals: 4, points: 4 });
    expect(ann?.habits).toEqual([{ way: 'shot upwards from the bottom right', times: 3, powerful: 0 }]);
    expect(ann?.shots).toEqual({ 'bottom right': { taken: 3, scored: 3 }, right: { taken: 1, scored: 1 } });
    expect(ann?.pressed).toEqual({ shoot: 4 });
  });

  it('shows whether charging longer is what makes shots go in', () => {
    const full = cfg('game.ball.shotChargeSeconds');
    const game = kept();
    for (const held of [full * 1.2, full * 0.8, full / 2]) cornerShot(game, { x: 0, z: -5 }, held);
    game.lee.position = { x: line - 0.6, y: 0, z: 0 };
    withBall(game, line - 6, 0, 'right');
    game.tap('shoot');
    game.play(3);
    const ann = game.read().totals.find(({ player }) => player === 'ann');
    expect(ann?.charges).toEqual({ 'a tap': { taken: 1, scored: 0 }, '40 to 70%': { taken: 1, scored: 1 }, '70 to 100%': { taken: 2, scored: 2 } });
    expect(Object.keys(ann?.charges ?? {})).toEqual(['a tap', '40 to 70%', '70 to 100%']);
    expect(ann?.habits).toEqual([{ way: 'shot upwards from the bottom right', times: 3, powerful: 2 }]);
  });

  it('counts passes with nobody there, and tells who took the ball', () => {
    const game = kept();
    withBall(game, 0, 0, 'right');
    game.kim.position = { x: -8, y: 0, z: 0 };
    game.bo.position = { x: 0, y: 0, z: -6 };
    game.tap('pass');
    game.play(0.5);
    game.tap('pass');
    game.play(0.5);
    game.bo.position = { x: game.ann.position.x + 1.5, y: 0, z: 0 };
    game.bo.facing = -Math.PI / 2;
    game.all(0.4, { bo: { pass: true } });
    const { entries, totals } = game.read();
    expect(totals.find(({ player }) => player === 'ann')).toMatchObject({ nobodyThere: 2, passes: 0, pressed: { pass: 2 }, lost: { tackled: 1 } });
    expect(only(entries, 'lost')).toMatchObject([{ player: 'ann', to: 'bo', how: 'tackled', place: 'middle' }]);
  });

  it('tells a save and whose shot it was, and counts the ball as lost with it', () => {
    const game = kept();
    game.lee.position = { x: line - 0.6, y: 0, z: 0 };
    withBall(game, line - 6, 0, 'right');
    game.play(0.05, { shoot: true });
    game.play(1);
    const { entries, totals } = game.read();
    expect(only(entries, 'save')).toMatchObject([{ player: 'lee', shot: { player: 'ann', how: 'shot', stick: null, facing: 'right' } }]);
    // Told once: the save says it.
    expect(only(entries, 'lost')).toEqual([]);
    expect(totals.find(({ player }) => player === 'ann')).toMatchObject({ lost: { 'they got the shot': 1 } });
    expect(totals.find(({ player }) => player === 'lee')).toMatchObject({ saves: 1, isPerson: false });
  });

  it('knows a goal that was run in, and one into the wrong end', () => {
    const run = kept();
    run.lee.position = { x: 0, y: 0, z: -5 };
    withBall(run, line - 1.5, 0, 'right');
    run.play(1, { move: { x: 1, z: 0 } });
    expect(only(run.read().entries, 'score')).toMatchObject([{ player: 'ann', shot: { how: 'run', stick: 'right' } }]);

    const wrong = kept();
    wrong.kim.position = { x: 0, y: 0, z: -5 };
    withBall(wrong, -line + 1.5, 0, 'left');
    wrong.play(1, { move: { x: -1, z: 0 } });
    const { entries, totals } = wrong.read();
    expect(only(entries, 'score')).toMatchObject([{ player: 'ann', team: 'red', ownGoal: true }]);
    expect(totals.find(({ player }) => player === 'ann')).toMatchObject({ goals: 0 });
  });

  it('can all be put into words', () => {
    const game = kept();
    cornerShot(game, { x: 0, z: -5 });
    const story = game.read();
    const name = namesOf([{ id: 'ann', name: 'Ann' }]);
    const [goal] = only(story.entries, 'score');
    if (!goal?.shot) throw new Error('No goal');
    expect(entryWords(goal, name)).toBe('GOAL for blue by Ann, 1 point. Now blue 1, red 0');
    expect(shotWords(goal.shot, name).join('\n')).toMatch(/^Shot from the bottom right: [34]\.\d m from the goal line, \d\.\d m below the middle\nStick held up, charged \d\d%\nKeeper lee was /);
    const near = closeUp(story, ['ann'], goal.step, name).join('\n');
    expect(near).toContain('* goal: ');
    expect(near).toContain('> Ann holds shoot\n');
    expect(near).toContain('> Ann holds up\n');
  });
});

it('names places and ways as they look on the screen', () => {
  const pitch = { length: 18, width: 12, corner: 2 };
  expect([{ x: 8, z: 5 }, { x: 0, z: -5 }, { x: -8, z: 0 }, { x: 0, z: 0 }].map((at) => placeOf(at, pitch))).toEqual(['bottom right', 'top', 'left', 'middle']);
  expect([wayOf(0, -1), wayOf(1, 0), wayOf(-0.7, 0.7), wayOf(0, 1), wayOf(0, 0)]).toEqual(['up', 'right', 'down and left', 'down', null]);
});
