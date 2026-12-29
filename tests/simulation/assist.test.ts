import { afterEach, describe, expect, it, vi } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { afterMatch, helpAtStart, quickStyle } from '../../src/game/assist/between.ts';
import { createMemory, type Kept } from '../../src/game/assist/kept.ts';
import { against, behind, levelIds, numbersOf, skillOf, styleIds, isLevel, isStyle } from '../../src/simulation/ai/numbers.ts';
import { bestMoment } from '../../src/simulation/shot.ts';
import type { Assist, MatchState } from '../../src/simulation/types.ts';
import { playMatch, setUp, withoutMoves } from './bots.ts';
import { only, plainArena, practice, versus, withBall } from './practice.ts';

afterEach(resetCfg);
vi.setConfig({ testTimeout: 30_000 });

const usual = { setting: { ann: 0.3 }, sharper: 0 };
const assist = (change: Partial<Assist> = {}): Assist => ({ help: usual.setting, sharper: usual.sharper, ...change });
const over = (blue: number, red: number): Pick<MatchState, 'score' | 'clock'> => ({
  score: { blue, red },
  clock: { phase: 'over', phaseTime: 0, half: 1, seconds: 0, golden: false, winner: blue === red ? null : blue > red ? 'blue' : 'red' },
});

describe('quiet help during a match', () => {
  /** Goals for one side, one after the other. Gives the help after each step, with the phase it was in. */
  function goals(way: 1 | -1, count: number, change: Partial<Assist> = {}) {
    const game = versus({ secondsPerHalf: 600 }, { assist: assist(change) });
    const { state } = game.match;
    const seen: { help: number; sharper: number; phase?: string }[] = [];
    for (let goal = 0; goal < count; goal++) {
      while (state.clock?.phase !== 'play') {
        game.all(0);
        seen.push({ help: state.help.ann ?? NaN, sharper: state.sharper, phase: state.clock?.phase });
      }
      for (const player of state.players) player.ball = null;
      Object.assign(game.ball, { held: 'free', holder: null, position: { x: way * (plainArena().pitch.length / 2 - 0.1), y: 0.5, z: 1.2 }, velocity: { x: way * 20, y: 0, z: 0 } });
      game.all(0);
      seen.push({ help: state.help.ann ?? NaN, sharper: state.sharper, phase: state.clock?.phase });
    }
    while (state.clock?.phase !== 'play') game.all(0);
    seen.push({ help: state.help.ann ?? NaN, sharper: state.sharper, phase: 'kick-off' });
    return seen;
  }

  it('grows for somebody who is well behind, only at a kick-off and one small step at a time', () => {
    const seen = goals(-1, 9);
    const { step, behind: far } = cfg('difficulty.assist');
    expect(seen.at(-1)?.help).toBeCloseTo(0.3 + far.help, 5);
    seen.forEach(({ help, phase }, i) => {
      const before = seen[i - 1]?.help ?? 0.3;
      expect(help - before).toBeLessThanOrEqual(step.up + 1e-9);
      if (help !== before) expect(phase).toBe('kick-off');
    });
  });

  it('makes the others sharper in steps as small, and never by very much, or one match would swing from sleepy to unbeatable', () => {
    const seen = goals(1, 16, { help: { ann: 0 } });
    seen.forEach(({ sharper, phase }, i) => {
      const before = seen[i - 1]?.sharper ?? 0;
      expect(Math.abs(sharper - before)).toBeLessThanOrEqual(0.15);
      if (sharper !== before) expect(phase).toBe('kick-off');
    });
    expect(seen.at(-1)?.sharper).toBeLessThanOrEqual(0.5);
    const medium = numbersOf('medium');
    expect(against(medium, { help: { ann: 0 }, sharper: seen.at(-1)?.sharper ?? 0 }, ['ann']).keeper).toBeLessThanOrEqual(medium.keeper + 0.2);
  });

  it('shrinks slowly for somebody who is well ahead, and the others get sharper only for somebody who came without', () => {
    const last = goals(1, 12).at(-1);
    expect(last?.help).toBeLessThan(0.3);
    expect(last?.help).toBeGreaterThan(0);
    expect(last?.sharper).toBe(0);
    expect(goals(1, 12, { help: { ann: 0 } }).at(-1)?.sharper).toBeGreaterThan(0.2);
  });

  it('never moves when the address says how much, or when there is none', () => {
    expect(new Set(goals(-1, 6, { fixed: true }).map(({ help }) => help))).toEqual(new Set([0.3]));
    const game = versus({}, {});
    game.all(8);
    expect(game.match.state).toMatchObject({ help: {}, sharper: 0 });
  });

  it('says so in an event, for the owner', () => {
    const game = versus({ secondsPerHalf: 600 }, { assist: assist() });
    while (game.match.state.clock?.phase !== 'play') game.all(0);
    game.match.state.score.red = 9;
    Object.assign(game.ball, { held: 'free', holder: null, position: { x: -(plainArena().pitch.length / 2 - 0.1), y: 0.5, z: 1.2 }, velocity: { x: -20, y: 0, z: 0 } });
    expect(only(game.all(6), 'assist')).toEqual([{ type: 'assist', player: 'ann', help: 0.38, sharper: 0 }]);
  });
});

describe('what help is', () => {
  const alone = (help: number) => practice({ assist: { help: { ann: help }, sharper: 0, fixed: true } });

  it('is a loose ball from a little further away', () => {
    const { gatherReach } = cfg('game.player');
    const gets = (help: number) => {
      const game = alone(help);
      Object.assign(game.ann.position, { x: 0, z: 0 });
      Object.assign(game.ball.position, { x: gatherReach * 1.15, z: 0 });
      return only(game.play(0.05), 'control').length > 0;
    };
    expect([gets(0), gets(1)]).toEqual([false, true]);
  });

  it('is energy that comes back faster, and never speed', () => {
    const run = (help: number) => {
      const game = alone(help);
      let fastest = 0;
      const { sprint: { seconds }, player: { sprintSpeed } } = { sprint: cfg('game.sprint'), player: cfg('game.player') };
      for (let i = 0; i < 40; i++) {
        game.play(0.05, { move: { x: 0, z: i % 20 < 10 ? 1 : -1 }, run: true });
        fastest = Math.max(fastest, Math.hypot(game.ann.velocity.x, game.ann.velocity.z));
      }
      expect(fastest).toBeLessThanOrEqual(sprintSpeed + 1e-6);
      game.play(seconds / 2);
      return { energy: game.ann.energy, fastest };
    };
    const [without, with1] = [run(0), run(1)];
    expect(with1.energy).toBeGreaterThan(without.energy);
    expect(with1.fastest).toBeCloseTo(without.fastest, 5);
  });

  it('is a wider green stripe, the same one that the shot goes by', () => {
    const at = bestMoment().from - 0.02;
    const timing = (help: number) => {
      const game = alone(help);
      withBall(game, 4, 1, 'right');
      while (game.ann.charge < at) game.play(1 / 60, { shoot: true });
      return only(game.play(0.05), 'kick')[0]?.timing;
    };
    expect([timing(0), timing(1)]).toEqual([undefined, 'perfect']);
  });

  it('is others who notice later and pass less, and a better keeper behind her. Style and the rest stay', () => {
    const medium = numbersOf('medium', 'japan');
    const [none, much] = [0, 1].map((help) => against(medium, { help: { ann: help }, sharper: 0 }, ['ann']));
    expect(none).toEqual(medium);
    expect(much).toMatchObject({ chasing: medium.chasing, hoops: medium.hoops, tricks: medium.tricks, running: medium.running });
    expect(much?.reactions).toBeLessThan(medium.reactions);
    expect(much?.passing).toBeLessThan(medium.passing);
    expect(behind(medium, { help: { ann: 1 }, sharper: 0 }, ['ann']).keeper).toBeGreaterThan(medium.keeper);
  });

  it('can be switched off by the owner', () => {
    setCfg('difficulty.assist.strength', 0);
    const medium = numbersOf('medium');
    expect(against(medium, { help: { ann: 1 }, sharper: 1 }, ['ann'])).toEqual(medium);
  });

  it('is sharper others for somebody who always wins, still inside 0 to 1', () => {
    for (const level of levelIds().filter(isLevel)) {
      const numbers = numbersOf(level);
      const sharp = against(numbers, { help: { ann: 0 }, sharper: 1 }, ['ann']);
      for (const which of ['reactions', 'aim', 'keeper', 'memory'] as const) {
        expect(sharp[which]).toBeGreaterThanOrEqual(numbers[which]);
        expect(sharp[which]).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('from one match to the next', () => {
  const nothing: Kept = { help: 0, sharper: 0, easyWins: 0 };
  const after = (kept: Kept, ...ends: [number, number][]) => ends.reduce((now, [blue, red]) => afterMatch(now, 'blue', over(blue, red)), kept);

  it('goes up a step after a lost match and down more slowly after a won one', () => {
    const three = after(nothing, [0, 3], [2, 4], [5, 6]);
    expect(three.help).toBeCloseTo(3 * cfg('difficulty.assist.after.lost'), 5);
    const won = after(three, [4, 3]);
    expect(won.help).toBeLessThan(three.help);
    expect(three.help - won.help).toBeLessThan(cfg('difficulty.assist.after.lost'));
    expect(after(nothing, ...Array.from({ length: 30 }, (): [number, number] => [0, 1])).help).toBe(cfg('difficulty.assist.most'));
  });

  it('makes the others sharper only for winning with ease more than once, and less so after a real match', () => {
    const once = after(nothing, [20, 2]);
    expect(once.sharper).toBe(0);
    const again = after(once, [20, 2]);
    expect(again.sharper).toBeGreaterThan(0);
    expect(after(again, [4, 3]).sharper).toBeLessThan(again.sharper);
    expect(after(again, [1, 5]).sharper).toBeLessThan(after(again, [4, 3]).sharper);
  });

  it('is one scale: no help before the others are as they were, and never sharper others for somebody with help', () => {
    const sharp = { help: 0, sharper: 0.2, easyWins: 3 };
    expect(after(sharp, [1, 5])).toMatchObject({ help: 0, sharper: 0 });
    expect(after(after(sharp, [1, 5]), [1, 5]).help).toBeGreaterThan(0);
    const helped = { help: 0.4, sharper: 0, easyWins: 5 };
    expect(after(helped, [20, 2])).toMatchObject({ sharper: 0, easyWins: 0 });
  });

  it('counts stopping while well behind as lost, and any other stopping as nothing', () => {
    const stopped = (blue: number, red: number) => afterMatch(nothing, 'blue', { score: { blue, red }, clock: { phase: 'play', phaseTime: 0, half: 1, seconds: 60, golden: false, winner: null } });
    expect(stopped(1, 6).help).toBeGreaterThan(0);
    expect(stopped(3, 4)).toEqual(nothing);
    expect(stopped(20, 0)).toEqual(nothing);
  });

  it('is off between two people, and on for two on one team', () => {
    const { players } = versus().match.state;
    expect(helpAtStart({ ...nothing, help: 0.4 }, ['ann', 'bo'], players)).toBeUndefined();
    expect(helpAtStart({ ...nothing, help: 0.4 }, ['ann', 'kim'], players)).toEqual({ help: { ann: 0.4, kim: 0.4 }, sharper: 0 });
  });

  it('is remembered for each opponent, and broken memories are forgotten', () => {
    const kept: Record<string, string> = {};
    const store = { getItem: (key: string) => kept[key] ?? null, setItem: (key: string, value: string) => void (kept[key] = value) };
    createMemory(() => store).keep('red easy', { help: 0.45, sharper: 0, easyWins: 0 });
    createMemory(() => store).keepStyle('japan');
    const later = createMemory(() => store);
    expect(later.against('red easy').help).toBe(0.45);
    expect(later.against('red hard')).toEqual(nothing);
    expect(later.lastStyle()).toBe('japan');
    for (const broken of ['{"opponents":', '[]', '{"opponents":{"red easy":{"help":7,"sharper":"x"}}}']) {
      expect(createMemory(() => ({ getItem: () => broken, setItem() {} })).against('red easy')).toEqual(nothing);
    }
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const none = createMemory(() => { throw new Error('No store'); });
    none.keep('red easy', { help: 0.3, sharper: 0, easyWins: 0 });
    expect(none.against('red easy').help).toBe(0.3);
    vi.restoreAllMocks();
  });
});

describe('levels and styles', () => {
  it('are numbers from 0 to 1 with two decimals at most, and all there', () => {
    const names = Object.keys(cfg('difficulty.means')).sort();
    for (const level of levelIds().filter(isLevel)) expect(Object.keys(numbersOf(level)).sort()).toEqual(names);
    for (const numbers of [...Object.values(cfg('difficulty.levels')), ...Object.values(cfg('difficulty.styles'))]) {
      for (const [name, value] of Object.entries(numbers)) {
        expect(names).toContain(name);
        expect(value).toBe(Math.max(0, Math.min(1, Math.round(value * 100) / 100)));
      }
    }
    expect(cfg('difficulty.quick').filter((id) => !isStyle(id))).toEqual([]);
  });

  it('change what a team likes, and leave how good it is alone', () => {
    const { reactions, aim, keeper, memory } = numbersOf('hard');
    for (const style of styleIds().filter(isStyle)) expect(numbersOf('hard', style)).toMatchObject({ reactions, aim, keeper, memory });
    expect(skillOf(numbersOf('easy', 'usa')).hoops.share).toBeGreaterThan(skillOf(numbersOf('easy', 'japan')).hoops.share + 0.5);
  });

  it('are chosen by the luck of a match, never the same twice in a row', () => {
    const chosen = Array.from({ length: 60 }, (_, luck) => quickStyle(luck, 'japan'));
    expect(new Set(chosen).size).toBe(cfg('difficulty.quick').length - 1);
    expect(chosen).not.toContain('japan');
    expect(quickStyle(7, undefined)).toBe(quickStyle(7, 'nobody'));
  });

  /** What the red player does in a few short matches against a clumsy child. */
  const does = (style: 'thailand' | 'japan' | 'usa' | 'brazil') => {
    const total = { pass: 0, flick: 0, throw: 0, kick: 0, tackle: 0, up: 0, steps: 0 };
    for (const seed of [1, 2, 3, 4]) {
      playMatch(withoutMoves(setUp(plainArena(), seed, 2, { secondsPerHalf: 60 })), { difficulty: 'medium', style }, 'clumsy', ({ players, balls, clock }, events) => {
        for (const event of events) if ('player' in event && event.player === 'red-1' && event.type in total) total[event.type as 'pass']++;
        const me = players.find(({ id }) => id === 'red-1');
        if (clock?.phase !== 'play' || !me || !balls[0]?.holder?.startsWith('blue')) return;
        total.steps++;
        total.up -= me.position.x;
      });
    }
    return { ...total, up: total.up / total.steps };
  };

  it('can be told apart by what they do', () => {
    const [thailand, japan, usa, brazil] = [does('thailand'), does('japan'), does('usa'), does('brazil')];
    // Every line held with room to spare in twelve other sets of four matches, so a small change elsewhere does not upset it.
    const hoops = (team: typeof usa) => team.throw / (team.throw + team.kick);
    expect(japan.pass).toBeGreaterThan(2 + usa.pass + brazil.pass);
    expect(Math.min(hoops(usa), hoops(thailand))).toBeGreaterThan(Math.max(hoops(japan), hoops(brazil)) + 0.1);
    expect(brazil.kick).toBeGreaterThan(2 * usa.kick);
    expect(brazil.flick).toBeGreaterThan(brazil.throw * 2);
    expect(thailand.tackle).toBeLessThan(japan.tackle * 0.8);
    expect(thailand.up).toBeLessThan(japan.up - 0.5);
    // Sixteen whole matches: slow when the computer is busy with something else.
  }, 120_000);
});

it('comes out exactly the same a second time with help and a style, and otherwise without', () => {
  const play = (help: number) => {
    let last: MatchState | undefined;
    const setup = setUp(plainArena(), 6, 2, { secondsPerHalf: 20 });
    playMatch(setup, { difficulty: 'medium', style: 'brazil', assist: { help: { 'blue-1': help }, sharper: 0 } }, 'clumsy', (state) => void (last = state));
    return structuredClone(last);
  };
  expect(play(0.5)).toEqual(play(0.5));
  expect(play(0.5)?.balls).not.toEqual(play(0)?.balls);
});
