import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app.ts';

let dir: string;
let server: Server;
let base: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'kick-and-dunk-'));
  server = createApp({ contentDir: join(dir, 'content'), assetsDir: join(dir, 'assets'), gamesDir: join(dir, 'games'), distDir: join(dir, 'dist') }).listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/content`;
});

afterEach(async () => {
  await new Promise((done) => server.close(done));
  await rm(dir, { recursive: true, force: true });
});

const put = (path: string, body: unknown) =>
  fetch(`${base}${path}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

describe('content routes', () => {
  it('saves a config to disk and loads the same values back', async () => {
    const config = { version: 1, jersey: 7 };

    const saved = await put('/characters/striker', config);

    expect(saved.status).toBe(204);
    const onDisk = await readFile(join(dir, 'content', 'characters', 'striker.json'), 'utf8');
    expect(JSON.parse(onDisk)).toEqual(config);
    expect(await (await fetch(`${base}/characters/striker`)).json()).toEqual(config);
    expect(await (await fetch(`${base}/characters`)).json()).toEqual(['striker']);
  });

  it('lists nothing for a kind with no files yet', async () => {
    expect(await (await fetch(`${base}/moves`)).json()).toEqual([]);
  });

  it('answers 404 for a config that does not exist', async () => {
    expect((await fetch(`${base}/characters/nobody`)).status).toBe(404);
  });

  it.each([
    ['a name that climbs out of the folder', '/characters/..%2F..%2Fescaped', 400],
    ['a Windows path separator', '/characters/..%5Cescaped', 400],
    ['a kind that is not on the list', '/secrets/escaped', 404],
  ])('refuses %s and writes nothing', async (_label, path, status) => {
    expect((await put(path, { bad: true })).status).toBe(status);
    expect(await readdir(dir)).toEqual([]);
  });

  it('refuses a body that is not an object', async () => {
    expect((await put('/characters/striker', [1, 2])).status).toBe(400);
  });
});
