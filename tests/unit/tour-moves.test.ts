import { afterEach, describe, expect, it } from 'vitest';
import type { Country } from '../../src/content/country.ts';
import { cfg, resetCfg } from '../../src/content/config.ts';
import { tour } from '../../src/content/country_files.ts';
import { GOLD_RULES, goldToTry } from '../../src/game/campaign/gold.ts';
import { planCountry } from '../../src/game/campaign/match_plan.ts';
import { movesOf } from '../../src/game/campaign/moves.ts';
import { createProgress } from '../../src/game/campaign/progress.ts';
import { planGame } from '../../src/game/setup.ts';

const BASIC = cfg('tour.moves.basic');
const countries = tour();
const called = (id: string): Country => {
  const country = countries.find((each) => each.id === id);
  if (!country) throw new Error(`No ${id}`);
  return country;
};
/** Somebody on the tour, from what the browser kept or from nothing. */
function somebody(saved?: object) {
  const kept = new Map(saved ? [['kick-and-dunk.campaign', JSON.stringify({ one: saved })]] : []);
  return createProgress(() => ({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) }));
}
const movesIn = (country: Country, knows?: readonly string[]) => planCountry(country, new URLSearchParams('seed=1&assist=0'), knows).start().recipe.setup;

afterEach(resetCfg);

describe('what she can do on the tour', () => {
  it('is the basic moves at first, and a new one only once she has done it', () => {
    const progress = somebody();
    expect(movesOf(countries, progress.now(), {})).toEqual({ knows: expect.arrayContaining([...BASIC]), earned: [] });
    expect(movesOf(countries, progress.now(), {}).knows).toHaveLength(BASIC.length);

    progress.won('thailand', called('thailand').move);
    const after = movesOf(countries, progress.now(), {});
    expect(after.knows).not.toContain('wall-run');
    expect(after.earned.map(({ lesson, isNew }) => [lesson.id, isNew])).toEqual([['wall-run', true]]);

    progress.learnt('wall-run');
    const learnt = movesOf(countries, progress.now(), {});
    expect(learnt.knows).toContain('wall-run');
    // She can still do it once more.
    expect(learnt.earned.map(({ lesson, isNew }) => [lesson.id, isNew])).toEqual([['wall-run', false]]);
  });

  it('has the move of every stamp from before there was anything to learn', () => {
    const progress = somebody({ stamps: ['thailand', 'japan'], gold: [], moves: [], losses: {}, at: 'japan' });
    const { knows, earned } = movesOf(countries, progress.now(), {});

    expect(knows).toEqual(expect.arrayContaining(['wall-run', 'dodge']));
    expect(earned.every(({ isNew }) => !isNew)).toBe(true);
    // Winning there again takes nothing away.
    progress.won('japan', 'dodge');
    expect(movesOf(countries, progress.now(), {}).knows).toEqual(knows);
  });

  it('has whatever she has a star for in Practice, also when a stamp brings it', () => {
    const progress = somebody();
    progress.won('thailand', 'wall-run');
    const { knows, earned } = movesOf(countries, progress.now(), { 'wall-run': 1, 'mega-dunk': 3, pass: 3 });

    expect(knows).toEqual(expect.arrayContaining(['wall-run', 'mega-dunk']));
    // A first step such as passing is no move.
    expect(knows).not.toContain('pass');
    expect(earned.map(({ isNew }) => isNew)).toEqual([false]);
  });

  it('gets a second move with the gold stamp', () => {
    const progress = somebody();
    progress.won('usa', 'slam-dunk');
    progress.goldFor('usa', 'mega-dunk');

    expect(movesOf(countries, progress.now(), {}).earned.map(({ lesson, isNew }) => [lesson.id, isNew])).toEqual([['slam-dunk', true], ['mega-dunk', true]]);
  });
});

describe('the moves in a match', () => {
  it('are what she knows for her whole team, and the basic ones and one more for the others', () => {
    const { moves } = movesIn(called('japan'), [...BASIC, 'wall-run']);

    expect([...(moves?.blue ?? [])].sort()).toEqual([...BASIC, 'wall-run'].sort());
    expect([...(moves?.japan ?? [])].sort()).toEqual([...BASIC, 'dodge'].sort());
  });

  it('are only the basic ones when nobody says what she knows', () => {
    expect([...(movesIn(called('thailand')).moves?.blue ?? [])].sort()).toEqual([...BASIC].sort());
  });

  it('are a bit of everything for the team in the final', () => {
    const { moves } = movesIn(called('final'), BASIC);
    expect(moves?.[called('final').team]).toEqual(expect.arrayContaining(['wall-run', 'dodge', 'slam-dunk', 'rainbow-flick']));
  });

  it('let every captain do their own one best', () => {
    for (const country of countries.filter(({ move }) => move)) {
      expect(movesIn(country).favourites, country.id).toEqual({ [country.captain]: country.move });
    }
  });

  it('are all there in Arcade and in Practice', () => {
    for (const mode of ['match', 'practice'] as const) {
      const { moves } = planGame(mode, new URLSearchParams('seed=1&assist=0')).start().recipe.setup;
      for (const theirs of Object.values(moves ?? {})) expect(theirs).toEqual(cfg('tricks.usual'));
    }
  });
});

describe('the words of a gold stamp', () => {
  it('are there from the first stamp until she has the gold one, and only when she can do it', () => {
    const progress = somebody();
    const japan = called('japan');
    const words = (knows: readonly string[]) => goldToTry(japan, progress.now(), knows);
    expect(words(['dodge'])).toBeUndefined();

    progress.won('japan', 'dodge');
    expect(words([])).toBeUndefined();
    expect(words(['dodge'])).toBe(japan.gold?.words);

    progress.goldFor('japan');
    expect(words(['dodge'])).toBeUndefined();
  });

  it('ask for nothing that the moves of the tour so far cannot do', () => {
    const progress = somebody();
    for (const { id, gold, move } of countries) {
      progress.won(id, move);
      if (move) progress.learnt(move);
      if (gold) expect(GOLD_RULES[gold.rule]?.possible(movesOf(countries, progress.now(), {}).knows), id).toBe(true);
    }
  });
});
