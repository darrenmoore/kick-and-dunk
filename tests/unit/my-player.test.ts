import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { newCharacter, parseCharacter } from '../../src/content/character.ts';
import { team, isOwnTeam } from '../../src/content/lookup.ts';
import { createKeptChoice, herPlayers, herTeam, whoSheIs } from '../../src/game/arcade/choice.ts';
import { tabs } from '../../src/game/my_player/closet.ts';
import { createMyPlayer, lookFrom, myPlayer } from '../../src/game/my_player/kept.ts';
import { planGame } from '../../src/game/setup.ts';
import { extraParts, wear } from '../../src/presentation/characters/extras.ts';

/** A browser's store, which another page can open again. */
function createStore(first: Record<string, string> = {}) {
  const all = new Map(Object.entries(first));
  return { getItem: (key: string) => all.get(key) ?? null, setItem: (key: string, value: string) => void all.set(key, value) };
}
const KEY = 'kick-and-dunk.my-player';
const look = { ...lookFrom(newCharacter()), name: 'Zoom', number: 42, extras: ['crown', 'cape'], hair: { style: 'space-buns', color: '#ff5fa2', more: ['#ffd84a', '#3fb4ff'] } };

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

describe('what her player looks like', () => {
  it('is nobody at first, and the same after a reload', () => {
    const store = createStore();
    const first = createMyPlayer(() => store);
    expect(first.inTeam('blue')).toBeUndefined();
    first.keep(look);
    expect(createMyPlayer(() => store).inTeam('brazil')).toMatchObject({ ...look, team: 'brazil', role: 'player' });
  });

  it('is of one person, and leaves the player of another alone', () => {
    const store = createStore();
    createMyPlayer(() => store, () => 'one').keep(look);
    createMyPlayer(() => store, () => 'two').keep({ ...look, name: 'Zip' });
    expect(['one', 'two'].map((who) => createMyPlayer(() => store, () => who).now()?.name)).toEqual(['Zoom', 'Zip']);
  });

  it.each([
    ['not JSON', '{'], ['a list', '[]'], ['nobody', '{"one":null}'],
  ])('is nobody when what was saved is %s', (_, saved) => {
    expect(createMyPlayer(() => createStore({ [KEY]: saved })).now()).toBeUndefined();
  });

  it('keeps whatever is not broken', () => {
    const broken = { ...look, number: 'seven', skin: 'green', hair: { style: 'space-buns' } };
    const { number, skin, hair } = newCharacter();
    expect(createMyPlayer(() => createStore({ [KEY]: JSON.stringify({ one: broken }) })).now()).toEqual({ ...look, number, skin, hair });
  });

  it('is remembered until the page is closed when there is no store', () => {
    const mine = createMyPlayer(() => { throw new Error('No store'); });
    mine.keep(look);
    expect(mine.now()).toEqual(look);
  });
});

describe('her player in a match', () => {
  // One for the whole file, as in the game. In Node there is no store, so it is remembered in here.
  it('is who she starts with in the team she made, and plays instead of one of them', () => {
    const { star } = team('blue');
    const before = planGame('match', new URLSearchParams({ match: 'big-match' }));
    expect(before.mine).toBe(star);

    const flash = before.cast.find(({ id }) => id === star);
    if (!flash) throw new Error('The star is not there');
    myPlayer.keep({ ...lookFrom(flash), extras: ['crown'] });
    const kept = createKeptChoice(() => createStore());
    const of = herTeam(kept);
    expect(isOwnTeam(of)).toBe(true);
    expect(whoSheIs(kept)).toMatchObject({ id: myPlayer.id, team: of });
    expect(herPlayers(of)[0]?.id).toBe(myPlayer.id);

    const { mine, cast, teams: [hers] } = planGame('match', new URLSearchParams({ match: 'big-match' }));
    const own = cast.filter((each) => each.team === hers);
    expect(mine).toBe(myPlayer.id);
    expect(own).toHaveLength(before.cast.filter((each) => each.team === before.teams[0]).length);
    // She began as the star, so the two would look the same.
    expect(own.map(({ id }) => id)).not.toContain(star);
    expect(cast.find(({ id }) => id === mine)?.extras).toEqual(['crown']);
  });

  it('looks in a saved game as in the match, also after she has changed', () => {
    myPlayer.keep(look);
    const { cast, mine } = planGame('match', new URLSearchParams());
    myPlayer.keep({ ...look, name: 'Other', extras: ['beanie'], hair: { style: 'short', color: '#2b2230' } });
    // What is in the file, read as the page that shows old games does it.
    const file: unknown[] = JSON.parse(JSON.stringify(cast));
    const her = file.map(parseCharacter).find(({ id }) => id === mine);
    expect(her).toMatchObject(look);
  });

  it('is who she is also when somebody of the team was chosen before', () => {
    const store = createStore({ 'kick-and-dunk.arcade': JSON.stringify({ people: [team('red').star] }) });
    const kept = createKeptChoice(() => store);
    expect(whoSheIs(kept)?.id).toBe(myPlayer.id);
  });
});

describe('what there is to wear', () => {
  const now = { ...newCharacter(), extras: ['cap', 'glasses', 'stripe-paint', 'wristbands', 'snood', 'cape'] };

  it('is one thing in each place, and the rest stays on', () => {
    expect(wear(now.extras, 'crown').sort()).toEqual(['crown', 'glasses', 'stripe-paint', 'wristbands', 'snood', 'cape'].sort());
  });

  it('has everything on a tab, and only once', () => {
    const all = tabs.flatMap(({ things }) => things().map(({ id }) => id)).filter((id) => id in extraParts);
    expect(all.sort()).toEqual(Object.keys(extraParts).sort());
  });

  it.each(tabs.map((tab) => [tab.label, tab] as const))('is on once it is picked: %s', (_, { things }) => {
    for (const thing of things()) expect(thing.isOn(thing.with(now)), thing.id).toBe(true);
  });

  it('begins with nothing on the tabs of things that come off', () => {
    const without = tabs.flatMap(({ things }) => things().filter(({ id }) => id === 'nothing')).reduce((who, nothing) => nothing.with(who), now);
    expect(without.extras).toEqual([]);
  });

  it('has a name for every colour of hair', () => {
    const names: Readonly<Record<string, string>> = cfg('characters.swatches.names');
    expect(cfg('characters.swatches.hair').filter((color) => !names[color])).toEqual([]);
  });
});
