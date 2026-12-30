import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server/app.ts';

vi.setConfig({ testTimeout: 60_000 });

let dir: string;
let progress: string;
let server: Server;
let base: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'kick-and-dunk-'));
  progress = join(dir, 'content', 'progress');
  server = createApp({ contentDir: join(dir, 'content'), assetsDir: join(dir, 'assets'), gamesDir: join(dir, 'games'), distDir: join(dir, 'dist') }).listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/progress`;
});
afterEach(async () => {
  vi.restoreAllMocks();
  await new Promise((done) => server.close(done));
  await rm(dir, { recursive: true, force: true });
});

const sky = (save: number, name = 'Sky') => ({ save, born: 'sky', gone: false, changed: {}, player: { name } });
const put = (id: string, body: unknown) => fetch(`${base}/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const all = async () => (await fetch(base)).json();
const onDisk = (file: string) => readFile(join(progress, file), 'utf8');
async function withFile(file: string, text: string) {
  await mkdir(progress, { recursive: true });
  await writeFile(join(progress, file), text);
}

describe('the copies of everybody who plays', () => {
  it('has nobody at first, and then whoever was kept, each in a file of their own', async () => {
    expect(await all()).toEqual({});
    expect((await put('one', sky(1))).status).toBe(200);
    expect((await put('p2', { ...sky(1), born: 'ruby' })).status).toBe(200);
    expect(await all()).toEqual({ one: sky(1), p2: { ...sky(1), born: 'ruby' } });
    expect((await readdir(progress)).sort()).toEqual(['one.json', 'p2.json']);
  });

  it('takes only a higher number, and answers with who is there', async () => {
    await put('one', sky(5));
    for (const save of [4, 5]) {
      const answer = await put('one', sky(save, 'Old'));
      expect(answer.status).toBe(409);
      expect(await answer.json()).toEqual(sky(5));
    }
    expect((await put('one', sky(6, 'New'))).status).toBe(200);
    expect(JSON.parse(await onDisk('one.json'))).toEqual(sky(6, 'New'));
  });

  it('never replaces somebody by somebody else, however high the number', async () => {
    await put('one', sky(1));
    expect((await put('one', { ...sky(99, 'Ruby'), born: 'ruby' })).status).toBe(409);
    expect(await all()).toEqual({ one: sky(1) });
  });

  it('lets somebody with a player have the stars that nobody had one for yet, and never the other way round', async () => {
    const { player: _player, born: _born, ...nobody } = sky(1);
    expect((await put('one', nobody)).status).toBe(200);
    expect((await put('one', sky(2))).status).toBe(200);
    expect((await put('one', { ...nobody, save: 9 })).status).toBe(409);
    expect(await all()).toEqual({ one: sky(2) });
  });

  it('takes exactly one of many that come at once with the same number', async () => {
    const answers = await Promise.all(Array.from({ length: 20 }, (_, i) => put('one', sky(1, `Sky ${i}`))));
    const kept = answers.flatMap(({ status }, i) => (status === 200 ? [i] : []));
    expect(kept).toHaveLength(1);
    expect(await all()).toEqual({ one: sky(1, `Sky ${kept[0]}`) });
    expect(await readdir(progress)).toEqual(['one.json']);
  });

  it.each(['..%2F..%2Fescaped', '..%5Cescaped', 'one.broken-1', 'con', 'p1%00', 'ONE', 'p01', '__proto__'])('refuses the id %s and writes nothing', async (id) => {
    expect([400, 404]).toContain((await put(id, sky(1))).status);
    expect(await readdir(dir)).toEqual([]);
  });

  it.each([[[1, 2]], [{}], [{ ...sky(1), save: 0 }], [{ ...sky(1), save: 1.5 }], [{ ...sky(1), born: undefined }], [{ ...sky(1), player: 'Sky' }]])('refuses what is not a person: %j', async (body) => {
    expect((await put('one', body)).status).toBe(400);
  });

  it('keeps a broken file under another name, each time a new one, and makes room for the same person', async () => {
    vi.spyOn(console, 'warn').mockReturnValue();
    await withFile('one.broken-1.json', 'from before');
    await withFile('one.json', '{"save": 3, "born": "sk');
    await withFile('p2.json', '{"hello": 1}');
    await withFile('p3.json', '');
    expect(await all()).toEqual({});
    expect((await readdir(progress)).sort()).toEqual(['one.broken-1.json', 'one.broken-2.json', 'p2.broken-1.json', 'p3.broken-1.json']);
    expect(await onDisk('one.broken-1.json')).toBe('from before');
    expect(await onDisk('one.broken-2.json')).toBe('{"save": 3, "born": "sk');
    expect((await put('one', sky(4))).status).toBe(200);
    expect(await all()).toEqual({ one: sky(4) });
  });

  it('puts a broken file aside also when somebody is written first', async () => {
    vi.spyOn(console, 'warn').mockReturnValue();
    await withFile('one.json', 'oops');
    expect((await put('one', sky(4))).status).toBe(200);
    expect(await onDisk('one.broken-1.json')).toBe('oops');
  });

  it('reads a file that Notepad has put a mark in front of', async () => {
    await withFile('one.json', `\uFEFF${JSON.stringify(sky(3))}`);
    expect(await all()).toEqual({ one: sky(3) });
  });

  it('does not take a file it may not read for a missing or a broken one', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    // A folder in its place cannot be read either, on every system.
    await mkdir(join(progress, 'one.json'), { recursive: true });
    expect((await fetch(base)).status).toBe(500);
    expect((await put('one', sky(1))).status).toBe(500);
    expect(await readdir(progress)).toEqual(['one.json']);
    expect((await put('p2', sky(1))).status).toBe(200);
  });
});
