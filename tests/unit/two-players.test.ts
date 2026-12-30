import { afterEach, describe, expect, it, vi } from 'vitest';
import { newCharacter } from '../../src/content/character.ts';
import { cfg, resetCfg } from '../../src/content/config.ts';
import { matchTypeIds, moveIds } from '../../src/content/lookup.ts';
import { outcomeOf } from '../../src/game/ending/outcome.ts';
import { planEnding } from '../../src/game/ending/plan.ts';
import { readSeen, type Store } from '../../src/game/ending/seen.ts';
import { quietStory } from '../../src/game/ending/story.ts';
import { createInput } from '../../src/game/input/input.ts';
import { createSeats } from '../../src/game/input/seats.ts';
import { planGame } from '../../src/game/setup.ts';

afterEach(() => {
  resetCfg();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Two people being asked, with gamepads that press what a test says and a clock that it moves. */
function asking() {
  let time = 1000;
  const down = new Map<number, Set<number>>([[0, new Set()], [1, new Set()]]);
  const seats = createSeats(() => time);
  const look = () => seats.look([...down.keys()], (number) => new Set(down.get(number)));
  look();
  seats.ask();
  return {
    seats, down, look,
    wait(milliseconds: number) { time += milliseconds; look(); },
    tap(...pads: number[]) {
      for (const pad of pads) down.get(pad)?.add(0);
      look();
      time += 200;
      look();
      for (const pad of pads) down.get(pad)?.clear();
      look();
    },
  };
}

describe('who plays on what', () => {
  it('is the order in which they press, whichever number a gamepad has', () => {
    const { seats, tap } = asking();
    tap(1);
    expect(seats.joined()).toEqual([1]);
    tap(0);
    expect(seats.all).toEqual([1, 0]);
    expect(seats.isChosen).toBe(true);
  });

  it('can be the keyboard for either of them', () => {
    const { seats, tap, wait } = asking();
    tap(0);
    seats.pressed('keyboard');
    wait(200);
    expect(seats.all).toEqual([0, 'keyboard']);
  });

  it('never gives both places to one gamepad', () => {
    const { seats, tap } = asking();
    tap(0);
    tap(0);
    expect(seats.joined()).toEqual([0]);
  });

  it('is not fooled by a program that makes a second gamepad out of the first', () => {
    const { seats, tap } = asking();
    tap(0, 1);
    tap(0, 1);
    expect(seats.joined()).toHaveLength(1);
  });

  it('notices a gamepad that is gone, and takes it back under another number', () => {
    const { seats, tap, down, look } = asking();
    tap(0);
    tap(1);
    down.delete(1);
    look();
    expect(seats.missing()).toBe(1);
    down.set(2, new Set());
    look();
    expect(seats.missing()).toBe(-1);
    expect(seats.all).toEqual([0, 2]);
  });
});

describe('whose presses go where', () => {
  /** Two gamepads, a keyboard and two people, the first on gamepad 1 and the second on `second`. */
  function playing(second: 'keyboard' | 0) {
    const page = new EventTarget();
    const pads = [0, 1].map((index) => ({
      id: 'Xbox pad', index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
    }));
    vi.stubGlobal('window', page);
    vi.stubGlobal('document', new EventTarget());
    vi.stubGlobal('HTMLElement', class {});
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
    vi.stubGlobal('navigator', { getGamepads: () => pads });
    let time = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => time);
    const input = createInput();
    const key = (code: string, type = 'keydown') => page.dispatchEvent(Object.assign(new Event(type), { code, repeat: false, ctrlKey: false, altKey: false, metaKey: false }));
    const press = (pad: number, button: number, pressed: boolean) => {
      Object.assign(pads[pad]?.buttons[button] ?? {}, { pressed });
      input.command();
      time += 200;
      input.command();
    };
    input.startFresh();
    input.seats.ask();
    press(1, 0, true);
    press(1, 0, false);
    if (second === 'keyboard') {
      key('KeyQ');
      time += 200;
      input.command();
      key('KeyQ', 'keyup');
    } else {
      press(second, 0, true);
      press(second, 0, false);
    }
    input.startFresh();
    expect(input.seats.all).toEqual([1, second]);
    return { input, key, push: (pad: number, x: number) => Object.assign(pads[pad]?.axes ?? [], [x, 0]) };
  }

  it('is each to their own player with two gamepads, and both to hers when she is alone', () => {
    const { input, push } = playing(0);
    push(1, 1);
    expect(input.command(0).move.x).toBeGreaterThan(0);
    expect(input.command(1).move.x).toBe(0);
    push(1, 0);
    push(0, -1);
    expect(input.command(0).move.x).toBe(0);
    expect(input.command(1).move.x).toBeLessThan(0);
    expect(input.command().move.x).toBeLessThan(0);
  });

  it('is so with a gamepad and the keyboard too', () => {
    const { input, key, push } = playing('keyboard');
    key('ArrowRight');
    expect(input.command(0).move.x).toBe(0);
    expect(input.command(1).move.x).toBe(1);
    // The other gamepad is nobody's.
    push(0, -1);
    expect(input.command(0).move.x).toBe(0);
    expect(input.command(1).move.x).toBe(1);
  });
});

const plan = (address: string) => planGame('match', new URLSearchParams(`seed=1&${address}`));
const teamsOf = ({ cast, people }: ReturnType<typeof plan>) => people.map((id) => cast.find((each) => each.id === id)?.team);

describe('changing player', () => {
  const howIn = (address: string, changePlayer: Record<string, 'button' | 'itself'>, mine = newCharacter()) => {
    const her = { ...mine, id: 'own-p2', team: 'blue', role: 'player' as const };
    const friend = { ...mine, id: 'own-p3', team: 'blue', role: 'player' as const };
    return planGame('match', new URLSearchParams(`seed=1&${address}`), { her, friend }).start({ changePlayer }).recipe.setup.switching;
  };

  it('is for whoever asked for it, and not for the other one', () => {
    const switching = howIn('two=together&match=big-match', { p3: 'itself', p9: 'button' });
    expect(switching).toEqual({ people: ['own-p2', 'own-p3'], how: { 'own-p3': 'itself' } });
  });

  it('is left out when nobody asked, or there is nobody to change to', () => {
    expect(howIn('match=big-match', {})).toBeUndefined();
    expect(howIn('match=quick', { p2: 'button' })).toBeUndefined();
    expect(howIn('match=big-match', { p2: 'button' })).toBeDefined();
  });
});

describe('two people', () => {
  it.each(matchTypeIds())('play each other in a %s, each for a team of their own', (kind) => {
    const against = plan(`two=against&match=${kind}`);
    expect(teamsOf(against)).toEqual(against.teams);
    expect(new Set(against.people).size).toBe(2);
  });

  it.each(matchTypeIds())('play together in a %s, with somebody of the computer beside them', (kind) => {
    const together = plan(`two=together&match=${kind}`);
    const [hers] = together.teams;
    expect(teamsOf(together)).toEqual([hers, hers]);
    expect(together.cast.filter(({ team }) => team === hers).length).toBeGreaterThan(2);
  });

  it('are one person without being asked for', () => {
    expect(plan('').people).toHaveLength(1);
    expect(plan('two=nonsense').people).toHaveLength(1);
  });
});

const player = (id: string, name: string, team: string) => ({ ...newCharacter(), id, name, team, role: 'player' as const });
const cast = [player('ann', 'Ann', 'blue'), player('mo', 'Mo', 'blue'), player('xan', 'Xan', 'red')];
const nothing: Store = { getItem: () => null, setItem: () => undefined };

function end(two: 'against' | 'together', other: string, winner: string | null) {
  const outcome = outcomeOf(
    { cast, mine: 'ann', people: ['ann', other], teams: ['blue', 'red'], two },
    { score: { blue: winner === 'blue' ? 2 : 1, red: winner === 'red' ? 2 : 1 }, clock: { phase: 'over', phaseTime: 0, half: 1, seconds: 0, golden: false, winner } },
    [quietStory('ann', 'blue', 1, 1), quietStory(other, other === 'xan' ? 'red' : 'blue', 1, 1)],
  );
  return { outcome, plan: (luck: number) => planEnding(outcome, readSeen(nothing), { luck }) };
}
const LUCKS = Array.from({ length: 40 }, (_, i) => i + 1);

describe('the end for two people', () => {
  it.each([['blue', 'Ann', 'Xan'], ['red', 'Xan', 'Ann']])('cheers whoever won for %s by name, with the other at the party', (winner, won, other) => {
    const { outcome, plan: planned } = end('against', 'xan', winner);
    expect(outcome.result.ending).toBe('won');
    expect(outcome.story.mine).toBe(outcome.mine.id);
    for (const luck of LUCKS) {
      const { words, remember, party } = planned(luck);
      expect(words).toBe(`${won} wins!`);
      expect(remember).toMatchObject({ text: expect.stringContaining(other) as string });
      expect(party.places.others.length).toBeGreaterThan(0);
    }
  });

  it('does not count a win over each other as one of hers', () => {
    expect(end('against', 'xan', 'blue').plan(1).seen.wins).toBe(readSeen(nothing).wins);
    expect(end('together', 'mo', 'blue').plan(1).seen.wins).toBe(readSeen(nothing).wins + 1);
  });

  it('names both when they played together, and is lost together too', () => {
    const { outcome, plan: planned } = end('together', 'mo', 'red');
    expect(outcome.result.ending).toBe('lost');
    expect(planned(1).remember).toMatchObject({ text: expect.stringMatching(/Ann.*Mo/) as string });
  });
});
