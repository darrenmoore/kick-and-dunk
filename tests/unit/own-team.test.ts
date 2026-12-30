import { Color, SRGBColorSpace } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newCharacter } from '../../src/content/character.ts';
import { cfg } from '../../src/content/config.ts';
import { tour } from '../../src/content/country_files.ts';
import { isOwnTeam, rivalsOf, team, teamIds } from '../../src/content/lookup.ts';
import { createKeptChoice, herTeam, repaired } from '../../src/game/arcade/choice.ts';
import { planArcade } from '../../src/game/arcade/plan.ts';
import { homeSide, planCountry } from '../../src/game/campaign/match_plan.ts';
import { titleCast } from '../../src/game/menus/title_cast.ts';
import { badgeIds, colorIds, createMyPlayer, lookFrom, myPlayer } from '../../src/game/my_player/kept.ts';
import { teamFrom, teamOfPerson } from '../../src/game/my_player/team.ts';
import { profiles } from '../../src/game/profiles/profiles.ts';
import { badge } from '../../src/presentation/library/badge.ts';
import { playAndKeep } from '../simulation/saved.ts';

vi.setConfig({ testTimeout: 60_000 });
beforeEach(() => void vi.spyOn(console, 'warn').mockReturnValue());
afterEach(() => void vi.restoreAllMocks());

const called = (name: string) => ({ ...lookFrom(newCharacter()), name });
function createStore(first: Record<string, unknown> = {}) {
  const all = new Map(Object.entries(first).map(([key, value]) => [key, JSON.stringify(value)]));
  return { getItem: (key: string) => all.get(key) ?? null, setItem: (key: string, value: string) => void all.set(key, value) };
}
const PLAYER = 'kick-and-dunk.my-player';
const cats = { name: 'Thunder Cats', badge: 'cat', color: 'purple' };
/** Who plays, with a team in these colours. In Node there is no store, so it is remembered in here. */
function playAs(color: string, name = 'Me') {
  const [made] = profiles.all().length ? profiles.all() : [profiles.add(called(name))];
  profiles.keepTeam(made!.id, { ...cats, color });
  profiles.play(made!.id);
  return made!.id;
}

describe('a team that somebody made', () => {
  it('is still there after a reload, and after their player has changed', () => {
    const store = createStore();
    const mine = createMyPlayer(() => store);
    mine.keep(called('Sky'));
    mine.keepClub('one', cats);
    mine.keep(called('Zoom'));
    const again = createMyPlayer(() => store);
    expect(again.clubOf()).toEqual(cats);
    expect(again.now()).toEqual(called('Zoom'));
  });

  it('is there for whoever had a player before there were teams, like the one they had chosen', () => {
    const store = createStore({ [PLAYER]: { one: called('Sky'), p2: called('Ruby') }, 'kick-and-dunk.arcade': { team: 'brazil' } });
    const mine = createMyPlayer(() => store);
    expect(mine.clubOf('one')).toEqual({ name: 'Sky FC', badge: team('brazil').badge, color: 'green' });
    expect(mine.clubOf('p2')?.name).toBe('Ruby FC');
    expect(mine.clubOf('p3')).toBeUndefined();
  });

  it('loses only what is broken', () => {
    const mine = createMyPlayer(() => createStore({ [PLAYER]: { one: { ...called('Sky'), club: { name: 7, badge: 'unicorn', color: 'purple' } } } }));
    const club = mine.clubOf();
    expect(club).toMatchObject({ name: 'Sky FC', color: 'purple' });
    expect(badgeIds()).toContain(club?.badge);
    expect(mine.now()).toEqual(called('Sky'));
  });

  it('never takes the place of the team that whoever has none chose', () => {
    const store = createStore({ 'kick-and-dunk.arcade': { team: 'japan' } });
    const kept = createKeptChoice(() => store);
    playAs('purple');
    kept.set({ ...kept.now(), level: 'hard' });
    expect(isOwnTeam(herTeam(kept))).toBe(true);
    expect(JSON.parse(store.getItem('kick-and-dunk.arcade') ?? '')).toMatchObject({ team: 'japan', level: 'hard' });
  });
});

describe('what there is to choose', () => {
  it('has a picture for every badge, and players for every colour', () => {
    for (const id of badgeIds()) expect(badge(id), id).toContain('<');
    for (const id of colorIds()) expect(teamIds(), id).toContain(cfg('profiles.teamColors')[id].mates);
  });

  it('never has two teams in nearly the same shirt on one pitch', () => {
    const shirt = (color: string) => new Color(color).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
    const isAlike = (one: string, two: string) => {
      const [a, b] = [shirt(one), shirt(two)];
      const hue = Math.abs(a.h - b.h);
      return Math.min(hue, 1 - hue) < 0.04 && Math.abs(a.s - b.s) < 0.4 && Math.abs(a.l - b.l) < 0.25;
    };
    for (const color of colorIds()) {
      const id = playAs(color);
      const hers = teamOfPerson(id)!;
      const rivals = rivalsOf(hers);
      expect(rivals.length, color).toBeGreaterThan(2);
      expect(rivals.filter((each) => isAlike(team(each).player.shirt, team(hers).player.shirt)), color).toEqual([]);
    }
  });
});

describe.each(colorIds())('playing in %s', (color) => {
  it('works in every country and on the title, with everybody there once', () => {
    playAs(color);
    const hers = herTeam();
    const ids = titleCast().map(({ character }) => character.id);
    expect(new Set(ids).size).toBe(6);
    for (const country of tour()) {
      const { teams, cast, mine } = planCountry(country, new URLSearchParams('seed=1'));
      expect(teams).toEqual([hers, homeSide(country).team]);
      expect(mine).toBe(myPlayer.id);
      expect(new Set(cast.map(({ id }) => id)).size).toBe(cast.length);
    }
  });

  it('is told apart from any team of a second person', () => {
    const first = playAs(color);
    const [, second = profiles.add(called('You'))] = profiles.all();
    for (const other of colorIds()) {
      profiles.keepTeam(second.id, { name: 'Dragons', badge: 'dragon', color: other });
      profiles.play(first, second.id);
      const { teams: [one = '', two = ''], cast, people } = planArcade({ ...repaired(undefined), kind: 'big-match' }, undefined, 'against');
      expect([team(one).label, team(two).label]).toEqual(['Thunder Cats', 'Dragons']);
      expect(team(one).player.shirt).toBe(teamFrom({ ...cats, color }, '').player.shirt);
      expect(team(two).player.shirt, `${color} ${other}`).not.toBe(team(one).player.shirt);
      expect(new Set(cast.map(({ id }) => id)).size).toBe(cast.length);
      expect(people.map((id) => cast.find((each) => each.id === id)?.team)).toEqual([one, two]);
    }
  });
});

describe('a match with a team of her own', () => {
  it.each(teamIds())('against %s goes on to its end', (against) => {
    playAs(rivalsOf(teamOfPerson(playAs('black'))!).includes(against) ? 'black' : 'purple');
    const { teams, start } = planArcade({ ...repaired(undefined), against }, new URLSearchParams('seed=3&assist=0&minutes=0.25'));
    expect(teams[1]).toBe(against);
    expect(playAndKeep(start().recipe, { longest: 60 * 60 * 10 }).state.clock?.phase).toBe('over');
  });
});
