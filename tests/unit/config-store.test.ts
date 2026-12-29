import { expect, it } from 'vitest';
import { createConfigStore } from '../../src/core/config_store.ts';

const files = () => ({ game: { player: { runSpeed: 6 } }, controls: { pass: ['KeyZ'] } });

it('reads a value by its dotted path', () => {
  const store = createConfigStore(files());

  expect(store.get('game.player.runSpeed')).toBe(6);
  expect(store.get('controls.pass')).toEqual(['KeyZ']);
});

it('changes a value, until reset puts the file value back', () => {
  const original = files();
  const store = createConfigStore(original);

  store.set('game.player.runSpeed', 9);
  expect(store.get('game.player.runSpeed')).toBe(9);
  expect(original.game.player.runSpeed).toBe(6);

  store.reset();
  expect(store.get('game.player.runSpeed')).toBe(6);
});

it.each(['game.player.flySpeed', 'nope.player', 'game.player.runSpeed.fast', 'game.toString'])(
  'refuses the unknown path %s',
  (path) => {
    expect(() => createConfigStore(files()).get(path as never)).toThrow(path);
  },
);

it.each([['fast'], [Number.NaN], [null]])('refuses to replace a number with %s', (value) => {
  const store = createConfigStore(files());

  expect(() => store.set('game.player.runSpeed', value as never)).toThrow('runSpeed');
  expect(store.get('game.player.runSpeed')).toBe(6);
});
