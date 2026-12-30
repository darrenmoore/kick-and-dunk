import { cfg } from '../../content/config.ts';
import { PARTS, type Person, type Things } from './person.ts';
import { askServer, type Copies } from './server.ts';
import { asRead, idsIn, isSameTexts, keepBefore, knownIn, lastIn, nameOf, peopleIn, readTexts, type Store, type Texts, withPeople, writeTexts } from './stores.ts';
import { agree, hasSame, isSame, isSomebodyElse, type Known, meet, thingsOf, together, whole } from './together.ts';

/** How long the server is left alone after it did not answer. */
const QUIET_MS = 30_000;

/**
 * Keeps a copy of everybody on the server. The game keeps things in the browser as if this were not here, so this looks there for what has changed.
 * How it decides is in together.ts.
 */
export function createCopy(store: Store, server: Copies, now: () => number = Date.now) {
  /** What was in the browser when this last looked. */
  let seen: Texts = readTexts(store);
  /** What the game itself remembers. It reads only once, so this gets old when another tab or the server brings something newer. */
  let memory: Texts = asRead(seen);
  /** Somebody else has their id on the server. That is settled the next time the game opens. */
  const strangers = new Set<string>();
  const onTheirWay = new Map<string, Promise<void>>();
  let quietUntil = 0;

  function write(to: Texts, isFromServer = false) {
    if (isFromServer && !isSameTexts(to, readTexts(store))) keepBefore(store);
    writeTexts(store, to, now());
    seen = to;
  }

  /** Before anything has read the browser's stores. `mayMove`: no other tab has either. */
  async function open(mayMove: boolean): Promise<void> {
    const there = await server.all();
    if (!there) quietUntil = now() + QUIET_MS;
    // Nothing may wait from here on, or another tab could change something in between.
    const texts = readTexts(store);
    const known = knownIn(texts);
    const here = peopleIn(texts);
    for (const [id, before] of known) here.set(id, whole(here.get(id) ?? {}, before));
    const met = meet({ here, there, known, last: lastIn(texts), ever: idsIn(store).all, most: cfg('profiles.most'), mayMove, now: now() });
    write(withPeople(texts, met.people, met.known, met.last), there !== undefined);
    memory = asRead(seen);
    for (const [id, them] of there ?? []) if (isSomebodyElse(met.people.get(id), them, met.known.get(id))) strangers.add(id);
  }

  /**
   * Notices what has changed. What the game writes from an old memory is put right again: only what differs from that memory is new. `theirs` is the
   * one text that another tab has just written. The others are left for later then, because they may be from that tab too.
   */
  function look(theirs?: keyof Texts): void {
    const all = readTexts(store);
    const texts = theirs ? { ...seen, [theirs]: all[theirs], known: all.known } : all;
    if (isSameTexts(texts, seen)) return;
    const [here, before, remembered] = [peopleIn(texts), peopleIn(seen), peopleIn(theirs ? seen : memory)];
    if (!theirs) {
      const own = { ...memory };
      for (const name of [...PARTS, 'who'] as const) if (texts[name] !== seen[name]) own[name] = texts[name];
      memory = own;
    }
    // Also what was known before, or everybody would look like somebody else when the browser was wiped just now.
    const known = new Map([...knownIn(seen), ...knownIn(texts)]);
    const people = new Map<string, Things>();
    for (const id of new Set([...before.keys(), ...here.keys()])) {
      const was = before.get(id) ?? {};
      const is = together(here.get(id) ?? {}, was, remembered.get(id) ?? {}, () => true);
      people.set(id, is);
      const mine = known.get(id);
      const parts = ([...PARTS, 'gone'] as const).filter((part) => !isSame(is[part], was[part]));
      if (mine && parts.length) known.set(id, { ...mine, changed: { ...mine.changed, ...Object.fromEntries(parts.map((part) => [part, now()])) } });
    }
    const next = withPeople(texts, people, known);
    write(theirs ? { ...all, [theirs]: next[theirs], known: next.known } : next);
    seen = next;
  }

  /** Another tab wrote this. When something else is there by now, that is this tab's own, or the next to be heard. */
  function hear(key: string | null, text: string | null): void {
    const name = nameOf(key);
    if (name && readTexts(store)[name] === text) look(name);
  }

  function remember(id: string, known: Known) {
    const texts = readTexts(store);
    write(withPeople(texts, new Map(), knownIn(texts).set(id, known)));
  }

  /** Until the server has what is here. It answers with its own copy when that is newer, so looking for one and saving are a single step. */
  async function send(id: string): Promise<void> {
    for (let tries = 0; tries < 5; tries++) {
      look();
      const texts = readTexts(store);
      const time = now();
      const before = knownIn(texts).get(id);
      const things = thingsOf(whole(peopleIn(texts).get(id) ?? {}, before));
      const mine: Known = { ...before ?? { save: 0, things, isUnsure: true, changed: Object.fromEntries([...PARTS, 'gone'].map((part) => [part, time])) } };
      if (!mine.isUnsure && hasSame(things, mine.things)) return;
      if (things.player) mine.born ??= `${time}-${Math.random().toString(36).slice(2)}`;
      // Before it is sent: when the answer gets lost, this still says that whoever is there now is the same person.
      if (mine.born !== before?.born || !before) remember(id, mine);
      const sent: Person = { save: mine.save + 1, born: mine.born, ...things, changed: mine.changed };
      const answer = await server.keep(id, sent);
      if (!answer) {
        quietUntil = now() + QUIET_MS;
        return;
      }
      look();
      const after = readTexts(store);
      const latest = knownIn(after).get(id) ?? mine;
      const here = whole(peopleIn(after).get(id) ?? {}, latest);
      if (answer === 'kept') {
        if (latest.save < sent.save) remember(id, { ...latest, save: sent.save, things, isUnsure: false });
      } else if (isSomebodyElse(here, answer, latest)) {
        strangers.add(id);
        return;
      } else {
        const met = agree(here, answer, latest);
        write(withPeople(after, new Map([[id, met.things]]), knownIn(after).set(id, met.known)), true);
      }
    }
  }

  /** Sends whatever the server does not have yet. `isLast`: the page may be closing, so also to a server that did not answer just now. */
  async function sendAll(isLast = false): Promise<void> {
    if (!isLast && now() < quietUntil) return;
    const texts = readTexts(store);
    const known = knownIn(texts);
    for (const [id, things] of peopleIn(texts)) {
      const mine = known.get(id);
      if (strangers.has(id) || onTheirWay.has(id) || (mine && !mine.isUnsure && hasSame(whole(things, mine), mine.things))) continue;
      onTheirWay.set(id, send(id).finally(() => onTheirWay.delete(id)));
    }
    await Promise.all(onTheirWay.values());
  }

  return { open, look, hear, sendAll };
}

/** Whether there is a page with somebody in front of it. A browser driven by a script would otherwise play as her. */
export const isForSomebody = (): boolean => typeof window !== 'undefined' && typeof document !== 'undefined' && !navigator.webdriver;

const LOOK_MS = 1000;
/** Longer than another tab takes to open. */
const SHARE_MS = 3000;

/** Fetches the server's copies, and goes on when they are here or when it takes too long. Never throws, because the game has to open. */
export async function startCopying(): Promise<void> {
  try {
    const copy = createCopy(localStorage, askServer());
    // Every open game holds this lock together with the others, so whoever can have it alone is the only one.
    const share = () => new Promise<void>((isShared, fail) => {
      navigator.locks.request('kick-and-dunk', { mode: 'shared', signal: AbortSignal.timeout(SHARE_MS) }, () => {
        isShared();
        return new Promise(() => {});
      }).catch(fail);
    });
    let shared: Promise<void> | undefined;
    await navigator.locks.request('kick-and-dunk', { ifAvailable: true }, async (lock) => {
      if (!lock) return;
      await copy.open(true);
      // Asked for while it still has the other one, so that nobody can be alone in between.
      shared = share();
    });
    if (shared) await shared;
    else {
      // Another tab may be giving somebody a new id just now, and what this one reads has to be from after that.
      await share();
      await copy.open(false);
    }

    const stop = (error: unknown) => {
      clearInterval(timer);
      isStopped = true;
      console.warn('The copy on the server stops until the game opens again:', error);
    };
    let isStopped = false;
    const unlessStopped = (work: () => void) => {
      if (isStopped) return;
      try {
        work();
      } catch (error) {
        stop(error);
      }
    };
    const check = (isLast: boolean) => unlessStopped(() => {
      copy.look();
      copy.sendAll(isLast).catch(stop);
    });
    const timer = setInterval(() => check(false), LOOK_MS);
    window.addEventListener('storage', ({ key, newValue }) => unlessStopped(() => copy.hear(key, newValue)));
    window.addEventListener('pagehide', () => check(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) check(true); });
  } catch (error) {
    console.warn('There is no copy on the server:', error);
  }
}
