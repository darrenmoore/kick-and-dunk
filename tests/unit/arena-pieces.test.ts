import { expect, it } from 'vitest';
import type { Settings } from '../../src/presentation/arena/piece.ts';
import { floors, pieces, settingsFor } from '../../src/presentation/arena/registry.ts';
import { savedArenas } from '../../src/content/arena_files.ts';

const settings: Settings = {
  height: { kind: 'number', label: 'Height', default: 6, min: 3, max: 12, step: 1 },
  glow: { kind: 'color', label: 'Glow', default: '#ffffff' },
  on: { kind: 'switch', label: 'On', default: true },
};

it('uses what the arena file says, and the default for anything missing or impossible', () => {
  expect(settingsFor(settings, { height: 9, on: false })).toEqual({ height: 9, glow: '#ffffff', on: false });
  expect(settingsFor(settings, { height: 99, glow: 'red', extra: 1 })).toEqual({ height: 6, glow: '#ffffff', on: true });
});

it('finds pieces by their file name', () => {
  expect(pieces.scenery.floodlight?.label).toBe('Floodlight');
});

it.each(savedArenas().map((arena) => [arena.id, arena] as const))('%s only asks for pieces that exist', (_id, arena) => {
  expect(Object.keys(floors)).toContain(arena.floor.style);
  for (const kind of ['scenery', 'elements'] as const) {
    for (const { piece } of arena[kind]) expect(Object.keys(pieces[kind])).toContain(piece);
  }
});
