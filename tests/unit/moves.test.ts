import { readdirSync, readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { move, moveIds } from '../../src/content/lookup.ts';
import { moves, parseMove } from '../../src/content/moves.ts';
import { parseFiles } from '../../src/content/parse_files.ts';
import { ruleCalled } from '../../src/simulation/moves/index.ts';
import { momentCalled } from '../../src/simulation/moves/moments.ts';

const files = readdirSync('content/moves').map((file) => file.replace('.json', ''));
const read = (id: string): unknown => JSON.parse(readFileSync(`content/moves/${id}.json`, 'utf8'));

it.each(files)('%s is a move that can be done', (id) => {
  const saved = parseMove(read(id));
  expect(saved.id).toBe(id);
  expect(moves[id]).toEqual(saved);
  expect(momentCalled(saved.moment)).toBeDefined();
  expect(ruleCalled(saved.does)).toBeDefined();
});

it('gives everybody moves that there are, and one for each moment', () => {
  const usual = cfg('tricks.usual');
  expect(usual.filter((id) => !moveIds().includes(id))).toEqual([]);
  const all = usual.map((id) => move(id).moment);
  expect(new Set(all).size).toBe(all.length);
});

it('leaves out a broken one, with a word about it', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const good = read('dodge') as Record<string, unknown>;
  const kept = parseFiles({ dodge: good, wild: { ...good, numbers: { windUp: 'soon' } } }, parseMove);
  expect(kept.map(({ id }) => id)).toEqual(['dodge']);
  expect(warn).toHaveBeenCalledOnce();
  warn.mockRestore();
});
