import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createApp } from '../../server/app.ts';

let dir: string;
let server: Server;
let base: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'kick-and-dunk-'));
  server = createApp({ contentDir: join(dir, 'content'), assetsDir: join(dir, 'assets'), gamesDir: join(dir, 'games'), distDir: join(dir, 'dist') }).listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  await new Promise((done) => server.close(done));
  await rm(dir, { recursive: true, force: true });
});

const wav = (sound: string) => `RIFF\0\0\0\0WAVE${sound}`;
const send = (name: string, body: string) =>
  fetch(`${base}/api/recordings/${name}`, { method: 'POST', headers: { 'content-type': 'audio/wav' }, body });

it('saves a recording that the page can then play', async () => {
  const answer = await send('voice-goal', wav('GOAL'));
  expect(answer.status).toBe(201);
  expect(await answer.json()).toEqual({ file: 'voice-goal-1.wav' });
  expect(await (await fetch(`${base}/audio/voice-goal-1.wav`)).text()).toBe(wav('GOAL'));
});

it('gives each one its own number and never replaces one', async () => {
  await send('voice-goal', wav('first'));
  expect(await (await send('voice-goal', wav('second'))).json()).toEqual({ file: 'voice-goal-2.wav' });
  expect(await readFile(join(dir, 'assets', 'audio', 'voice-goal-1.wav'), 'latin1')).toBe(wav('first'));
});

it('refuses other names, other folders and other kinds of file', async () => {
  expect((await send('music-funky-house', wav('x'))).status).toBe(400);
  expect((await send('voice-..%2F..%2Fserver', wav('x'))).status).toBe(400);
  expect((await send('voice-goal', '<script>')).status).toBe(400);
  expect(await readdir(dir)).toEqual([]);
});
