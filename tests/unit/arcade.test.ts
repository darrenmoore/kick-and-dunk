import { Color, SRGBColorSpace } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { matchTypeIds, rivalsOf, team, teamIds } from '../../src/content/lookup.ts';
import { type Choice, choices, createKeptChoice, herTeam, playersOf, repaired, REELS, surprise, whoSheIs } from '../../src/game/arcade/choice.ts';
import { planArcade } from '../../src/game/arcade/plan.ts';
import { matchFor } from '../../src/simulation/match_type.ts';

afterEach(() => {
  resetCfg();
  vi.restoreAllMocks();
});

/** What a browser keeps, starting with `text` for Arcade. */
function shop(text?: string) {
  let kept = text ?? null;
  return { getItem: () => kept, setItem: (_: string, value: string) => { kept = value; } };
}
const usual = repaired(undefined);
const other = (ids: readonly string[], than: string) => ids.find((id) => id !== than) ?? '';
const [, friend] = playersOf(herTeam());
if (!friend) throw new Error('There is nobody else to be');
const changed: Choice = {
  team: herTeam(),
  people: [friend.id],
  against: other(rivalsOf(herTeam()), usual.against),
  place: other(savedArenas().map(({ id }) => id), usual.place),
  size: 'big',
  kind: other(matchTypeIds(), usual.kind),
  level: 'hard',
};

describe('what she chose in Arcade', () => {
  it('is the usual match the first time, on the easiest level', () => {
    const [star] = playersOf(herTeam());
    expect(usual).toEqual({ team: teamIds()[0], people: [star?.id], against: rivalsOf(herTeam())[0], place: cfg('arenas.default'), size: cfg('arenas.usualSize'), kind: cfg('matchTypes.default'), level: 'easy' });
  });

  it('is still there the next time the page is opened', () => {
    const browser = shop();
    createKeptChoice(() => browser).set(changed);
    expect(createKeptChoice(() => browser).now()).toEqual(changed);
  });

  it.each(['', 'not json', 'null', '7', '[]', '"red"', '{}', '{"people":"flash","against":7,"place":null,"kind":{},"level":["easy"]}'])('is the usual when the browser kept %j', (text) => {
    expect(createKeptChoice(() => shop(text)).now()).toEqual(usual);
  });

  it.each([
    ['people', ['somebody-deleted']], ['against', 'atlantis'], ['place', 'the-moon'], ['kind', 'chess'], ['level', 'impossible'],
    // Nobody can be a keeper, or one of the others, or play against her own team.
    ['people', ['gus']], ['people', [team('red').star]], ['against', herTeam()],
  ])('puts only %s back to the usual when that is %j, and keeps the rest', (name, gone) => {
    expect(repaired({ ...changed, [name]: gone })).toEqual({ ...changed, [name]: usual[name as keyof Choice] });
  });

  it('is remembered until the page is closed when the browser cannot keep anything', () => {
    vi.spyOn(console, 'warn').mockReturnValue();
    const kept = createKeptChoice(() => { throw new Error('No room'); });
    expect(kept.now()).toEqual(usual);
    kept.set(changed);
    expect(kept.now()).toEqual(changed);
  });

  it('says who she is everywhere else in the game too', () => {
    const kept = createKeptChoice(() => shop(JSON.stringify(changed)));
    expect(whoSheIs(kept)?.id).toBe(friend.id);
  });
});

describe('Surprise me', () => {
  const all = choices(herTeam());

  it('always turns all three reels to something else, and leaves her and how hard it is alone', () => {
    let now = changed;
    for (let i = 0; i < 200; i++) {
      const next = surprise(now, () => (i % 20) / 20, all);
      for (const reel of REELS) expect(next[reel]).not.toBe(now[reel]);
      expect(next).toMatchObject({ people: changed.people, level: changed.level });
      expect(repaired(next)).toEqual(next);
      now = next;
    }
  });

  it('can bring everything that there is', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) for (const reel of REELS) seen.add(surprise(i % 2 ? changed : usual, () => i / 100, all)[reel]);
    expect([...seen].sort()).toEqual([...all.against, ...all.place.map(({ id }) => id), ...all.kind].sort());
  });

  it('stays where it is when there is nothing else to land on', () => {
    expect(surprise(usual, () => 0.5, { ...all, against: [usual.against], place: all.place.filter(({ id }) => id === usual.place), kind: [usual.kind] })).toEqual(usual);
  });
});

describe('teams that look alike', () => {
  it('never meet, whichever of the two says so', () => {
    setCfg('teams.usa.looksLike', ['blue']);
    expect(rivalsOf('blue')).not.toContain('usa');
    expect(rivalsOf('usa')).not.toContain('blue');
  });

  it('are all named in teams.json: nobody can meet a team in nearly the same shirt', () => {
    const shirt = (id: string) => new Color(team(id).player.shirt).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
    const alike = (one: string, two: string) => {
      const [a, b] = [shirt(one), shirt(two)];
      const hue = Math.abs(a.h - b.h);
      return Math.min(hue, 1 - hue) < 0.04 && Math.abs(a.s - b.s) < 0.4 && Math.abs(a.l - b.l) < 0.25;
    };
    for (const id of teamIds()) expect(rivalsOf(id).filter((each) => alike(id, each)), id).toEqual([]);
  });

  it('are never the only ones left to play against', () => {
    for (const id of teamIds()) expect(rivalsOf(id).length).toBeGreaterThan(2);
  });
});

describe('the match that comes out', () => {
  it('is just what she chose', () => {
    const { mine, teams, arena, cast, start } = planArcade(changed);
    expect(mine).toBe(friend.id);
    expect(teams).toEqual([herTeam(), changed.against]);
    expect(arena.id).toBe(changed.place);
    expect(cast).toHaveLength(matchFor(changed.kind).playersPerSide * 2);
    const { recipe } = start();
    expect(recipe.setup.rules).toEqual(matchFor(changed.kind).rules);
    expect(recipe.setup.points).toEqual(matchFor(changed.kind).points);
    expect(recipe).toMatchObject({ people: [friend.id], computer: { difficulty: 'hard' } });
  });

  it('is the same again for a rematch, and other luck', () => {
    vi.spyOn(Date, 'now').mockReturnValueOnce(100).mockReturnValueOnce(200);
    const plan = planArcade({ ...changed, against: 'japan' });
    const [first, second] = [plan.start().recipe, plan.start().recipe];
    expect(second.setup.seed).not.toBe(first.setup.seed);
    expect({ ...second.setup, seed: 0 }).toEqual({ ...first.setup, seed: 0 });
  });

  it('lets a team from the tour play as it does at home', () => {
    expect(planArcade({ ...changed, against: 'japan' }).start().recipe.computer?.style).toBe('japan');
  });

  it('can still be changed by the address, for checks', () => {
    expect(planArcade(changed, new URLSearchParams('arena=street-court&minutes=1&seed=4')).start().recipe.setup).toMatchObject({ seed: 4, arena: { id: 'street-court' }, rules: { secondsPerHalf: 60 } });
  });

  it.each(rivalsOf(herTeam()))('starts against %s in every kind of match', (against) => {
    for (const kind of matchTypeIds()) {
      const { start, cast } = planArcade({ ...changed, against, kind });
      expect(new Set(cast.map(({ id }) => id)).size).toBe(matchFor(kind).playersPerSide * 2);
      expect(start().match.state.players).toHaveLength(cast.length);
    }
  });
});
