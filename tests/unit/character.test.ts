import { expect, it } from 'vitest';
import { type Character, characterId, newCharacter, parseCharacter } from '../../src/content/character.ts';
import { cfg } from '../../src/content/config.ts';

it('keeps every field of a valid player', () => {
  const player: Character = {
    version: 1, id: 'zoe', name: 'Zoë', number: 10, team: 'red', role: 'keeper',
    hair: { style: 'spiky', color: '#ff0000' }, skin: '#7d4a2d', extras: ['cap'],
    body: { height: 1.5, build: 1.1, headSize: 0.9 },
  };

  expect(parseCharacter(JSON.parse(JSON.stringify(player)))).toEqual(player);
});

it.each([
  ['version', { version: 2 }],
  ['id', { id: '../escape' }],
  ['name', { name: '   ' }],
  ['name', { name: 'A name that is far too long' }],
  ['number', { number: 100 }],
  ['number', { number: 7.5 }],
  ['team', { team: 'no-such-team' }],
  ['role', { role: 'referee' }],
  ['skin', { skin: 'red' }],
  ['hair', { hair: null }],
  ['hair colour', { hair: { style: 'spiky', color: '#12' } }],
  ['height', { body: { height: 'tall', build: 1, headSize: 1 } }],
  ['build', { body: { height: 1.4, headSize: 1 } }],
  ['extras', { extras: 'cap' }],
])('names the bad field: %s in %j', (field, change) => {
  expect(() => parseCharacter({ ...newCharacter(), ...change })).toThrow(`Character ${field} should be`);
});

it('pulls a body that is outside the limits back in, instead of losing the player', () => {
  const { height } = cfg('characters.limits');
  const body = { height: height.max + 5, build: 1, headSize: 1 };

  expect(parseCharacter({ ...newCharacter(), body }).body.height).toBe(height.max);
});

it('makes ids from names, and never reuses one', () => {
  expect(characterId('Zoë B!', [])).toBe('zoe-b');
  expect(characterId('Zoë B!', ['zoe-b', 'zoe-b-2'])).toBe('zoe-b-3');
  expect(characterId('⚽', [])).toBe('player');
});
