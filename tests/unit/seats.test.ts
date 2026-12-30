import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { setTwo } from '../../src/game/arcade/two.ts';
import { createControls } from '../../src/game/input/controls.ts';
import { createInput } from '../../src/game/input/input.ts';
import { keyName, sideOf } from '../../src/game/input/names.ts';

const saved = new Map<string, string>();
/** What each gamepad calls itself, by its number. Null is one that is not there. */
let pads: (string | null)[] = [];
let time = 1000;
let page = new EventTarget();

beforeEach(() => {
  saved.clear();
  pads = [];
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('HTMLElement', class {});
  vi.stubGlobal('localStorage', { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) });
  vi.stubGlobal('navigator', {
    getGamepads: () => pads.map((id, index) => (id === null ? null : { id, index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: [...held].includes(index) ? [{ pressed: true }] : [{ pressed: false }] })),
  });
  vi.spyOn(performance, 'now').mockImplementation(() => time);
});
afterEach(() => {
  setTwo(undefined);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** The gamepads whose first button is down. */
const held = new Set<number>();

/** The game as it is after opening the page, or opening it again. */
function open() {
  page = new EventTarget();
  vi.stubGlobal('window', page);
  const input = createInput();
  input.startFresh();
  const key = (code: string, type: 'keydown' | 'keyup') => page.dispatchEvent(Object.assign(new Event(type), { code, repeat: false, ctrlKey: false, altKey: false, metaKey: false }));
  const wait = () => {
    time += 200;
    input.command();
  };
  return {
    input,
    down: (...codes: string[]) => codes.forEach((code) => key(code, 'keydown')),
    up: (...codes: string[]) => codes.forEach((code) => key(code, 'keyup')),
    /** A press of a key, or of a button on the gamepad with this number, on the page that asks. */
    join(...presses: (string | number)[]) {
      input.seats.ask();
      for (const press of presses) {
        if (typeof press === 'string') key(press, 'keydown');
        else held.add(press);
        wait();
        if (typeof press === 'string') key(press, 'keyup');
        else held.delete(press);
        wait();
      }
    },
  };
}

describe('two people at one keyboard', () => {
  it.each([['KeyF', 'Slash', ['left', 'right']], ['Enter', 'KeyQ', ['right', 'left']], ['Space', 'ArrowUp', ['left', 'right']]])('sit where they press: %s and then %s', (one, two, seats) => {
    const { input, join } = open();
    join(one, two);
    expect(input.seats.all).toEqual(seats);
  });

  it('are not two when one person presses two keys of the same half', () => {
    const { input, join } = open();
    join('KeyF', 'KeyG', 'KeyA');
    expect(input.seats.joined()).toEqual(['left']);
  });

  it('can both press at the same moment', () => {
    const { input, down } = open();
    input.seats.ask();
    down('KeyF', 'Slash');
    for (let i = 0; i < 2; i++) {
      time += 200;
      input.command();
    }
    expect(input.seats.all).toEqual(['left', 'right']);
  });

  it('run and shoot at the same time, each with their own keys only', () => {
    const { input, join, down, up } = open();
    join('KeyF', 'Slash');
    input.setPeople(2);
    down('KeyD', 'ArrowLeft', 'KeyG', 'Space');
    expect([input.command(0), input.command(1)]).toMatchObject([
      { move: { x: 1, z: 0 }, shoot: true, run: true, pass: false }, { move: { x: -1, z: 0 }, shoot: false, run: false, pass: false },
    ]);
    up('KeyG', 'Space');
    down('Period', 'KeyM');
    expect([input.command(0), input.command(1)]).toMatchObject([{ move: { x: 1, z: 0 }, shoot: false, run: false }, { move: { x: -1, z: 0 }, shoot: true, run: true }]);
  });

  it('can both pause, and only while they play', () => {
    const { input, join, down, up } = open();
    join('KeyF', 'Slash');
    const pauses = (code: string) => {
      down(code);
      up(code);
      return input.pressed('pause');
    };
    input.setPeople(2);
    expect(['Escape', 'Backspace', 'KeyP'].map(pauses)).toEqual([true, true, false]);
    input.setPeople(1);
    expect(['Escape', 'Backspace'].map(pauses)).toEqual([true, false]);
  });
});

describe('the keys of two halves in a menu', () => {
  const inMenu = ({ input }: ReturnType<typeof open>, ...codes: string[]) => codes.map(input.halfKey);

  it('move the ring and pick, for both', () => {
    const game = open();
    game.join('KeyF', 'Slash');
    setTwo('against');
    expect(inMenu(game, 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyF', 'KeyG')).toEqual(['up', 'down', 'left', 'right', 'pick', 'pick']);
    expect(inMenu(game, 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Comma', 'Period')).toEqual(['up', 'down', 'left', 'right', 'pick', 'pick']);
    expect(inMenu(game, 'KeyH', 'Space', 'KeyQ')).toEqual([undefined, undefined, undefined]);
  });

  it('are those that each of them has chosen', () => {
    const game = open();
    game.join('Slash', 'KeyF');
    setTwo('together');
    game.input.keyboardOf(1, 'left').change('shoot', 'KeyR');
    game.input.keyboardOf(1, 'left').change('up', 'KeyQ');
    expect(inMenu(game, 'KeyR', 'KeyQ', 'KeyG', 'KeyW')).toEqual(['pick', 'up', undefined, undefined]);
  });

  it('do nothing for somebody alone, also when two played there before', () => {
    const game = open();
    game.join('KeyF', 'Slash');
    expect(inMenu(game, 'KeyW', 'KeyG', 'Period')).toEqual([undefined, undefined, undefined]);
  });

  it('do nothing when only one of the two is at the keyboard', () => {
    pads = ['A pad'];
    const game = open();
    game.join('KeyF', 0);
    setTwo('against');
    expect(inMenu(game, 'KeyW', 'KeyG', 'Period')).toEqual([undefined, undefined, undefined]);
  });

  it('tell that somebody is still tapping when the match is over', () => {
    const { input, join, down } = open();
    join('KeyF', 'Slash');
    setTwo('against');
    input.setPeople(1);
    time += 5000;
    down('KeyG');
    expect(input.pressedAt()).toBe(time);
  });
});

it('gives somebody who is alone at the keyboard all of it, beside a gamepad', () => {
  pads = ['A pad'];
  const { input, join } = open();
  join('KeyF', 0);
  expect(input.seats.all).toEqual(['keyboard', 0]);
});

describe('after opening the page again', () => {
  it('two halves of the keyboard are theirs straight away', () => {
    open().join('Slash', 'KeyF');
    const { input } = open();
    expect(input.seats.again()).toBe(true);
    expect(input.seats.all).toEqual(['right', 'left']);
  });

  it('a gamepad is known by its name, under whatever number it has now', () => {
    pads = ['A pad', 'B pad'];
    open().join(1, 'KeyF');
    pads = [null, 'A pad', null, 'B pad'];
    const { input } = open();
    expect(input.seats.again()).toBe(true);
    expect(input.seats.all).toEqual([3, 'keyboard']);
  });

  it('they are asked when nobody can say which gamepad is whose, or one is gone', () => {
    pads = ['Same', 'Same'];
    open().join(1, 0);
    expect(open().input.seats.again()).toBe(false);
    pads = ['Same'];
    expect(open().input.seats.again()).toBe(false);
  });

  it('but on the same page two gamepads of one kind are still known', () => {
    pads = ['Same', 'Same'];
    const { input, join } = open();
    join(1, 0);
    expect(input.seats.again()).toBe(true);
    expect(input.seats.all).toEqual([1, 0]);
  });

  it.each(['{', '7', '[]', '[{"on":"left"}]', '[{"on":"left"},{"on":"left"}]', '[{"on":"keyboard"},{"on":"right"}]', '[{"on":"gamepad"},{"on":"left"}]', '[null,1]'])('they are asked if what was kept is %s', (text) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    saved.set('kick-and-dunk.seats', text);
    const { input } = open();
    expect(input.seats.again()).toBe(false);
    expect(input.seats.all).toEqual(['keyboard', 0]);
  });
});

describe('the keys of two people', () => {
  /** The first at the left, and everything read again from what was kept. */
  const both = () => {
    const controls = createControls();
    return [controls.keyboardOf(0, 'left'), controls.keyboardOf(1, 'right')] as const;
  };
  const keysOf = (...stores: ReturnType<typeof both>[number][]) => stores.flatMap((store) => Object.values(store.bindings()).flat());
  const noneShared = () => {
    const keys = keysOf(...both());
    return keys.length === 2 * Object.keys(cfg('controls.actions')).length && new Set(keys).size === keys.length;
  };

  it('swap when one takes what the other has, and are the same the next time', () => {
    const [left, right] = both();
    left.change('shoot', 'Period');
    expect([left.bindings().shoot, right.bindings().shoot]).toEqual([['Period'], ['KeyG']]);
    right.change('pass', 'KeyW');
    expect([left.bindings().up, right.bindings().pass]).toEqual([['Comma'], ['KeyW']]);
    const [leftLater, rightLater] = both();
    expect([leftLater.bindings(), rightLater.bindings()]).toEqual([left.bindings(), right.bindings()]);
    expect(noneShared()).toBe(true);
  });

  it('put back, take back what the other one had taken', () => {
    const [left, right] = both();
    right.change('shoot', 'KeyG');
    expect(left.isChanged()).toBe(true);
    left.putBack();
    expect([left.bindings(), left.isChanged()]).toEqual([cfg('controls.sharedKeyboard.left.bindings'), false]);
    expect(right.bindings().shoot).toEqual(['Period']);
    expect(noneShared()).toBe(true);
  });

  it('never clash, whatever was kept', () => {
    const wants = { up: 'KeyK', pass: 'KeyO', shoot: 'Comma', pause: 'KeyP', run: 'KeyM' };
    saved.set('kick-and-dunk.keyboard-left', JSON.stringify({ preset: 'left', changes: { left: wants } }));
    saved.set('kick-and-dunk.keyboard-right.2', JSON.stringify({ preset: 'right', changes: { right: { ...wants, down: 'KeyW', special: 'KeyF' } } }));
    expect(noneShared()).toBe(true);
    expect(both()[0].bindings()).toMatchObject({ up: ['KeyK'], shoot: ['Comma'] });
  });

  it('are what one person saved before there were two, for the first', () => {
    saved.set('kick-and-dunk.keyboard', JSON.stringify({ preset: 'wasd', changes: { wasd: { pass: 'KeyP' } } }));
    saved.set('kick-and-dunk.gamepad', JSON.stringify({ preset: 'standard', changes: { standard: { pass: 3 } } }));
    const controls = createControls();
    expect([controls.alone.keyboard.bindings().pass, controls.keyboardOf(0, 'keyboard').preset(), controls.gamepadOf(0).bindings().pass]).toEqual([['KeyP'], 'wasd', [3]]);
    expect([controls.keyboardOf(1, 'keyboard').preset(), controls.gamepadOf(1).bindings().pass]).toEqual(['arrows', [0]]);
  });

  it('on two gamepads have nothing to do with each other', () => {
    const controls = createControls();
    controls.gamepadOf(0).change('pass', 1);
    controls.gamepadOf(1).change('pass', 1);
    controls.gamepadOf(1).change('pass', 3);
    const later = createControls();
    expect([later.gamepadOf(0).bindings().pass, later.gamepadOf(1).bindings().pass]).toEqual([[1], [3]]);
  });
});

it('knows a side for every key that has a name', () => {
  expect(['KeyA', 'KeyB', 'KeyH', 'Digit5'].map(sideOf)).toEqual(['left', 'left', 'left', 'left']);
  expect(['KeyN', 'KeyJ', 'Digit6', 'Enter', 'Numpad4'].map(sideOf)).toEqual(['right', 'right', 'right', 'right', 'right']);
  expect(keyName('Period')).toBe('.');
});

it('notices a press of one gamepad while the other holds the same button down', () => {
  pads = ['Xbox pad', 'Another pad'];
  const { input, join } = open();
  join(0, 1);
  input.setPeople(2);
  held.add(0);
  input.pressedAt();
  time += 1000;
  expect(input.pressedAt()).toBeLessThan(time);
  held.add(1);
  expect(input.pressedAt()).toBe(time);
  held.clear();
});
