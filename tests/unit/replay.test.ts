import { PerspectiveCamera } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import type { Input } from '../../src/game/input/input.ts';
import { createReel, isGreat, paceAt, type Score } from '../../src/game/replay/reel.ts';
import { type Again, createReplay } from '../../src/game/replay/replay.ts';
import type { Settings } from '../../src/game/settings.ts';
import { createBots } from '../../src/simulation/ai/bot.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { MatchEvent, MatchState } from '../../src/simulation/types.ts';
import { setUp } from '../simulation/bots.ts';
import { plainArena } from '../simulation/practice.ts';

const arena = plainArena();
const FRAME = 1 / 60;
const second = cfg('game.simulation.stepsPerSecond');
const place = { x: 9, y: 0.5, z: 0 };
const goal = (more: Partial<Score> = {}): Score => ({ type: 'goal', side: 'right', team: 'blue', player: 'blue-1', points: 1, long: false, ball: 0, at: place, ...more });
const kick = (x: number, more = {}) => ({ type: 'kick' as const, player: 'blue-1', ball: 0, strength: 1, at: { x, y: 0.2, z: 0 }, ...more });

let time = 1000;
let page: EventTarget;
let pressedAt = -Infinity;
let fresh = 0;

beforeEach(() => {
  page = new EventTarget();
  [time, pressedAt, fresh] = [1000, -Infinity, 0];
  vi.stubGlobal('window', page).stubGlobal('Element', class {});
  vi.stubGlobal('document', { createElement: () => ({ style: {}, dataset: {}, append() {}, setAttribute() {} }), documentElement: { dataset: {} } });
  vi.spyOn(performance, 'now').mockImplementation(() => time);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resetCfg();
});

describe('what is worth seeing again', () => {
  const far = { event: kick(-1), seconds: 0.6 };
  it.each([
    ['a super', goal({ move: 'rocket-kick' }), undefined, true],
    ['a slam dunk', goal({ type: 'hoop', move: 'slam-dunk' }), undefined, true],
    ['a hoop from far away', goal({ type: 'hoop', long: true, move: 'jump-shot' }), undefined, true],
    ['a hard shot from the other half', goal(), far, true],
    ['a jump shot, which she does all the time', goal({ type: 'hoop', move: 'jump-shot' }), undefined, false],
    ['a goal from close by', goal(), { event: kick(5), seconds: 0.2 }, false],
    ['a ball that rolled all the way', goal(), { ...far, seconds: 5 }, false],
    ['one that somebody else touched last', goal({ player: 'blue-2' }), far, false],
  ] as const)('%s', (_what, score, sent, is) => {
    expect(isGreat(score, sent)).toBe(is);
  });
});

/** Steps of a match in which only what a test says happens. */
function plays(reel: ReturnType<typeof createReel>) {
  const { state } = createMatch(setUp(arena, 1));
  return (seconds: number, ...events: MatchEvent[]) => {
    for (let i = 0; i < Math.round(seconds * second); i++) {
      reel.step(structuredClone(state), i === 0 ? events : []);
      state.tick++;
    }
  };
}

describe('the last seconds', () => {
  it('begin just before she did it and end a moment after it went in', () => {
    const reel = createReel({ ours: ['blue'] });
    const go = plays(reel);
    go(10);
    go(0.7, kick(-3));
    go(2.6, goal());
    const scene = reel.take(true);
    const { leadSeconds, afterSeconds } = cfg('camera.replay');
    expect(scene?.at).toBeCloseTo((0.7 + leadSeconds) * second, -1);
    expect((scene?.steps.length ?? 0) - (scene?.at ?? 0)).toBeCloseTo(afterSeconds * second, -1);
    expect(reel.take(true), 'only once').toBeUndefined();
  });

  it('never go back past the kick-off, when everybody was put in place', () => {
    const reel = createReel({ ours: ['blue'] });
    const go = plays(reel);
    go(3);
    go(0.5, { type: 'whistle', why: 'kick-off' });
    go(2.6, goal({ move: 'rocket-kick' }));
    expect(reel.take(true)?.at).toBeLessThan(0.5 * second);
  });

  it('are not for the others, nor for an own goal', () => {
    const reel = createReel({ ours: ['blue'] });
    const go = plays(reel);
    go(3);
    go(2.6, goal({ team: 'red', player: 'red-1', move: 'rocket-kick' }));
    expect(reel.take(true)).toBeUndefined();
    go(3, goal({ player: 'red-1', move: 'rocket-kick' }));
    expect(reel.take(true)).toBeUndefined();
  });

  it('are shown a few times in a match, with a rest in between', () => {
    const reel = createReel({ ours: ['blue'] });
    const go = plays(reel);
    const { mostInMatch, restSeconds } = cfg('camera.replay');
    const again = (rest: number) => {
      go(2.6, goal({ move: 'rocket-kick' }));
      const found = reel.take(true) !== undefined;
      go(rest);
      return found;
    };
    expect(again(5)).toBe(true);
    expect(again(restSeconds), 'too soon').toBe(false);
    for (let i = 1; i < mostInMatch; i++) expect(again(restSeconds)).toBe(true);
    expect(again(0), 'enough for one match').toBe(false);
  });
});

/** A whole match by the computer, drawn as play.ts does it. Every score may be seen again, so that there are some. */
function match({ calm = false, view = 'follow', on = true, each = (_: { again: Again | undefined; isOn: boolean; state: MatchState }) => {} } = {}) {
  if (on) for (const [path, value] of [['mostInMatch', 99], ['restSeconds', 0], ['longGoal', 0], ['longGoalSeconds', 99], ['movePoints', 0]] as const) setCfg(`camera.replay.${path}`, value);
  const setup = setUp(arena, 5, 2, { halves: 1, secondsPerHalf: 40, draw: 'golden-goal' });
  const running = createMatch(setup);
  const { state } = running;
  const bots = createBots(setup, { people: [], difficulty: 'hard', seed: 3 });
  const chosen = { calm, view };
  const cuts: boolean[] = [];
  const shown: MatchEvent[] = [];
  const picture = { dataset: {} as Record<string, string> };
  const replay = createReplay({
    arena, ours: ['blue', 'red'], camera: new PerspectiveCamera(50, 16 / 9), picture: picture as unknown as HTMLElement,
    input: { pressedAt: () => pressedAt, startFresh: () => void fresh++ } as unknown as Input,
    settings: () => chosen as unknown as Settings,
    onCut: (isReplay) => void cuts.push(isReplay), onEvent: (event) => void shown.push(event), onNet() {},
  });
  let held = 0;
  let longest = 0;
  while (state.clock?.phase !== 'over') {
    time += FRAME * 1000;
    if (!replay.isOn && !(on && replay.begins(state))) {
      const before = structuredClone(state);
      replay.step(before, running.step(bots.commands(state)));
      held = 0;
    } else longest = Math.max(longest, held += FRAME);
    each({ again: replay.show(FRAME), isOn: replay.isOn, state });
  }
  return { state, cuts, shown, longest, isOn: replay.isOn };
}

describe('while it is on', () => {
  it('nothing about the match changes, and all of it is over in about four seconds, also for the last goal', () => {
    const alone = match({ on: false });
    let scoredAt = { tick: 0, score: '' };
    const { state, cuts, shown, longest, isOn } = match({ each: ({ isOn, state: { tick, score } }) => {
      if (isOn && scoredAt.tick) expect({ tick, score: JSON.stringify(score) }).toEqual(scoredAt);
      scoredAt = isOn ? { tick, score: JSON.stringify(score) } : { tick: 0, score: '' };
    } });
    const scores = Object.values(state.score).reduce((sum, points) => sum + points, 0);
    expect(scores).toBeGreaterThan(0);
    expect(cuts.length, 'there and back').toBeGreaterThan(1);
    expect(cuts.filter(Boolean).length * 2).toBe(cuts.length);
    expect(shown.some(({ type }) => type === 'goal' || type === 'hoop'), 'a score counts once').toBe(false);
    expect(longest).toBeGreaterThan(2);
    expect(longest).toBeLessThan(4.3);
    expect(isOn).toBe(false);
    expect(state).toEqual(alone.state);
  }, 60_000);

  it.each([['a calmer picture', { calm: true }], ['Whole pitch', { view: 'whole' }]] as const)('there is none in %s', (_what, how) => {
    expect(match(how).cuts).toEqual([]);
  }, 60_000);

  it('any press ends it at once and never reaches the match, but not one from before there is something to see', () => {
    let on = 0;
    let last = false;
    const lengths: number[] = [];
    const { cuts } = match({ each({ isOn }) {
      if (!last && isOn) on = 0;
      // Still hammering the button when it begins, until the picture has changed over.
      if (isOn && on < cfg('camera.replay.fadeSeconds') / FRAME - 1) pressedAt = time;
      if (isOn && ++on === 40) page.dispatchEvent(Object.assign(new Event('keydown'), { repeat: false, ctrlKey: false, altKey: false, metaKey: false }));
      if (last && !isOn) lengths.push(on);
      last = isOn;
    } });
    expect(cuts.length).toBeGreaterThan(0);
    expect(new Set(lengths)).toEqual(new Set([40]));
    expect(fresh).toBe(lengths.length);
  }, 60_000);
});

it('is slow just as it goes in, and as fast as always before that', () => {
  const { speed, slow } = cfg('camera.replay');
  expect(paceAt(0)).toBe(slow.speed);
  expect(paceAt(-1)).toBe(speed);
});
