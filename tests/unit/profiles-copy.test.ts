import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server/app.ts';
import { newCharacter } from '../../src/content/character.ts';
import { cfg } from '../../src/content/config.ts';
import { createProgress } from '../../src/game/campaign/progress.ts';
import { createMyPlayer, lookFrom, type MyLook } from '../../src/game/my_player/kept.ts';
import { createCopy } from '../../src/game/profiles/copy.ts';
import { createProfiles } from '../../src/game/profiles/profiles.ts';
import { askServer, type Copies } from '../../src/game/profiles/server.ts';
import { idsIn, type Store } from '../../src/game/profiles/stores.ts';
import { createWho } from '../../src/game/profiles/who.ts';
import { createLearnt } from '../../src/game/training/kept.ts';

const PLAYER = 'kick-and-dunk.my-player';
const CAMPAIGN = 'kick-and-dunk.campaign';
const TRAINING = 'kick-and-dunk.training';
const WHO = 'kick-and-dunk.profiles';
const COPIES = 'kick-and-dunk.copies';
const BEFORE = 'kick-and-dunk.before-copies';

const realFetch = globalThis.fetch;
vi.setConfig({ testTimeout: 60_000 });

let dir: string;
let port = 0;
let server: Server | undefined;
let time = 0;

const turnOn = async () => {
  server = createApp({ contentDir: dir, assetsDir: join(dir, 'assets'), gamesDir: join(dir, 'games'), distDir: join(dir, 'dist') }).listen(port, '127.0.0.1');
  await new Promise((done) => server?.once('listening', done));
  port = (server.address() as AddressInfo).port;
};
const turnOff = async () => {
  server?.closeAllConnections();
  await new Promise((done) => (server ? server.close(done) : done(undefined)));
  server = undefined;
};

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'kick-and-dunk-'));
  port = 0;
  time = 1_000_000;
  await turnOn();
});
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await turnOff();
  await rm(dir, { recursive: true, force: true });
});

interface Browser extends Store { all: Map<string, string> }
/** What one browser keeps at one address. */
function browser(first: Record<string, unknown> = {}): Browser {
  const all = new Map(Object.entries(first).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
  return { all, getItem: (key) => all.get(key) ?? null, setItem: (key, value) => void all.set(key, value), removeItem: (key) => void all.delete(key) };
}
/** With all the time it needs, because a busy computer must not look like a server that is off. */
const real = (): Copies => askServer(`http://127.0.0.1:${port}`, 30_000);

/** Opens the game in a tab: the copy first, and then the game's own stores, which read once. */
async function open(store: Browser, { mayMove = true, copies = real() }: { mayMove?: boolean; copies?: Copies } = {}) {
  time += 1000;
  const copy = createCopy(store, copies, () => time);
  await copy.open(mayMove);
  const who = createWho(() => store);
  const looks = createMyPlayer(() => store, who.now);
  const tour = createProgress(() => store, who.now);
  const learnt = createLearnt(() => store, who.now);
  who.last();
  looks.ids();
  tour.now();
  learnt.now();
  const profiles = createProfiles(looks, who, () => idsIn(store));
  return {
    who, looks, tour, learnt, profiles, copy, store,
    /** What happens every second. */
    async tick(ms = 1000) {
      time += ms;
      copy.look();
      await copy.sendAll();
    },
    /** What another tab wrote under this key has arrived. */
    hear: (key: string) => copy.hear(key, store.getItem(key)),
  };
}
type Tab = Awaited<ReturnType<typeof open>>;
const called = (name: string, more: Partial<MyLook> = {}): MyLook => ({ ...lookFrom(newCharacter()), name, ...more });
const names = ({ profiles }: Tab) => profiles.all().map(({ name }) => name);
function add({ profiles, tour, learnt }: Tab, name: string, stamps: string[] = [], stars = 0): string {
  const { id } = profiles.add(called(name));
  profiles.play(id);
  for (const stamp of stamps) tour.won(stamp);
  if (stars) learnt.earned('pass', stars);
  return id;
}
/** Everything of whoever is called this, by whatever id. */
function thingsOf({ profiles, store }: Tab, name: string) {
  const id = profiles.all().find((each) => each.name === name)?.id ?? 'nobody';
  const part = (key: string) => (JSON.parse(store.getItem(key) ?? '{}') as Record<string, Record<string, unknown>>)[id];
  return { id, stamps: part(CAMPAIGN)?.stamps ?? [], stars: part(TRAINING)?.stars ?? {} };
}
const file = async (id: string) => JSON.parse(await readFile(join(dir, 'progress', `${id}.json`), 'utf8'));
const files = async () => (await readdir(join(dir, 'progress')).catch(() => [])).sort();

describe('the copy on the server', () => {
  it('brings everybody with all their things to another browser, and who played last stays where it was', async () => {
    const here = await open(browser());
    add(here, 'Sky', ['thailand'], 2);
    add(here, 'Ruby', ['japan'], 3);
    await here.tick();
    expect(await files()).toEqual(['one.json', 'p2.json']);

    const there = await open(browser());
    expect(names(there)).toEqual(['Sky', 'Ruby']);
    expect(thingsOf(there, 'Ruby')).toEqual({ id: 'p2', stamps: ['japan'], stars: { pass: 3 } });
    expect(there.profiles.last()).toEqual([]);
    expect(there.profiles.now()?.name).toBe('Sky');
  });

  it('writes nothing when nothing has changed', async () => {
    const here = await open(browser());
    add(here, 'Sky');
    await here.tick();
    const { save } = await file('one');
    await here.tick();
    await (await open(here.store)).tick();
    await (await open(browser())).tick();
    expect((await file('one')).save).toBe(save);
  });

  it('counts the newer change of a look, whichever browser opens first', async () => {
    const [left, right] = [browser(), browser()];
    const first = await open(left);
    add(first, 'Sky');
    await first.tick();
    const second = await open(right);
    second.looks.keepFor('one', called('Zoom', { number: 9 }));
    await second.tick();
    expect(await open(left).then(names)).toEqual(['Zoom']);
    expect((await file('one')).save).toBe(2);
  });

  // Whichever of them reaches the server first.
  it.each([['newer', [1, 0, 1]], ['older', [0, 1, 0]]] as const)('puts together what both sides did while the server was off, when the %s one comes first', async (_which, order) => {
    const [left, right] = [browser(), browser()];
    add(await open(left), 'Sky', ['thailand'], 1);
    await (await open(left)).tick();
    await open(right);
    await turnOff();

    const one = await open(left);
    one.tour.won('japan', 'dodge');
    one.tour.learnt('dodge');
    one.learnt.earned('pass', 3);
    one.looks.keep(called('Older'));
    await one.tick();
    const two = await open(right);
    two.tour.won('usa', 'slam-dunk');
    two.tour.goldFor('usa');
    two.learnt.earned('pass', 2);
    two.learnt.earned('shoot', 1);
    two.looks.keep(called('Newer'));
    await two.tick();

    await turnOn();
    for (const i of order) await (await open([left, right][i]!)).tick();
    for (const store of [left, right]) {
      const tab = await open(store);
      expect(names(tab)).toEqual(['Newer']);
      expect([...tab.tour.now().stamps].sort()).toEqual(['japan', 'thailand', 'usa']);
      expect(tab.tour.now()).toMatchObject({ gold: ['usa'], moves: ['dodge'], at: 'usa' });
      // Or a slam dunk that she has not learnt yet would be hers by itself.
      expect([...tab.tour.now().toLearn].sort()).toEqual(['dodge', 'slam-dunk']);
      expect(tab.learnt.now()).toMatchObject({ stars: { pass: 3, shoot: 1 } });
    }
  });

  it('keeps a new name from one side and a new number from the other', async () => {
    const [left, right] = [browser(), browser()];
    const one = await open(left);
    add(one, 'Sky');
    await one.tick();
    const two = await open(right);
    two.looks.keepFor('one', called('Sky', { number: 9 }));
    await two.tick();
    one.looks.keepFor('one', called('Zoom'));
    await one.tick();
    expect((await file('one')).player).toMatchObject({ name: 'Zoom', number: 9 });
  });

  it('keeps the team that one side made and the number that the other changed', async () => {
    const [left, right] = [browser(), browser()];
    const one = await open(left);
    add(one, 'Sky');
    await one.tick();
    const two = await open(right);
    const cats = { name: 'Thunder Cats', badge: 'cat', color: 'purple' };
    two.looks.keepClub('one', cats);
    await two.tick();
    one.looks.keepFor('one', called('Sky', { number: 9 }));
    await one.tick();
    expect((await file('one')).player).toMatchObject({ number: 9, club: cats });
  });

  it('gets what was done with both open at once', async () => {
    const [left, right] = [browser(), browser()];
    const one = await open(left);
    add(one, 'Sky');
    await one.tick();
    const two = await open(right);
    two.tour.won('japan');
    await two.tick();
    one.tour.won('usa');
    await one.tick();
    expect((await file('one')).campaign.stamps.sort()).toEqual(['japan', 'usa']);
  });

  it('knows its own person again when the answer to the first save was lost', async () => {
    const store = browser();
    const deaf: Copies = { all: real().all, async keep(id, person) { await real().keep(id, person); return undefined; } };
    const first = await open(store, { copies: deaf });
    add(first, 'Sky');
    await first.tick();
    first.tour.won('japan');
    const again = await open(store);
    await again.tick();
    expect(names(again)).toEqual(['Sky']);
    expect((await file('one')).campaign.stamps).toEqual(['japan']);
  });

  it('gives a browser back what it has lost, all of it or a part', async () => {
    const store = browser();
    const first = await open(store);
    add(first, 'Sky', ['japan'], 2);
    await first.tick();
    store.all.delete(TRAINING);
    store.all.set(CAMPAIGN, 'not json');
    vi.spyOn(console, 'warn').mockReturnValue();
    const again = await open(store);
    await again.tick();
    expect(thingsOf(again, 'Sky')).toMatchObject({ stamps: ['japan'], stars: { pass: 2 } });
    expect([...store.all].some(([key, text]) => key.startsWith(`${CAMPAIGN}.broken-`) && text === 'not json')).toBe(true);
    store.all.clear();
    expect(thingsOf(await open(store), 'Sky')).toMatchObject({ stamps: ['japan'], stars: { pass: 2 } });
  });

  it('makes a file that is broken or gone again from what is here', async () => {
    vi.spyOn(console, 'warn').mockReturnValue();
    const store = browser();
    const first = await open(store);
    add(first, 'Sky', ['japan']);
    await first.tick();
    await writeFile(join(dir, 'progress', 'one.json'), 'oops');
    await (await open(store)).tick();
    expect(await files()).toEqual(['one.broken-1.json', 'one.json']);
    expect((await file('one')).campaign.stamps).toEqual(['japan']);
  });

  it('takes what a grown-up has changed in a file', async () => {
    const store = browser();
    const first = await open(store);
    add(first, 'Sky');
    add(first, 'Ruby');
    first.profiles.takeAway('one');
    await first.tick();
    expect((await file('one')).gone).toBe(true);
    await writeFile(join(dir, 'progress', 'one.json'), JSON.stringify({ ...await file('one'), gone: false }));
    expect(names(await open(store))).toEqual(['Sky', 'Ruby']);
  });

  it('brings somebody back when a grown-up has taken the whole line out', async () => {
    const store = browser();
    const first = await open(store);
    add(first, 'Sky');
    first.profiles.takeAway('one');
    await first.tick();
    await writeFile(join(dir, 'progress', 'one.json'), JSON.stringify({ ...await file('one'), gone: undefined }));
    expect(names(await open(store))).toEqual(['Sky']);
  });
});

describe('somebody taken away', () => {
  it('stays away in the other browser too, with their things kept, and whoever is left plays', async () => {
    const [left, right] = [browser(), browser()];
    const one = await open(left);
    add(one, 'Sky', ['japan']);
    add(one, 'Ruby');
    await one.tick();
    const two = await open(right);
    two.profiles.play('one');
    await two.tick();
    one.profiles.takeAway('one');
    await one.tick();
    const again = await open(right);
    await again.tick();
    expect(names(again)).toEqual(['Ruby']);
    expect(again.profiles.now()?.name).toBe('Ruby');
    expect(await file('one')).toMatchObject({ gone: true, campaign: { stamps: ['japan'] } });
  });

  it('comes back everywhere when a grown-up takes the id out of `gone`', async () => {
    const [left, right] = [browser(), browser()];
    const one = await open(left);
    add(one, 'Sky');
    add(one, 'Ruby');
    one.profiles.takeAway('one');
    await one.tick();
    await open(right);
    left.setItem(WHO, '{"last":["p2"],"gone":[]}');
    await (await open(left)).tick();
    expect(names(await open(right))).toEqual(['Sky', 'Ruby']);
  });
});

describe('two browsers that have never met', () => {
  async function before() {
    await turnOff();
    const [left, right] = [browser(), browser()];
    const one = await open(left);
    add(one, 'Sky', ['japan'], 1);
    add(one, 'Ruby', ['usa'], 2);
    const two = await open(right);
    add(two, 'Flash', ['brazil'], 3);
    two.profiles.play(add(two, 'Bia', ['egypt']), 'one');
    // As it was before there was a copy.
    for (const store of [left, right]) store.all.delete(COPIES);
    await turnOn();
    await (await open(left)).tick();
    return { left, right };
  }

  it('both keep everybody, those who came second under new ids in every store', async () => {
    const { left, right } = await before();
    const was = Object.fromEntries([PLAYER, CAMPAIGN, TRAINING, WHO].map((key) => [key, right.getItem(key)]));
    const two = await open(right);
    await two.tick();
    expect(two.profiles.now()?.name).toBe('Bia');
    expect(two.profiles.last().map(({ name }) => name)).toEqual(['Bia', 'Flash']);
    for (const tab of [two, await open(left)]) {
      expect(names(tab).sort()).toEqual(['Bia', 'Flash', 'Ruby', 'Sky']);
      expect(thingsOf(tab, 'Sky')).toEqual({ id: 'one', stamps: ['japan'], stars: { pass: 1 } });
      expect(thingsOf(tab, 'Ruby')).toEqual({ id: 'p2', stamps: ['usa'], stars: { pass: 2 } });
      expect(thingsOf(tab, 'Flash')).toMatchObject({ stamps: ['brazil'], stars: { pass: 3 } });
      expect(thingsOf(tab, 'Bia')).toMatchObject({ stamps: ['egypt'], stars: {} });
    }
    expect(JSON.parse(right.getItem(BEFORE) ?? '')).toEqual(was);
    await (await open(right)).tick();
    expect(JSON.parse(right.getItem(BEFORE) ?? '')).toEqual(was);
    expect(await files()).toHaveLength(4);
  });

  it('gives nobody a new id while another tab is open, and leaves both alone until the next time', async () => {
    const { right } = await before();
    const two = await open(right, { mayMove: false });
    await two.tick();
    expect(names(two)).toEqual(['Flash', 'Bia']);
    expect((await file('one')).player.name).toBe('Sky');
    expect(names(await open(right)).sort()).toEqual(['Bia', 'Flash', 'Ruby', 'Sky']);
  });

  it('leaves both alone also when the server turns up during play', async () => {
    const { right } = await before();
    await turnOff();
    const two = await open(right);
    await turnOn();
    await two.tick(60_000);
    expect(names(two)).toEqual(['Flash', 'Bia']);
    expect((await file('one')).player.name).toBe('Sky');
    expect(names(await open(right)).sort()).toEqual(['Bia', 'Flash', 'Ruby', 'Sky']);
  });

  it('keeps who plays here when nobody has ever been chosen, as before there were profiles', async () => {
    await before();
    const old = browser({ [PLAYER]: { one: called('Ruby') }, [CAMPAIGN]: { one: { stamps: ['egypt'], losses: {} } } });
    const tab = await open(old);
    expect(tab.profiles.now()?.name).toBe('Ruby');
    expect(tab.tour.now().stamps).toEqual(['egypt']);
  });

  // What was done without a player of one's own is copied as well, and then two browsers can each make somebody of it.
  it.each([['at the next opening', false], ['during play', true]])('both stay when each has made a player for the same stars, found %s', async (_when, isOn) => {
    const [left, right] = [browser(), browser()];
    const one = await open(left);
    one.tour.won('japan');
    await one.tick();
    const two = await open(right);
    add(two, 'Ruby', ['usa']);
    await two.tick();
    if (!isOn) await turnOff();
    add(one, 'Sky', ['egypt']);
    await one.tick();
    expect((isOn ? await file('one') : { player: { name: 'Ruby' } }).player.name).toBe('Ruby');
    if (!isOn) await turnOn();
    const again = await open(left);
    await again.tick();
    expect(names(again).sort()).toEqual(['Ruby', 'Sky']);
    expect(again.profiles.now()?.name).toBe('Sky');
    expect(thingsOf(again, 'Sky').stamps).toEqual(['japan', 'egypt']);
    expect(thingsOf(await open(right), 'Ruby').stamps).toEqual(['japan', 'usa']);
  });

  it('is still one person when the first look was sent and no answer came', async () => {
    const store = browser();
    let isDeaf = false;
    const copies: Copies = { all: () => real().all(), async keep(id, person) { const answer = await real().keep(id, person); return isDeaf ? undefined : answer; } };
    const tab = await open(store, { copies });
    tab.tour.won('japan');
    await tab.tick();
    isDeaf = true;
    add(tab, 'Sky');
    await tab.tick();
    tab.looks.keepFor('one', called('Sky', { number: 9 }));
    expect((await file('one')).player.name).toBe('Sky');
    const again = await open(store);
    await again.tick();
    expect(names(again)).toEqual(['Sky']);
    expect((await file('one')).player.number).toBe(9);
  });

  it('are one person when everything is the same', async () => {
    const { left } = await before();
    const twin = browser(Object.fromEntries([PLAYER, CAMPAIGN, TRAINING, WHO].map((key) => [key, left.getItem(key) ?? ''])));
    const tab = await open(twin);
    await tab.tick();
    expect(names(tab)).toEqual(['Sky', 'Ruby']);
    expect((await file('one')).save).toBe(1);
  });

  it('puts stars from before there were profiles together with whoever has that id', async () => {
    await before();
    const old = browser({ [TRAINING]: { one: { stars: { shoot: 2 }, asked: true } }, [CAMPAIGN]: { one: { stamps: ['egypt'], losses: {} } } });
    const tab = await open(old);
    expect(names(tab)).toEqual(['Sky', 'Ruby']);
    expect(thingsOf(tab, 'Sky')).toEqual({ id: 'one', stamps: ['japan', 'egypt'], stars: { pass: 1, shoot: 2 } });
  });

  it('shows no more than fit, never without whoever played last here, and deletes nobody', async () => {
    const most = cfg('profiles.most');
    const [left, right] = [browser(), browser()];
    const one = await open(left);
    for (let i = 0; i < most; i++) add(one, `L${i}`, ['japan']);
    await one.tick();
    await turnOff();
    const two = await open(right);
    add(two, 'Last');
    await turnOn();
    const met = await open(right);
    await met.tick();
    expect(met.profiles.now()?.name).toBe('Last');
    expect(met.profiles.all()).toHaveLength(most);
    expect(met.looks.ids()).toHaveLength(most + 1);
    expect(await files()).toHaveLength(most + 1);
    expect(names(await open(left)).sort()).toEqual(names(met).sort());
  });
});

describe('two tabs of one browser', () => {
  it('an old look in memory does not undo a newer one, and nothing earned is lost', async () => {
    const store = browser();
    const old = await open(store);
    add(old, 'Sky');
    const ruby = add(old, 'Ruby');
    await old.tick();
    const other = await open(store, { mayMove: false });
    other.looks.keepFor('one', called('Zoom', { number: 9 }));
    other.profiles.play('one');
    other.tour.won('japan');
    await other.tick();
    for (const key of [PLAYER, WHO, CAMPAIGN, COPIES]) old.hear(key);

    // Each writes everybody from memory, where Sky still is as before.
    old.looks.keepFor(ruby, called('Rubina'));
    old.tour.won('usa');
    await old.tick();
    const again = await open(store);
    expect(names(again)).toEqual(['Zoom', 'Rubina']);
    expect(again.tour.now().stamps).toEqual(expect.arrayContaining(['japan']));
    expect((await file('one')).player).toMatchObject({ name: 'Zoom', number: 9 });
  });

  it('an old look in memory does not undo a newer one either while both tabs hear of everything at once', async () => {
    const store = browser();
    const old = await open(store);
    add(old, 'Sky');
    const ruby = add(old, 'Ruby');
    await old.tick();
    const other = await open(store, { mayMove: false });
    other.looks.keepFor('one', called('Zoom'));
    old.hear(PLAYER);
    await other.tick();
    old.hear(COPIES);

    old.looks.keepFor(ruby, called('Rubina'));
    // Before the old one has had time to put its own text right.
    other.hear(PLAYER);
    await other.tick();
    old.hear(COPIES);
    await old.tick();
    other.hear(PLAYER);
    await other.tick();
    expect(names(await open(store))).toEqual(['Zoom', 'Rubina']);
    expect((await file('one')).player.name).toBe('Zoom');
  });

  it('nobody is there twice when everything in the browser is wiped during play', async () => {
    const store = browser();
    const tab = await open(store);
    add(tab, 'Sky', ['japan']);
    await tab.tick();
    store.all.clear();
    tab.tour.won('usa');
    await tab.tick();
    const again = await open(store);
    expect(names(again)).toEqual(['Sky']);
    expect([...again.tour.now().stamps].sort()).toEqual(['japan', 'usa']);
    expect((await file('one')).campaign.stamps.sort()).toEqual(['japan', 'usa']);
  });

  it('two who are added at once in the second tab take nobody\'s place', async () => {
    const store = browser();
    const [one, two] = [await open(store), await open(store, { mayMove: false })];
    add(one, 'Sky');
    await one.tick();
    add(two, 'Ruby');
    add(two, 'Flash');
    two.hear(PLAYER);
    await two.tick();
    expect(names(await open(store))).toEqual(['Sky', 'Ruby', 'Flash']);
  });

  it('somebody taken away in one does not come back through the other', async () => {
    const store = browser();
    const old = await open(store);
    add(old, 'Sky');
    add(old, 'Ruby');
    await old.tick();
    const other = await open(store, { mayMove: false });
    other.profiles.takeAway('one');
    await other.tick();
    old.hear(WHO);
    old.profiles.play('p2');
    await old.tick();
    expect(names(await open(store))).toEqual(['Ruby']);
  });

  it('dressing up and back again in one tab stays as it was put', async () => {
    const tab = await open(browser());
    add(tab, 'Sky');
    await tab.tick();
    tab.looks.keep(called('Zoom'));
    await tab.tick();
    tab.looks.keep(called('Sky'));
    await tab.tick();
    expect((await file('one')).player.name).toBe('Sky');
  });

  it('gives two new people two ids', async () => {
    const store = browser();
    const [one, two] = [await open(store), await open(store, { mayMove: false })];
    add(one, 'Sky');
    await one.tick();
    two.hear(PLAYER);
    add(two, 'Ruby');
    await two.tick();
    expect(names(await open(store))).toEqual(['Sky', 'Ruby']);
  });
});

describe('without a proper server', () => {
  const answers: Record<string, () => Response> = {
    'an old one': () => Response.json({ error: 'NOT_FOUND' }, { status: 404 }),
    'a page instead of data': () => new Response('<!doctype html><title>Hi</title>', { headers: { 'content-type': 'text/html' } }),
    'nonsense': () => Response.json({ one: { save: 'many' }, hello: 1 }),
    'a list': () => Response.json([]),
    'an error': () => Response.json({ error: 'FAILED' }, { status: 500 }),
  };
  it.each(Object.keys(answers))('plays on as usual with %s', async (kind) => {
    vi.stubGlobal('fetch', () => Promise.resolve(answers[kind]!()));
    const store = browser({ [PLAYER]: { one: called('Sky') }, [TRAINING]: '{"one":{"asked":true}}' });
    const was = [...store.all];
    const tab = await open(store);
    await tab.tick();
    for (const [key, text] of was) expect(store.getItem(key)).toBe(text);
    add(tab, 'Ruby', ['japan']);
    await tab.tick();
    expect(names(await open(store))).toEqual(['Sky', 'Ruby']);
    expect(store.getItem(BEFORE)).toBeNull();
  });

  it('does not wait longer than a moment for one that never answers', async () => {
    vi.stubGlobal('fetch', (_: string, { signal }: { signal: AbortSignal }) => new Promise((_done, fail) => signal.addEventListener('abort', () => fail(signal.reason))));
    const limit = vi.spyOn(AbortSignal, 'timeout');
    const tab = await open(browser({ [PLAYER]: { one: called('Sky') } }), { copies: askServer() });
    expect(limit).toHaveBeenCalledWith(1500);
    expect(names(tab)).toEqual(['Sky']);
  });

  it('saves what was done meanwhile once it is back, and does not ask all the time until then', async () => {
    const store = browser();
    const asked = vi.fn();
    const copies: Copies = { all: () => real().all(), keep: (id, person) => { asked(); return real().keep(id, person); } };
    const tab = await open(store, { copies });
    add(tab, 'Sky');
    await tab.tick();
    await turnOff();
    asked.mockClear();
    tab.tour.won('japan');
    for (let second = 0; second < 10; second++) await tab.tick();
    expect(asked).toHaveBeenCalledTimes(1);
    await turnOn();
    await tab.tick(60_000);
    expect((await file('one')).campaign.stamps).toEqual(['japan']);
  });

  it('changes nothing at all when the browser has no room for all of it', async () => {
    const one = await open(browser());
    add(one, 'Sky', ['japan']);
    await one.tick();
    const store = browser({ [PLAYER]: { one: called('Flash') }, [CAMPAIGN]: { one: { stamps: ['usa'] } } });
    const was = [...store.all];
    const setItem = store.setItem;
    store.setItem = (key, value) => {
      if (key === CAMPAIGN && value !== was[1]?.[1]) throw new Error('Full');
      setItem(key, value);
    };
    await expect(open(store)).rejects.toThrow('Full');
    expect([...store.all].filter(([key]) => key !== BEFORE)).toEqual(was);
  });
});

describe('the page itself', () => {
  /** What a browser does with locks: several can share one, or somebody has it alone. */
  function createLocks() {
    let [sharing, isAlone] = [0, false];
    const waiting: (() => void)[] = [];
    async function request(_: string, { mode, ifAvailable }: { mode?: string; ifAvailable?: boolean }, work: (lock: unknown) => unknown) {
      if (mode === 'shared') {
        if (isAlone) await new Promise<void>((done) => waiting.push(done));
        sharing++;
        return work({});
      }
      if (!ifAvailable) throw new Error('Nothing else is used');
      if (sharing || isAlone) return work(null);
      isAlone = true;
      await work({});
      isAlone = false;
      for (const go of waiting.splice(0)) go();
      return undefined;
    }
    return { request };
  }

  /** Loads the profiles as the game does, in a page with this kind of browser. */
  async function load(isByScript: boolean, store: Browser, locks = createLocks(), until: () => Promise<void> = async () => {}) {
    const asked = vi.fn((path: string, options?: RequestInit) => until().then(() => realFetch(`http://127.0.0.1:${port}${path}`, options)));
    const [page, words] = [new EventTarget(), Object.assign(new EventTarget(), { hidden: false })];
    vi.stubGlobal('window', page).stubGlobal('document', words).stubGlobal('localStorage', store).stubGlobal('fetch', asked);
    vi.stubGlobal('navigator', { webdriver: isByScript, locks });
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    vi.resetModules();
    const { profiles } = await import('../../src/game/profiles/profiles.ts');
    return { asked, page, profiles };
  }
  afterEach(() => void vi.useRealTimers());

  it('asks and writes nothing in a browser driven by a script', async () => {
    const other = await open(browser());
    add(other, 'Sky');
    await other.tick();
    const was = await file('one');
    const store = browser();
    const { asked, page, profiles } = await load(true, store);
    expect(profiles.all()).toEqual([]);
    profiles.add(called('Robot'));
    page.dispatchEvent(new Event('pagehide'));
    vi.advanceTimersByTime(60_000);
    expect(asked).not.toHaveBeenCalled();
    expect([...store.all.keys()]).toEqual([PLAYER]);
    expect(await file('one')).toEqual(was);
  });

  it('waits for another tab that is just giving somebody a new id', async () => {
    const other = await open(browser());
    add(other, 'Sky');
    await other.tick();
    const [store, locks] = [browser({ [PLAYER]: { one: called('Ruby') } }), createLocks()];
    let answer = () => {};
    let first: ReturnType<typeof load> | undefined;
    await new Promise<void>((isAsking) => {
      first = load(false, store, locks, () => new Promise((done) => { answer = done; isAsking(); }));
    });
    const second = load(false, store, locks);
    // Long enough for the second one to open, if it did not wait.
    setTimeout(answer, 700);
    const tabs = await Promise.all([first, second]);
    for (const tab of tabs) expect(tab?.profiles.all().map(({ id, name }) => [id, name])).toEqual([['one', 'Sky'], ['p2', 'Ruby']]);
  });

  it('has the server\'s people before anything reads them, and sends what is new when the page closes', async () => {
    const other = await open(browser());
    add(other, 'Sky');
    await other.tick();
    const { page, profiles } = await load(false, browser());
    expect(profiles.all().map(({ name }) => name)).toEqual(['Sky']);
    profiles.add(called('Ruby'));
    page.dispatchEvent(new Event('pagehide'));
    await vi.waitFor(async () => expect((await file('p2')).player.name).toBe('Ruby'), 20_000);
  });
});
