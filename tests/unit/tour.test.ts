import { afterEach, describe, expect, it, vi } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { savedCharacters } from '../../src/content/character_files.ts';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { parseCountry } from '../../src/content/country.ts';
import { tour } from '../../src/content/country_files.ts';
import { matchTypeIds, moveIds, teamIds } from '../../src/content/lookup.ts';
import { GOLD_RULES } from '../../src/game/campaign/gold.ts';
import { homeSide, laySkill, planCountry } from '../../src/game/campaign/match_plan.ts';
import { places } from '../../src/game/campaign/place.ts';
import { dances } from '../../src/game/ending/dances.ts';
import { parties } from '../../src/game/ending/party.ts';
import { replay } from '../../src/game/saved/replay.ts';
import { lessonCalled } from '../../src/game/training/course.ts';
import { numbersOf } from '../../src/simulation/ai/numbers.ts';
import { clips } from '../../src/presentation/animation/clips.ts';
import { playAndKeep } from '../simulation/saved.ts';

const files = import.meta.glob('../../content/tour/*.json', { eager: true, import: 'default' });
const japan = files['../../content/tour/japan.json'];

afterEach(() => {
  resetCfg();
  vi.restoreAllMocks();
});

describe('the files of the tour', () => {
  // The game leaves a broken country out and has something else for whatever does not exist, so only this says that something is wrong.
  it.each(Object.entries(files))('%s is a country, and everything it names is there', (path, file) => {
    const country = parseCountry(file);

    expect(path).toContain(`/${country.id}.json`);
    expect(savedArenas().map(({ id }) => id)).toContain(country.arena);
    expect(teamIds().slice(1)).toContain(country.team);
    expect(matchTypeIds()).toContain(country.match);
    expect(savedCharacters().filter(({ team }) => team === country.team).map(({ id }) => id)).toContain(country.captain);
    expect(Object.keys(places)).toContain(country.flag);
    expect(Object.keys(clips)).toContain(country.shows.hello);
    expect(Object.keys(dances)).toContain(country.shows.dance);
    const taught = [country.move, country.gold?.move].filter((id) => id !== undefined);
    expect(moveIds()).toEqual(expect.arrayContaining(taught));
    // Without a lesson nobody could teach it.
    expect(taught.filter((id) => !lessonCalled(id))).toEqual([]);
    if (country.gold) expect(Object.keys(GOLD_RULES)).toContain(country.gold.rule);
    expect(Object.keys(parties).filter((id) => parties[id]?.ending === 'won')).toContain(country.shows.party ?? 'cup');
  });

  it('are all in the order, once each, with a place to fly from that is one of them', () => {
    const ids = Object.values(files).map((file) => parseCountry(file).id);

    expect([...cfg('tour.order')].sort()).toEqual(ids.sort());
    expect(tour().map(({ id }) => id)).toEqual(cfg('tour.order'));
    expect(cfg('tour.order')).toContain(cfg('tour.home'));
  });

  it('have each a party, a move and a gold stamp that no other has', () => {
    const countries = tour();
    for (const all of [countries.map(({ shows }) => shows.party ?? 'fireworks'), countries.flatMap(({ gold }) => gold?.rule ?? []), countries.flatMap(({ move, gold }) => [move ?? [], gold?.move ?? []].flat())]) {
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it.each([
    ['a number for how good they are that is too high', { skill: { aim: 1.5 } }],
    ['a skill that does not exist', { skill: { dancing: 0.5 } }],
    ['a place off the map', { map: { x: 2, y: 0.5 } }],
    ['too much to read', { lines: { hello: 'We have been waiting for you all day long!', won: 'Wow!', lost: 'Again?' } }],
    ['another version', { version: 2 }],
  ])('are refused with %s', (_, broken) => {
    expect(() => parseCountry({ ...Object(japan), ...broken })).toThrow();
  });
});

describe('the match in a country', () => {
  it('is against its team, with its captain, in its arena', () => {
    const { arena, cast, teams } = planCountry(parseCountry(japan), new URLSearchParams());

    expect(arena.id).toBe('blossom-hill');
    expect(teams[1]).toBe('japan');
    expect(cast.map(({ id }) => id)).toContain('haru');
  });

  it('is watched by everybody she met in the final, and by nobody else anywhere', () => {
    const watching = (id: string) => {
      const country = tour().find((each) => each.id === id);
      if (!country) throw new Error(`No ${id}`);
      const { arena, start } = planCountry(country, new URLSearchParams('seed=1&assist=0'));
      const inTheMatch = start().recipe.setup.arena.scenery.filter(({ piece }) => piece === 'guest');
      return { seen: arena.scenery.flatMap(({ piece, settings }) => (piece === 'guest' ? [settings?.who] : [])), inTheMatch };
    };
    const captains = tour().filter(({ cup }) => !cup).map(({ captain }) => captain);

    expect(captains.length).toBeGreaterThan(3);
    expect(watching('final').seen).toEqual(expect.arrayContaining(captains));
    // Or every saved final would carry them along.
    expect(watching('final').inTheMatch).toEqual([]);
    expect(watching('japan').seen).toEqual([]);
  });

  it('plays the same when it is watched again, although its numbers have been put back', { timeout: 30_000 }, () => {
    const country = parseCountry({ ...Object(japan), skill: { reactions: 0.9, aim: 0.05, keeper: 0.02 } });
    const { recipe } = planCountry(country, new URLSearchParams('seed=4&assist=0&minutes=0.5')).start();
    const putBack = laySkill(country);
    const { game } = playAndKeep(recipe);
    putBack();

    expect(replay(game)).toEqual({ result: 'same' });
    // Without the numbers of the country it would have been another match.
    expect(replay(game, { settings: 'now' })).toMatchObject({ result: 'different' });
  });

  it('is against the star of the team when the captain is not there', () => {
    expect(homeSide({ ...parseCountry(japan), captain: 'nobody' }).captain.team).toBe('japan');
  });

  it('is as good as the file says, and everything is as it was afterwards', () => {
    const country = parseCountry({ ...Object(japan), skill: { aim: 0.11, chasing: 0.12 } });
    const before = structuredClone(cfg('difficulty'));

    const putBack = laySkill(country);

    expect(numbersOf('easy', 'japan')).toEqual({ ...before.levels.easy, ...before.styles.japan, aim: 0.11, chasing: 0.12 });
    // Her own friends go by the level, and should not get better or worse from country to country.
    expect(numbersOf('easy')).toEqual(before.levels.easy);
    putBack();
    expect(cfg('difficulty')).toEqual(before);
  });

  it('leaves alone what somebody tuned meanwhile', () => {
    // Without a style of its own, so its numbers go over the level.
    const putBack = laySkill(parseCountry({ ...Object(japan), id: 'france', skill: { aim: 0.11 } }));
    expect(cfg('difficulty.levels.easy.aim')).toBe(0.11);
    setCfg('difficulty.levels.easy.keeper', 0.9);

    putBack();

    expect(cfg('difficulty.levels.easy.keeper')).toBe(0.9);
  });
});
