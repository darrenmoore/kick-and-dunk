import { describe, expect, it, vi } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import {
  gamepadPreset, gamepadPresetIds, keyboardPreset, keyboardPresetIds, matchType, matchTypeIds,
} from '../../src/content/lookup.ts';
import { parseArena } from '../../src/content/arena.ts';
import { newCharacter, parseCharacter } from '../../src/content/character.ts';
import { parseFiles } from '../../src/content/parse_files.ts';
import { keyName, sideOf } from '../../src/game/input/names.ts';

const actions = Object.keys(cfg('controls.actions')).sort();

describe('control presets', () => {
  it.each(keyboardPresetIds())('%s gives every action its own key', (id) => {
    const { bindings } = keyboardPreset(id);
    const keys = Object.values(bindings).flat();

    expect(Object.keys(bindings).sort()).toEqual(actions);
    expect(Object.values(bindings).every((list) => list.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });

  const shared = Object.entries(cfg('controls.sharedKeyboard'));
  it.each(shared)('%s, for half a keyboard, gives every action a key of its own on that half', (_, { side, bindings }) => {
    const keys = Object.values(bindings).flat();
    expect(Object.keys(bindings).sort()).toEqual(actions);
    expect(new Set(keys).size).toBe(actions.length);
    expect(keys.filter((key) => sideOf(key) !== side || keyName(key) === undefined)).toEqual([]);
  });

  it('there is one for either half of a keyboard', () => {
    expect([...new Set(shared.map(([, { side }]) => side))].sort()).toEqual(['left', 'right']);
  });

  it.each(gamepadPresetIds())('%s gives every action its own button', (id) => {
    const { bindings } = gamepadPreset(id);
    const buttons = Object.values(bindings).flat();

    expect(Object.keys(bindings).sort()).toEqual(actions);
    expect(new Set(buttons).size).toBe(buttons.length);
  });
});

describe('match types', () => {
  it.each(matchTypeIds())('%s can end', (id) => {
    const type = matchType(id);
    expect(type.minutesPerHalf > 0 || type.targetScore > 0).toBe(true);
  });

  it('has a default, and says which match type is missing', () => {
    expect(matchType()).toBe(matchType(cfg('matchTypes.default')));
    expect(() => matchType('nope')).toThrow('Unknown match type "nope"');
  });
});

describe('saved files', () => {
  const players = import.meta.glob('../../content/characters/*.json', { eager: true, import: 'default' });
  const arenas = import.meta.glob('../../content/arenas/*.json', { eager: true, import: 'default' });

  it.each(Object.entries(players))('%s is a player', (path, file) => {
    expect(path).toContain(`/${parseCharacter(file).id}.json`);
  });

  it.each(Object.entries(arenas))('%s is an arena', (path, file) => {
    expect(path).toContain(`/${parseArena(file).id}.json`);
  });

  it('leave out a broken one with a warning that names it, and keep the rest', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const kept = parseFiles({ 'good.json': newCharacter(), 'bad.json': { version: 1 } }, parseCharacter);

    expect(kept).toEqual([newCharacter()]);
    expect(warn.mock.calls.flat().join(' ')).toContain('bad.json');
    warn.mockRestore();
  });
});
