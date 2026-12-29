import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../../server/app.ts';

// Many files are written, and the computer may have more to do than this.
vi.setConfig({ testTimeout: 30_000 });

let dir: string;
let games: string;
let server: Server;
let base: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'kick-and-dunk-'));
  games = join(dir, 'games');
  server = createApp({ contentDir: join(dir, 'content'), assetsDir: join(dir, 'assets'), gamesDir: games, distDir: join(dir, 'dist') }).listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/games`;
});

afterEach(async () => {
  await new Promise((done) => server.close(done));
  await rm(dir, { recursive: true, force: true });
});

const part = (from: number, to: number, blue = 0) => ({
  from, to, commands: {}, events: [], score: { blue, red: 0 },
  track: { first: 0, every: 6, players: {}, balls: [], clock: null },
});
const start = (keepSteps = 10_000) => ({
  at: '2026-12-28T10:00:00.000Z', mode: 'match', cast: [], settings: {}, stepsPerSecond: 60, keepSteps,
  recipe: { people: ['ann'], setup: { players: [{ id: 'ann', team: 'blue', role: 'player' }, { id: 'rob', team: 'red', role: 'player' }] } },
});
const send = (path: string, body: unknown) =>
  fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const begin = async (id: string, keepSteps?: number) =>
  ((await (await send('', { id, start: start(keepSteps), parts: [part(1, 600)] })).json()) as { number: number }).number;
const stepsOf = async (number: number) => {
  const game = JSON.parse(await readFile(join(games, `game-${number}.json`), 'utf8')) as { parts: { from: number; to: number }[] };
  return game.parts.map(({ from, to }) => [from, to]);
};

it('numbers games from 1, puts more on the end of each, and lists the newest first', async () => {
  expect(await begin('game-one')).toBe(1);
  expect(await begin('game-two')).toBe(2);
  expect((await send('/1', { id: 'game-one', parts: [part(601, 1200, 3)] })).status).toBe(200);
  expect(await stepsOf(1)).toEqual([[1, 600], [601, 1200]]);

  const list = await (await fetch(base)).json();
  expect(list).toMatchObject([{ number: 2, score: { blue: 0 }, seconds: 10 }, { number: 1, score: { blue: 3 }, seconds: 20, people: ['ann'], teams: ['blue', 'red'] }]);
  expect(await (await fetch(`${base}/1`)).json()).toMatchObject({ version: 1, number: 1, parts: [{ from: 1 }, { from: 601 }] });
  expect(await readdir(games)).toEqual(['game-1.json', 'game-2.json']);
});

it('gives two pages that begin at once a game each, and loses nothing when they all send at the same time', async () => {
  const ids = Array.from({ length: 8 }, (_, i) => `page-number-${i}`);
  const numbers = await Promise.all(ids.map((id) => begin(id)));
  expect([...numbers].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

  await Promise.all(numbers.map(async (number, i) => {
    for (const n of [1, 2, 3]) await send(`/${number}`, { id: ids[i], parts: [part(n * 600 + 1, n * 600 + 600, i)] });
  }));
  for (const number of numbers) expect(await stepsOf(number)).toEqual([[1, 600], [601, 1200], [1201, 1800], [1801, 2400]]);
});

it('takes the same thing twice without keeping it twice', async () => {
  const again = { id: 'game-one', start: start(), parts: [part(1, 600), part(601, 700)] };
  expect(await begin('game-one')).toBe(1);
  expect(await (await send('', again)).json()).toEqual({ number: 1 });
  await send('/1', { id: 'game-one', parts: [part(601, 700)] });
  expect(await stepsOf(1)).toEqual([[1, 600], [601, 700]]);
  expect(await readdir(games)).toEqual(['game-1.json']);
});

it('keeps only the end of a game that has no end', async () => {
  await begin('practice-1', 1000);
  await send('/1', { id: 'practice-1', parts: [part(601, 1200), part(1201, 1800)] });
  expect(await stepsOf(1)).toEqual([[601, 1200], [1201, 1800]]);
});

it('refuses other bodies, other numbers and somebody else\'s game, and writes nothing for them', async () => {
  const good = { id: 'game-one', start: start(), parts: [part(1, 600)] };
  const bad = [
    'null', '[]', '"text"', '{', {}, { ...good, id: '../../server' }, { ...good, parts: [] }, { ...good, parts: 'many' },
    { ...good, start: { ...start(), recipe: {} } }, { ...good, start: { ...start(), at: 'yesterday' } },
    { ...good, parts: [{ ...part(1, 600), from: 700 }] }, { ...good, parts: [{ ...part(1, 600), events: [{ type: 'goal' }] }] },
  ];
  for (const body of bad) expect((await send('', body)).status, JSON.stringify(body)).toBe(400);
  expect(await readdir(dir)).toEqual([]);

  await begin('game-one');
  const more = { id: 'game-one', parts: [part(601, 700)] };
  for (const path of ['/0', '/01', '/1.5', '/-1', '/1e2', '/..%2F..%2Fserver', '/one']) expect((await send(path, more)).status, path).toBe(400);
  expect((await send('/2', more)).status).toBe(404);
  expect((await send('/1', { ...more, id: 'game-two' })).status).toBe(409);
  expect((await send('/1', { id: 'game-one', parts: [{}] })).status).toBe(400);
  expect((await fetch(`${base}/7`)).status).toBe(404);
  expect(await stepsOf(1)).toEqual([[1, 600]]);
});

it('keeps the last hundred, and touches no file that is not one of its own', async () => {
  await mkdir(games);
  const others = ['game-1.json.bak', 'game-01.json', 'game-x.json', 'my-game-2.json', 'notes.txt', 'Game-3.json'];
  for (const name of others) await writeFile(join(games, name), 'mine');
  await mkdir(join(games, 'game-4.json'));
  for (let number = 5; number <= 104; number++) await writeFile(join(games, `game-${number}.json`), 'old');

  expect(await begin('game-new')).toBe(105);
  const left = await readdir(games);
  expect(left).toEqual(expect.arrayContaining([...others, 'game-4.json', 'game-6.json', 'game-104.json', 'game-105.json']));
  expect(left).not.toContain('game-5.json');
  expect(left).toHaveLength(others.length + 1 + 100);
  // One that cannot be read is not a reason to show none.
  expect(await (await fetch(base)).json()).toMatchObject([{ number: 105 }]);
});

it('says so when it cannot write, and goes on afterwards', async () => {
  await writeFile(games, 'a file where the folder should be');
  expect((await send('', { id: 'game-one', start: start(), parts: [part(1, 600)] })).status).toBe(500);
  await rm(games);
  expect(await begin('game-one')).toBe(1);
});
