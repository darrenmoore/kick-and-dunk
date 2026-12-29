import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { type ControlSet, createChoice, parseChoice } from '../../src/game/input/choice.ts';
import { makeOf } from '../../src/game/input/gamepads.ts';
import { buttonName, keyName } from '../../src/game/input/names.ts';

const keyboard: ControlSet<string> = {
  presets: () => cfg('controls.keyboard'),
  usual: () => cfg('controls.defaultKeyboard'),
  nameOf: keyName,
  isKey: (value): value is string => typeof value === 'string' && keyName(value) !== undefined,
};
const presets = cfg('controls.keyboard');
const saved = new Map<string, string>();

beforeEach(() => {
  saved.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the controls picked on this computer', () => {
  it('start as the default preset', () => {
    const choice = createChoice('test', keyboard);
    expect(choice.preset()).toBe(cfg('controls.defaultKeyboard'));
    expect(choice.bindings()).toEqual(presets.arrows.bindings);
    expect(choice.isChanged()).toBe(false);
  });

  it('are the same next time, preset and changes', () => {
    const before = createChoice('test', keyboard);
    before.pick('wasd');
    before.change('pass', 'KeyK');

    const after = createChoice('test', keyboard);
    expect(after.preset()).toBe('wasd');
    expect(after.bindings()).toEqual({ ...presets.wasd.bindings, pass: ['KeyK'], shoot: ['KeyJ'] });
  });

  it('keep the changes to one preset while another is tried', () => {
    const choice = createChoice('test', keyboard);
    choice.change('pass', 'KeyV');
    choice.pick('wasd');
    expect(choice.bindings()).toEqual(presets.wasd.bindings);
    choice.pick('arrows');
    expect(choice.bindings().pass).toEqual(['KeyV']);
  });

  it('go back to the preset', () => {
    const choice = createChoice('test', keyboard);
    choice.change('pass', 'KeyX');
    expect(choice.isChanged()).toBe(true);
    choice.putBack();
    expect(choice.isChanged()).toBe(false);
    expect(createChoice('test', keyboard).bindings()).toEqual(presets.arrows.bindings);
  });

  it.each(['not json {', 'null', '7', '[]', '{"preset":"gone"}', '{"preset":"constructor","changes":"x"}'])(
    'fall back to the default preset when what was saved is %s',
    (text) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      saved.set('test', text);
      const choice = createChoice('test', keyboard);
      expect(choice.preset()).toBe(cfg('controls.defaultKeyboard'));
      expect(choice.bindings()).toEqual(presets.arrows.bindings);
    },
  );

  it('drop only the changes that make no sense any more', () => {
    const choice = parseChoice(
      { preset: 'wasd', changes: { wasd: { pass: 'KeyV', shoot: 'ControlLeft', special: 5, fly: 'KeyF' }, gone: { pass: 'KeyV' } } },
      keyboard,
    );
    expect(choice).toEqual({ preset: 'wasd', changes: { arrows: {}, wasd: { pass: 'KeyV' } } });
  });
});

describe('keys chosen before there was a button for running faster', () => {
  const gamepad: ControlSet<number> = {
    presets: () => cfg('controls.gamepad'),
    usual: () => cfg('controls.defaultGamepad'),
    nameOf: (button) => buttonName(button),
    isKey: (value): value is number => typeof value === 'number' && buttonName(value) !== undefined,
  };
  /** Every action has something of its own to press. */
  const noneShared = (bindings: Readonly<Record<string, readonly unknown[]>>) => {
    const all = Object.values(bindings);
    return all.every((keys) => keys.length > 0) && new Set(all.flat()).size === all.flat().length;
  };

  it('are kept, and running gets the key that was free', () => {
    saved.set('test', JSON.stringify({ preset: 'arrows', changes: { arrows: { shoot: 'Space' }, wasd: {} } }));
    const bindings = createChoice('test', keyboard).bindings();
    expect(bindings).toEqual({ ...presets.arrows.bindings, shoot: ['Space'], run: ['KeyX'] });
  });

  it.each(['up', 'pass', 'shoot', 'special', 'pause'] as const)('leave every action something to press when %s had one of its buttons', (action) => {
    for (const changes of [{ [action]: 5 }, { [action]: 7 }, { [action]: 5, left: 7 }]) {
      saved.set('test', JSON.stringify({ preset: 'standard', changes: { standard: changes } }));
      const bindings = createChoice('test', gamepad).bindings();
      expect(bindings[action]).toEqual([changes[action]]);
      expect(noneShared(bindings)).toBe(true);
    }
  });

  it.each([['pass', 'KeyZ'], ['pause', 'Escape']] as const)('let %s keep the key that now changes the view', (action, itsKey) => {
    saved.set('test', JSON.stringify({ preset: 'arrows', changes: { arrows: { [action]: 'Digit1' } } }));
    const bindings = createChoice('test', keyboard).bindings();
    expect(bindings).toEqual({ ...presets.arrows.bindings, [action]: ['Digit1'], view: [itsKey] });
  });

  it('come back the same after a change to the new button itself', () => {
    const before = createChoice('test', gamepad);
    before.change('pass', 7);
    before.change('run', 0);
    expect(createChoice('test', gamepad).bindings()).toEqual(before.bindings());
    expect(noneShared(before.bindings())).toBe(true);
  });
});

describe('the name shown for a key', () => {
  it.each(Object.entries(presets).flatMap(([id, { bindings }]) => Object.values(bindings).flat().map((key) => [id, key])))(
    'preset %s: %s has one', (_, key) => expect(keyName(key)).toBeTruthy(),
  );

  it('is both names for every button of a gamepad preset', () => {
    const buttons = Object.values(cfg('controls.gamepad')).flatMap(({ bindings }) => Object.values(bindings).flat());
    expect(buttons.map((button) => buttonName(button))).not.toContain(undefined);
    expect(buttonName(0)).toBe('Cross / A');
  });

  it.each([
    ['Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', 'Cross', 'Options'],
    ['054c-09cc-Wireless Controller', 'Cross', 'Options'],
    ['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'A', 'Menu'],
    ['Some Pad (STANDARD GAMEPAD Vendor: 1234 Product: 5678)', 'Cross / A', 'Options / Menu'],
  ])('is only the one printed on %s', (id, first, menu) => {
    expect([buttonName(0, makeOf(id)), buttonName(9, makeOf(id))]).toEqual([first, menu]);
    expect(buttonName(12, makeOf(id))).toContain('D-pad');
  });

  it('is missing for keys the browser needs', () => {
    expect(['ControlLeft', 'AltLeft', 'MetaLeft', 'Tab', 'F5'].map(keyName)).toEqual(Array(5).fill(undefined));
  });
});
