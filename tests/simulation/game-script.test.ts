import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import type { SavedGame } from '../../src/game/saved/saved_game.ts';
import { playAndKeep, recipeFor } from './saved.ts';

// Each run starts a Node of its own.
vi.setConfig({ testTimeout: 60_000 });

const [arena] = savedArenas();
if (!arena) throw new Error('There is no arena to play in');
const recipe = recipeFor(arena, 5);

let dir = '';
beforeAll(() => void (dir = mkdtempSync(join(tmpdir(), 'kick-and-dunk-'))));
afterEach(resetCfg);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const keep = (number: number, game: SavedGame | string) =>
  writeFileSync(join(dir, `game-${number}.json`), typeof game === 'string' ? game : JSON.stringify({ ...game, number }));

function script(...words: string[]) {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['scripts/game.mjs', ...words], { encoding: 'utf8', env: { ...process.env, GAMES_DIR: dir } });
  return { status, stdout, stderr };
}

describe('node scripts/game.mjs', () => {
  it('takes the last game that was really played, and says which ones it passed over', () => {
    keep(1, playAndKeep(recipe, { longest: 60 * 25 }).game);
    keep(2, playAndKeep(recipe, { longest: 100 }).game);
    // What is left of one when the computer goes off while it is being written.
    keep(3, '');
    const last = script();
    expect(last).toMatchObject({ status: 0, stderr: '' });
    expect(last.stdout).toMatch(/^Game 3 cannot be read\.\nGame 2 is only 1 second long\.\nSo this is game 1\.\n\nGame 1, match/);

    expect(script('2').stdout).toMatch(/^Game 2, match/);
    expect(script('3')).toEqual({ status: 1, stdout: '', stderr: 'Game 3 cannot be read.\n' });
  });

  it('tells which settings were not as they are now, and from when it goes differently with those of now', () => {
    const now = cfg('game.player.runSpeed');
    setCfg('game.player.runSpeed', now + 3);
    keep(4, playAndKeep(recipe, { longest: 60 * 25 }).game);
    const { stdout } = script('4');
    expect(stdout).toContain(`game.player.runSpeed ${now + 3}, now ${now}\n`);
    expect(stdout).toContain('With the settings of that time, everything still happens as it did');
    expect(stdout).toMatch(/With the settings of now, it goes differently from 0:\d\d/);
    expect(script('1').stdout).not.toContain('settings');
  });
});
