import { afterEach, describe, expect, it, vi } from 'vitest';
import { createProgress, isChampion, nextPlace, openPlaces, placeAfter } from '../../src/game/campaign/progress.ts';

const KEY = 'kick-and-dunk.campaign';
const ORDER = ['thailand', 'japan', 'usa', 'brazil', 'final'];

/** What the browser keeps. */
function shelf(saved?: string) {
  const kept = new Map(saved === undefined ? [] : [[KEY, saved]]);
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
}

afterEach(() => vi.restoreAllMocks());

describe('where Next goes after a win', () => {
  it('is the first country she has not won, wherever she played', () => {
    expect(placeAfter(ORDER, { stamps: ['thailand', 'japan'] }, 'thailand')).toBe('usa');
  });
  it('is the one that comes after it when she has won them all, and round again after the last', () => {
    expect(placeAfter(ORDER, { stamps: ORDER }, 'thailand')).toBe('japan');
    expect(placeAfter(ORDER, { stamps: ORDER }, 'final')).toBe('thailand');
  });
});

describe('how far she is', () => {
  it('is still there the next day', () => {
    const store = shelf();
    const today = createProgress(() => store);
    today.won('thailand');
    today.goldFor('thailand');
    today.learnt('spin');
    today.notWon('japan');

    expect(createProgress(() => store).now()).toEqual({ stamps: ['thailand'], gold: ['thailand'], moves: ['spin'], toLearn: [], losses: { japan: 1 }, at: 'japan' });
  });

  it('knows which move came with a stamp, only when the stamp is new, and forgets none of them', () => {
    const store = shelf('{"one":{"stamps":["japan"],"gold":[],"moves":[],"losses":{}}}');
    const progress = createProgress(() => store);

    progress.won('japan', 'dodge');
    expect(progress.now().toLearn).toEqual([]);

    progress.won('thailand', 'wall-run');
    expect(progress.goldFor('thailand', 'bicycle-kick')).toBe(true);
    expect(progress.goldFor('thailand', 'bicycle-kick')).toBe(false);
    progress.learnt('wall-run');
    expect(createProgress(() => store).now()).toMatchObject({ stamps: ['japan', 'thailand'], moves: ['wall-run'], toLearn: ['wall-run', 'bicycle-kick'] });
  });

  it('has one stamp for a country that is won twice, and only the first is new', () => {
    const progress = createProgress(() => shelf());

    expect(progress.won('thailand')).toBe(true);
    expect(progress.won('thailand')).toBe(false);
    expect(progress.now().stamps).toEqual(['thailand']);
  });

  it('counts the losses in a row in each country, and a win ends the row', () => {
    const progress = createProgress(() => shelf());
    progress.notWon('japan');
    progress.notWon('japan');
    progress.notWon('usa');
    expect(progress.now().losses).toMatchObject({ japan: 2, usa: 1 });

    progress.won('japan');

    expect(progress.now().losses).toEqual({ usa: 1 });
  });

  it.each(['{oh no', 'null', '[]', '7', '{"one":"far"}', '{"one":{"stamps":"thailand","gold":[1,null],"losses":{"japan":"many"},"at":3}}'])('starts afresh with %s in the store, and can go on', (broken) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const progress = createProgress(() => shelf(broken));

    expect(progress.now()).toEqual({ stamps: [], gold: [], moves: [], toLearn: [], losses: {} });
    progress.won('thailand');
    expect(progress.now().stamps).toEqual(['thailand']);
  });

  it('keeps the stamps when only something else is broken', () => {
    expect(createProgress(() => shelf('{"one":{"stamps":["thailand",5,"thailand"],"losses":[]}}')).now().stamps).toEqual(['thailand']);
  });

  it('is remembered for as long as the page is open when nothing can be kept', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const progress = createProgress(() => { throw new Error('No store here'); });
    progress.won('thailand');

    expect(progress.now().stamps).toEqual(['thailand']);
  });

  it('is apart for each person, and one does not wipe out the other', () => {
    const store = shelf();
    createProgress(() => store, () => 'one').won('thailand');
    createProgress(() => store, () => 'two').notWon('thailand');

    expect(createProgress(() => store, () => 'one').now().stamps).toEqual(['thailand']);
    expect(createProgress(() => store, () => 'two').now()).toMatchObject({ stamps: [], losses: { thailand: 1 } });
  });
});

describe('where she can go', () => {
  it('is the first country at first, and the next one after each win', () => {
    expect(openPlaces(ORDER, { stamps: [] })).toEqual(['thailand']);
    expect(openPlaces(ORDER, { stamps: ['thailand', 'japan'] })).toEqual(['thailand', 'japan', 'usa']);
  });

  it('is everywhere once she has been round the world', () => {
    expect(openPlaces(ORDER, { stamps: ORDER })).toEqual(ORDER);
    expect(nextPlace(ORDER, { stamps: ORDER })).toBeUndefined();
  });

  it('leaves the cup with her when another country is added later', () => {
    const before = [{ id: 'thailand' }, { id: 'final', cup: true as const }];

    expect(isChampion(before, { stamps: ['thailand'] })).toBe(false);
    expect(isChampion([{ id: 'france' }, ...before], { stamps: ['thailand', 'final'] })).toBe(true);
  });
});
