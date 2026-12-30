import { afterEach, describe, expect, it, vi } from 'vitest';
import { newCharacter } from '../../src/content/character.ts';
import { cfg } from '../../src/content/config.ts';
import { matchTypeIds, team } from '../../src/content/lookup.ts';
import { repaired } from '../../src/game/arcade/choice.ts';
import { planArcade } from '../../src/game/arcade/plan.ts';
import { createProgress } from '../../src/game/campaign/progress.ts';
import { createMyPlayer, lookFrom } from '../../src/game/my_player/kept.ts';
import { createProfiles, profiles } from '../../src/game/profiles/profiles.ts';
import { createWho } from '../../src/game/profiles/who.ts';
import { matchFor } from '../../src/simulation/match_type.ts';

afterEach(() => void vi.restoreAllMocks());

/** A browser's store, which another page can open again. */
function createStore(first: Record<string, string> = {}) {
  const all = new Map(Object.entries(first));
  return { getItem: (key: string) => all.get(key) ?? null, setItem: (key: string, value: string) => void all.set(key, value) };
}
function open(store = createStore()) {
  const who = createWho(() => store);
  return { store, who, profiles: createProfiles(createMyPlayer(() => store, who.now), who), progress: createProgress(() => store, who.now) };
}
const called = (name: string) => ({ ...lookFrom(newCharacter()), name });
const names = (all: readonly { name: string }[]) => all.map(({ name }) => name);

describe('who plays on this computer', () => {
  it('is nobody at first, and everybody who was added after a reload, with whoever played last', () => {
    const { store, profiles: first } = open();
    expect(first.all()).toEqual([]);
    expect(first.now()).toBeUndefined();
    const [, ruby] = ['Sky', 'Ruby'].map((name) => first.add(called(name)));
    first.play(ruby!.id);

    const { profiles: again } = open(store);
    expect(names(again.all())).toEqual(['Sky', 'Ruby']);
    expect(again.now()?.name).toBe('Ruby');
  });

  it('is at most as many as fit in one row, and somebody taken away makes room', () => {
    const { profiles: all } = open();
    for (let i = 0; i < cfg('profiles.most'); i++) {
      expect(all.mayAdd()).toBe(true);
      all.add(called(`P${i}`));
    }
    expect(all.mayAdd()).toBe(false);
    all.takeAway(all.all()[2]!.id);
    expect(all.mayAdd()).toBe(true);
    expect(names(all.all())).toEqual(['P0', 'P1', 'P3', 'P4']);
  });

  it('never gives somebody new the things of somebody who was taken away', () => {
    const { profiles: all, progress } = open();
    const sky = all.add(called('Sky'));
    const ruby = all.add(called('Ruby'));
    all.play(ruby.id);
    progress.won('thailand');
    all.takeAway(ruby.id);
    all.play(sky.id);
    const flash = all.add(called('Flash'));
    all.play(flash.id);
    expect(flash.id).not.toBe(ruby.id);
    expect(progress.now().stamps).toEqual([]);
  });

  it('never uses an id again, also when some are missing in between', () => {
    const { profiles: all } = open(createStore({ 'kick-and-dunk.my-player': JSON.stringify({ one: called('Sky'), p4: called('Ruby') }) }));
    const { id } = all.add(called('Flash'));
    expect(id).toBe('p5');
    expect(names(all.all())).toEqual(['Sky', 'Ruby', 'Flash']);
  });

  it('starts with whatever was done before there were profiles', () => {
    const { profiles: all, progress } = open();
    progress.won('thailand');
    all.play(all.add(called('Sky')).id);
    expect(progress.now().stamps).toEqual(['thailand']);
    all.play(all.add(called('Ruby')).id);
    expect(progress.now().stamps).toEqual([]);
  });

  it('is the player somebody had made already', () => {
    const store = createStore({ 'kick-and-dunk.my-player': JSON.stringify({ one: called('Zoom') }) });
    expect(open(store).profiles.now()?.name).toBe('Zoom');
  });

  it('remembers the second person while somebody plays alone, and never has one person twice', () => {
    const { profiles: all } = open();
    const [sky, ruby, flash] = ['Sky', 'Ruby', 'Flash'].map((name) => all.add(called(name)).id);
    all.play(sky!, ruby!);
    all.play(flash!);
    expect(names(all.last())).toEqual(['Flash', 'Ruby']);
    all.play(ruby!);
    expect(names(all.last())).toEqual(['Ruby']);
    all.play(sky!, sky!);
    expect(names(all.last())).toEqual(['Sky']);
  });

  it('is nobody when what was saved is broken', () => {
    vi.spyOn(console, 'warn').mockReturnValue();
    for (const text of ['not json', '7', '{"last":"one","gone":{}}']) {
      const { profiles: all } = open(createStore({ 'kick-and-dunk.profiles': text }));
      expect(all.all()).toEqual([]);
      expect(all.last()).toEqual([]);
    }
  });

  it('can look like anybody on the list, those first whom nobody is called yet', () => {
    const { profiles: all } = open();
    expect(all.looks()).toHaveLength(cfg('profiles.looks').length);
    const [first] = all.looks();
    all.add(lookFrom(first!));
    expect(all.looks().at(-1)?.id).toBe(first?.id);
    expect(all.looks()).toHaveLength(cfg('profiles.looks').length);
  });
});

describe('two people in one match', () => {
  // One for the whole file, as in the game. In Node there is no store, so it is remembered in here.
  it('are both their own players, on the right sides, in every kind of match', () => {
    vi.spyOn(console, 'warn').mockReturnValue();
    // The same look and number, which is also that of the star.
    const [one, two] = ['Me', 'You'].map((name) => profiles.add({ ...called(name), number: 7 }));
    profiles.play(one!.id, two!.id);
    const usual = repaired(undefined);
    for (const kind of matchTypeIds()) {
      for (const way of ['against', 'together'] as const) {
        const { cast, people, mine, teams: [hers, theirs] } = planArcade({ ...usual, kind }, undefined, way);
        const both = people.map((id) => cast.find((each) => each.id === id));
        expect(both.map((each) => each?.name), `${kind} ${way}`).toEqual(['Me', 'You']);
        expect(both.map((each) => each?.team)).toEqual([hers, way === 'against' ? theirs : hers]);
        expect(mine).toBe(people[0]);
        expect(new Set(cast.map(({ id }) => id)).size).toBe(cast.length);
        expect(cast).toHaveLength(Math.max(way === 'together' ? 3 : 0, matchFor(kind).playersPerSide) * 2);
      }
    }
    expect(planArcade(usual).people).toHaveLength(1);
  });

  it('are in the team that was chosen, also one that is only looked at', () => {
    const { cast, mine } = planArcade({ ...repaired(undefined), team: 'thailand', against: 'red' });
    expect(cast.find(({ id }) => id === mine)).toMatchObject({ name: 'Me', team: 'thailand' });
    expect(cast.some(({ id }) => id === team('red').star)).toBe(true);
  });
});
