import { afterEach, describe, expect, it } from 'vitest';
import { savedCharacters } from '../../src/content/character_files.ts';
import { resetCfg, setCfg } from '../../src/content/config.ts';
import { glowOf, moveIds, team, teamIds } from '../../src/content/lookup.ts';
import { planGame } from '../../src/game/setup.ts';
import { badge } from '../../src/presentation/library/badge.ts';
import { matchFor } from '../../src/simulation/match_type.ts';

afterEach(resetCfg);

const plan = (address = '') => planGame('match', new URLSearchParams(`seed=1&${address}`));
const playersOf = ({ cast }: ReturnType<typeof plan>, wanted: string) => cast.filter((each) => each.team === wanted && each.role === 'player').map(({ id }) => id);

describe('who plays', () => {
  it.each(teamIds())('%s has a star, who is one of its own players', (id) => {
    expect(savedCharacters().find((each) => each.id === team(id).star)).toMatchObject({ team: id, role: 'player' });
  });

  it.each(teamIds())('%s can play five a side, with a keeper and a badge', (id) => {
    const members = savedCharacters().filter((each) => each.team === id);
    expect(members.filter(({ role }) => role === 'keeper').length).toBeGreaterThan(0);
    expect(members.filter(({ role }) => role === 'player').length).toBeGreaterThan(3);
    expect(new Set(members.map(({ number }) => number)).size).toBe(members.length);
    expect(badge(team(id).badge)).not.toBe('');
  });

  it('is the star of the first team against the star of the other, as on the title', () => {
    const [ours = '', theirs = ''] = teamIds();
    const usual = plan();
    expect(usual.mine).toBe(team(ours).star);
    expect(playersOf(usual, theirs)).toEqual([team(theirs).star]);
  });

  it('is somebody else from the team when the star has been deleted', () => {
    setCfg('teams.blue.star', 'nobody');
    const { cast, mine } = plan();
    expect(cast.find(({ id }) => id === mine)).toMatchObject({ team: 'blue', role: 'player' });
    expect(cast).toHaveLength(4);
  });

  it('is a team of four when one of five is missing, and the match still starts', () => {
    setCfg('matchTypes.default', 'big-match');
    setCfg('matchTypes.types.big-match.playersPerSide', 4);
    const { start, cast } = plan();
    expect(cast).toHaveLength(8);
    expect(start().match.state.players).toHaveLength(8);
  });

  it('is whoever the address asks for, against the other team', () => {
    const asked = plan('player=ruby');
    expect(asked.mine).toBe('ruby');
    expect(playersOf(asked, 'blue')).toEqual([team('blue').star]);
  });

  it('is whichever team the address asks for, with their own light round their end and hers left alone', () => {
    const [usual, asked] = [plan(), plan('against=thailand')];
    expect(asked.teams).toEqual(['blue', 'thailand']);
    expect(playersOf(asked, 'thailand')).toEqual([team('thailand').star]);
    expect(asked.arena.colors.right).toBe(glowOf('thailand'));
    expect(asked.arena.colors.left).toBe(usual.arena.colors.left);
  });
});

describe('what their captain likes to do best', () => {
  const favourite = (address: string) => plan(address).start().recipe.setup.favourites;

  it('is the move of their country, which is what she learns there', () => {
    expect(favourite('against=brazil')).toEqual({ [team('brazil').star]: 'rainbow-flick' });
    expect(favourite('against=japan')).toEqual({ [team('japan').star]: 'dodge' });
  });

  it('is by luck for a team without a country, and never one that the game does not have', () => {
    const some = [1, 2, 3, 4, 5, 6].flatMap((seed) => Object.values(planGame('match', new URLSearchParams(`against=red&seed=${seed}`)).start().recipe.setup.favourites ?? {}));
    expect(new Set(some).size).toBeGreaterThan(2);
    for (const each of some) expect(moveIds()).toContain(each);
  });

  it('is what the address says, but only a move that they have', () => {
    expect(favourite('against=brazil&likes=header')).toEqual({ [team('brazil').star]: 'header' });
    expect(favourite('against=brazil&moves=dodge')).toBeUndefined();
  });
});

describe('a match', () => {
  it('is hers to score in on the right, where everybody else is on the way', () => {
    const { start, mine, goal } = plan();
    const { match: { state } } = start();
    expect(goal).toBe('right');
    const me = state.players.find(({ id }) => id === mine)!;
    for (const other of state.players.filter((each) => each.team !== me.team)) expect(other.position.x).toBeGreaterThan(me.position.x);
  });

  it('gives her the point for a ball in the right-hand goal, and the others one for the left', () => {
    const scored = ([['right', 1], ['left', -1]] as const).map(([, way]) => {
      const { start } = plan();
      const { match } = start();
      const [ball] = match.state.balls;
      while (match.state.clock?.phase !== 'play') match.step({});
      for (const player of match.state.players) player.ball = null;
      const line = plan().arena.pitch.length / 2;
      Object.assign(ball!, { held: 'free', holder: null, position: { x: way * (line - 0.1), y: 0.5, z: 1.2 }, velocity: { x: way * 20, y: 0, z: 0 } });
      match.step({});
      return match.state.score;
    });
    expect(scored).toEqual([{ blue: 1, red: 0 }, { blue: 0, red: 1 }]);
  });

  it('lasts as many minutes as its type says', () => {
    setCfg('matchTypes.types.quick.minutesPerHalf', 2);
    expect(matchFor('quick').rules.secondsPerHalf).toBe(120);
    expect(plan().rules?.secondsPerHalf).toBe(120);
    expect(plan('minutes=0.5').rules?.secondsPerHalf).toBe(30);
  });
});
