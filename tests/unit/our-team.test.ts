import { describe, expect, it, vi } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { tour } from '../../src/content/country_files.ts';
import { rivalsOf, team, teamIds } from '../../src/content/lookup.ts';
import { createKeptChoice, herTeam, playersOf, repaired, whoSheIs, withTeam } from '../../src/game/arcade/choice.ts';
import { planArcade } from '../../src/game/arcade/plan.ts';
import { homeSide, othersMet, planCountry } from '../../src/game/campaign/match_plan.ts';
import { titleCast } from '../../src/game/menus/title_cast.ts';
import { playAndKeep } from '../simulation/saved.ts';

vi.setConfig({ testTimeout: 60_000 });

const [first = ''] = teamIds();
function shop(text: string | null = null) {
  let kept = text;
  return createKeptChoice(() => ({ getItem: () => kept, setItem: (_: string, value: string) => { kept = value; } }));
}

describe('her team', () => {
  it('is the first one until she says so, and then it stays', () => {
    const kept = shop();
    expect([kept.knowsTeam(), herTeam(kept)]).toEqual([false, first]);
    kept.set(withTeam(kept.now(), 'brazil'));
    expect([kept.knowsTeam(), herTeam(kept), whoSheIs(kept)?.id]).toEqual([true, 'brazil', team('brazil').star]);
  });

  it('is the team of whoever she was, for a choice from before there were teams', () => {
    const old = repaired({ people: ['comet'], against: 'japan', kind: 'hoop-party' });
    expect(old).toMatchObject({ team: 'blue', people: ['comet'], against: 'japan', kind: 'hoop-party' });
    expect(shop('{"people":["comet"]}').knowsTeam()).toBe(false);
  });

  it('keeps whom she plays when they can meet, and otherwise finds somebody who can', () => {
    const choice = repaired({ team: first, against: 'japan', level: 'hard' });
    expect(withTeam(choice, 'thailand')).toMatchObject({ against: 'japan', level: 'hard' });
    for (const hers of teamIds()) {
      const its = withTeam(choice, hers);
      expect(rivalsOf(hers), hers).toContain(its.against);
      expect(playersOf(hers).map(({ id }) => id)).toEqual(expect.arrayContaining([...its.people]));
    }
    // Pressing the one it is changes nothing, not even which of its players she is.
    const comet = repaired({ team: 'blue', people: ['comet'] });
    expect(withTeam(comet, 'blue')).toBe(comet);
  });
});

describe('the title', () => {
  it.each(teamIds())('has six different people on it when %s is hers', (hers) => {
    const ids = titleCast(shop(JSON.stringify({ team: hers }))).map(({ character }) => character.id);
    expect(ids[0]).toBe(team(hers).star);
    expect(new Set(ids).size).toBe(6);
  });
});

describe('the ends of the pitch', () => {
  const colorsOf = (hers: string, against: string) => planArcade({ ...withTeam(repaired(undefined), hers), against }).arena.colors;
  const usual = savedArenas().find(({ id }) => id === repaired(undefined).place)?.colors;

  it('are as they always were for Blue against Red', () => expect(colorsOf('blue', 'red')).toEqual(usual));
  it('go along with the team, so that Red never defends a blue one', () => {
    expect(colorsOf('red', 'blue')).toMatchObject({ left: usual?.right, right: usual?.left });
  });
});

describe.each(teamIds())('the tour as %s', (hers) => {
  it.each(tour().map((country) => [country.id, country] as const))('%s: whoever says hello is who she plays, and never her own team', (_id, country) => {
    const home = homeSide(country, hers);
    const { star } = team(hers);
    const { teams, cast, arena } = planCountry(country, new URLSearchParams(`player=${star}&seed=1`));
    expect(teams).toEqual([hers, home.team]);
    expect(rivalsOf(hers)).toContain(home.team);
    expect(cast.map(({ id }) => id)).toContain(home.captain.id);
    expect(home.captain.team).toBe(home.team);
    // Whoever is not needed as a stand-in is at home as ever, in their own words.
    expect(home.isStandIn).toBe(!rivalsOf(hers).includes(country.team));
    expect(home.lines === country.lines).toBe(!home.isStandIn);
    const watching = arena.scenery.flatMap(({ piece, settings }) => (piece === 'guest' ? [settings.who] : []));
    expect(new Set(watching).size).toBe(watching.length);
    // Nobody is on the pitch and behind the fence at once.
    for (const { id } of cast) expect(watching).not.toContain(id);
    expect(new Set([home.captain, ...othersMet(tour(), country, hers).map(({ captain }) => captain)].map(({ id }) => id)).size).toBe(1 + othersMet(tour(), country, hers).length);
  });
});

describe('every two teams that can meet', () => {
  const pairs = teamIds().flatMap((one, i) => teamIds().slice(i + 1).filter((two) => rivalsOf(one).includes(two)).map((two) => [one, two] as const));
  it.each(pairs)('%s and %s play a match to its end', (hers, against) => {
    const { recipe } = planArcade({ ...withTeam(repaired(undefined), hers), against }, new URLSearchParams('seed=3&assist=0&minutes=0.25')).start();
    expect(playAndKeep(recipe, { longest: 60 * 60 * 10 }).state.clock?.phase).toBe('over');
  });
});
