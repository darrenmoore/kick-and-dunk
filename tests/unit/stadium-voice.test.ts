import { mkdtemp, readdir, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../server/app.ts';
import { cfg } from '../../src/content/config.ts';
import { savedSounds } from '../../src/content/sound_files.ts';
import { parseVoice } from '../../src/content/voice.ts';

const files = import.meta.glob('../../content/voices/*.json', { eager: true, import: 'default' });
const voices = Object.values(files).map(parseVoice);
const goal = voices.find(({ id }) => id === 'goal')!;

describe('voice files', () => {
  it.each(Object.entries(files))('%s is a voice, saved under its own id', (path, file) => {
    expect(path).toContain(`/${parseVoice(file).id}.json`);
  });

  it('each have a sound in the game that plays all of their versions', () => {
    const played = new Map(savedSounds().map(({ id, takes, take }) => [id, takes[take]?.files]));
    for (const { id } of voices) {
      expect(played.get(`say-${id}`)).toEqual(Array.from({ length: cfg('voices.versions') }, (_, i) => `say-${id}-${i + 1}`));
    }
  });

  it('start from a style that would be a voice by itself', () => {
    for (const { name, ...manner } of cfg('voices.styles')) expect(() => parseVoice({ ...goal, ...manner, style: name })).not.toThrow();
  });

  it.each([
    ['lines', { lines: [] }],
    ['line', { lines: ['!!!'] }],
    ['echo', { echo: [0.8, 0.2] }],
    ['voice', { layers: [{ ...goal.layers[0], voice: '../../secret' }] }],
    ['under file', { under: [{ file: '../secret', at: 0, gain: 1 }] }],
  ])('are refused, naming the problem: %s', (problem, change) => {
    expect(() => parseVoice({ ...goal, ...change })).toThrow(problem);
  });
});

it('the server refuses names that are not a voice, and writes nothing', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kick-and-dunk-'));
  const server = createApp({ contentDir: join(dir, 'content'), assetsDir: join(dir, 'assets'), gamesDir: join(dir, 'games'), distDir: join(dir, 'dist') }).listen(0, '127.0.0.1');
  try {
    await new Promise((done) => server.once('listening', done));
    const send = async (path: string) => (await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/voices/${path}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(goal),
    })).status;
    expect(await send('keep/..%2F..%2Fserver/4')).toBe(400);
    expect(await send('keep/goal/9000')).toBe(400);
    expect(await send('try/5/4')).toBe(400);
    expect(await readdir(dir)).toEqual([]);
  } finally {
    await new Promise((done) => server.close(done));
    await rm(dir, { recursive: true, force: true });
  }
});
