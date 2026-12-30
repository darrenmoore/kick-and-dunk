import { describe, expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { move } from '../../src/content/lookup.ts';
import { savedSounds } from '../../src/content/sound_files.ts';
import { createMatchSounds } from '../../src/game/match_sounds.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { Clock, MatchEvent } from '../../src/simulation/types.ts';
import { setUp } from '../simulation/bots.ts';
import { plainArena } from '../simulation/practice.ts';

/** Every sound asked for while nobody does anything for a few seconds. */
function listen(seconds: number, setTheMoment: (clock: Clock) => void = () => {}) {
  const heard: string[] = [];
  const audio = { play: (id: string) => void heard.push(id), setHurry: () => {} };
  const setup = setUp(plainArena(), 1);
  const match = createMatch(setup);
  const sounds = createMatchSounds(audio, { myTeam: 'blue', rules: setup.rules });
  if (match.state.clock) setTheMoment(match.state.clock);
  const steps = cfg('game.simulation.stepsPerSecond');
  for (let i = 0; i < seconds * steps; i++) {
    for (const event of match.step({})) sounds.onEvent(event, match.state);
    // Twice, as on a screen that is faster than the match.
    sounds.update(match.state);
    sounds.update(match.state);
  }
  return heard;
}

it('beeps 3, 2, 1 and then go, once each', () => {
  const heard = listen(cfg('game.match.firstKickOffSeconds') + 1);
  expect(heard.filter((id) => id === 'countdown')).toHaveLength(3);
  expect(heard.filter((id) => id === 'countdown-go')).toHaveLength(1);
  expect(heard.indexOf('countdown-go')).toBeGreaterThan(heard.lastIndexOf('countdown'));
});

it('has no count for the quick kick-off after a score', () => {
  const heard = listen(cfg('game.match.kickOffSeconds') + 1, (clock) => {
    clock.phase = 'scored';
    clock.phaseTime = cfg('game.match.scoredSeconds');
  });
  expect(heard).toContain('whistle');
  expect(heard.filter((id) => id.startsWith('countdown'))).toEqual([]);
});

/** The sounds for one thing that happens in a match in which she is blue. */
function soundsFor(event: MatchEvent) {
  const heard: string[] = [];
  const setup = setUp(plainArena(), 1);
  const audio = { play: (id: string) => void heard.push(id), setHurry: () => {} };
  createMatchSounds(audio, { myTeam: 'blue', rules: setup.rules }).onEvent(event, createMatch(setup).state);
  return heard;
}

it.each([['blue', ['say-win', 'crowd-cheer']], [null, ['crowd-cheer']], ['red', ['crowd-oooh']]] as const)('when the winner is %s, there is %s', (winner, sounds) => {
  expect(soundsFor({ type: 'over', winner })).toEqual(sounds);
});

it.each(['goal', 'hoop'] as const)('a %s has a fanfare for her team, and only an oooh for the others', (type) => {
  const score = { type, side: 'left', player: null, points: 1, long: false, ball: 0, at: { x: 0, y: 0, z: 0 } } as const;
  expect(soundsFor({ ...score, team: 'blue' })).toContain(type);
  const theirs = soundsFor({ ...score, team: 'red' });
  expect(theirs).not.toContain(type);
  expect(theirs).toContain('crowd-aww');
});

it('rings for her own shot at the best moment, and for nobody else\'s', () => {
  const setup = setUp(plainArena(), 1);
  const heardFor = (player: string, timing?: 'perfect' | 'wild') => {
    const heard: string[] = [];
    const audio = { play: (id: string) => void heard.push(id), setHurry: () => {} };
    createMatchSounds(audio, { myTeam: 'blue', mine: 'blue-1', rules: setup.rules })
      .onEvent({ type: 'kick', player, ball: 0, strength: 0.7, at: { x: 0, y: 0, z: 0 }, ...(timing ? { timing } : {}) }, createMatch(setup).state);
    return heard;
  };
  expect(heardFor('blue-1', 'perfect')).toEqual(expect.arrayContaining(['perfect', 'kick']));
  expect(heardFor('blue-1', 'wild')).not.toContain('perfect');
  expect(heardFor('red-1', 'perfect')).not.toContain('perfect');
});

it('hurries the music through the last seconds of the last half, and not of the first', () => {
  const setup = setUp(plainArena(), 1, 2, { halves: 2 });
  const { state } = createMatch(setup);
  const hurryIn = (half: number, seconds: number) => {
    let hurry = false;
    const audio = { play: () => {}, setHurry: (on: boolean) => void (hurry = on) };
    const clock: Clock = { phase: 'play', phaseTime: 1, half, seconds, golden: false, winner: null };
    createMatchSounds(audio, { myTeam: 'blue', rules: setup.rules }).update({ ...state, clock });
    return hurry;
  };
  const late = cfg('audio.hurryFromSeconds') - 1;
  expect([hurryIn(1, late), hurryIn(2, late), hurryIn(2, late + 5)]).toEqual([false, true, false]);
});

it('running faster has a whoosh, but not one for every tap of the button', () => {
  const heard: string[] = [];
  const setup = setUp(plainArena(), 1);
  const { state } = createMatch(setup);
  const sounds = createMatchSounds({ play: (id: string) => void heard.push(id), setHurry: () => {} }, { myTeam: 'blue', mine: 'blue-1', rules: setup.rules });
  // Eight times a second for five seconds.
  for (let tap = 0; tap < 40; tap++) {
    state.tick += cfg('game.simulation.stepsPerSecond') / 8;
    sounds.onEvent({ type: 'sprint', player: 'blue-1' }, state);
    sounds.onEvent({ type: 'sprint', player: 'red-1' }, state);
    if (tap === 0) expect(heard).toHaveLength(1);
  }
  expect(heard.length).toBeGreaterThan(1);
  expect(heard.length).toBeLessThan(6);
});

it('hears a kick from where it is, and a score from everywhere', () => {
  const heard: [string, number | undefined][] = [];
  const setup = setUp(plainArena(), 1);
  const { state } = createMatch(setup);
  const audio = { play: (id: string, options: { pan?: number } = {}) => void heard.push([id, options.pan]), setHurry: () => {} };
  const sounds = createMatchSounds(audio, { myTeam: 'blue', rules: setup.rules, panOf: ({ x }) => x / 10 });
  const at = { x: -5, y: 0, z: 0 };
  sounds.onEvent({ type: 'kick', player: 'blue-1', ball: 0, strength: 1, at }, state);
  sounds.onEvent({ type: 'goal', side: 'left', team: 'blue', player: null, points: 1, long: false, ball: 0, at }, state);
  sounds.onEvent({ type: 'whistle', why: 'kick-off' }, state);
  expect(heard[0]).toEqual(['kick', -0.5]);
  expect(heard.slice(1).every(([, pan]) => pan === undefined)).toBe(true);
});

describe('the moves', () => {
  const at = { x: 0, y: 0, z: 0 };
  /** What is heard of these, one after another, in a match in which she is blue-1. Each says how many steps after the one before it is. */
  function hear(...events: [after: number, event: MatchEvent][]) {
    const heard: { id: string; strength?: number; alone?: true; step?: number }[] = [];
    const setup = setUp(plainArena(), 1);
    const { state } = createMatch(setup);
    const audio = { play: (id: string, options: Omit<(typeof heard)[number], 'id'> = {}) => void heard.push({ id, ...options }), setHurry: () => {} };
    const sounds = createMatchSounds(audio, { myTeam: 'blue', mine: 'blue-1', rules: setup.rules });
    for (const [after, event] of events) {
      state.tick += after;
      sounds.onEvent(event, state);
    }
    return heard;
  }
  const act = (id: string, player: string): MatchEvent => ({ type: 'move', stage: 'act', move: id, player, at });
  const hoop: MatchEvent = { type: 'hoop', side: 'left', team: 'blue', player: 'blue-1', points: 2, long: false, ball: 0, at };

  it('have the sound of their own file, and not that of a plain kick on top', () => {
    const sound = move('rocket-kick').cues.act.sound;
    const heard = hear([0, act('rocket-kick', 'blue-1')], [0, { type: 'kick', player: 'blue-1', ball: 0, strength: 1, at, move: 'rocket-kick' }]);
    expect(sound).not.toBeNull();
    expect(heard.map(({ id }) => id)).toEqual([sound]);
  });

  it('are softer for the others, and the family shouts only for her team', () => {
    const [hers, hisMate, theirs] = ['blue-1', 'blue-2', 'red-1'].map((player) => hear([0, act('slam-dunk', player)])[0]);
    expect(hers).toMatchObject({ strength: 1 });
    expect(hers?.alone).toBeUndefined();
    expect(hisMate?.strength).toBeLessThan(1);
    expect(theirs?.strength).toBeLessThan(1);
    expect(theirs?.alone).toBe(true);
    expect(hear([0, act('mega-dunk', 'red-1')])[0], 'a super is as loud for everybody').toMatchObject({ strength: 1, alone: true });
  });

  it('ring higher with every one in a row, only for her team', () => {
    const trick = (team: string, count: number): [number, MatchEvent] => [60, { type: 'trick', team, player: `${team}-1`, move: 'dodge', count, points: 50, at }];
    const combo = (team: string) => hear(...[1, 2, 3].map((count) => trick(team, count))).filter(({ id }) => id === 'combo').map(({ step }) => step);
    expect(combo('blue')).toEqual([0, 1, 2]);
    expect(combo('red')).toEqual([]);
    expect(hear([0, { type: 'hype-full', team: 'blue' }]).map(({ id }) => id).sort()).toEqual(['hype-full', 'say-super-ready']);
    expect(hear([0, { type: 'hype-full', team: 'red' }])).toEqual([]);
  });

  it('leave out the net right after a dunk, and only then', () => {
    const net = (after: number) => hear([0, act('slam-dunk', 'blue-1')], [after, hoop]).some(({ id }) => id === 'swish');
    expect([net(3), net(60)]).toEqual([false, true]);
  });

  it('ask only for sounds that there are', () => {
    const sounds = Object.values(import.meta.glob<{ id: string }>('../../content/audio/*.json', { eager: true, import: 'default' })).map(({ id }) => id);
    const moves = Object.values(import.meta.glob<{ id: string }>('../../content/moves/*.json', { eager: true, import: 'default' })).map(({ id }) => id);
    const asked = moves.flatMap((id) => Object.values(move(id).cues).flatMap(({ sound }) => sound ?? []));
    expect(asked.length).toBeGreaterThan(moves.length);
    expect(asked.filter((sound) => !sounds.includes(sound))).toEqual([]);
  });
});

describe('the voice of the stadium', () => {
  const at = { x: 0, y: 0, z: 0 };
  const score = { side: 'left', player: null, points: 1, long: false, ball: 0, at } as const;
  const said = (event: MatchEvent) => soundsFor(event).filter((id) => id.startsWith('say-'));

  it('calls a goal for our team by the move that made it', () => {
    expect(said({ ...score, type: 'goal', team: 'blue' })).toEqual(['say-goal']);
    expect(said({ ...score, type: 'goal', team: 'blue', move: 'rocket-kick' })).toEqual(['say-rocket-kick']);
    expect(said({ ...score, type: 'hoop', team: 'blue', move: 'mega-dunk' })).toEqual(['say-mega-dunk']);
  });

  it('says nothing about an ordinary hoop, or what the others score', () => {
    expect(said({ ...score, type: 'hoop', team: 'blue' })).toEqual([]);
    expect(said({ ...score, type: 'hoop', team: 'red', move: 'mega-dunk' })).toEqual([]);
  });

  it('does not talk about Hype while it is still calling a goal', () => {
    const heard: string[] = [];
    const setup = setUp(plainArena(), 1);
    const { state } = createMatch(setup);
    const sounds = createMatchSounds({ play: (id) => void heard.push(id), setHurry: () => {} }, { myTeam: 'blue', rules: setup.rules });
    sounds.onEvent({ ...score, type: 'goal', team: 'blue' }, state);
    sounds.onEvent({ type: 'hype-full', team: 'blue' }, state);
    expect(heard).not.toContain('say-super-ready');
    const later = state.tick + (cfg('audio.stadium.quietSeconds') + 1) * cfg('game.simulation.stepsPerSecond');
    sounds.onEvent({ type: 'hype-full', team: 'blue' }, { ...state, tick: later });
    expect(heard).toContain('say-super-ready');
  });

  it('has a sound for everything it can say', () => {
    const { goal, moves } = cfg('audio.stadium');
    const ids = savedSounds().map(({ id }) => id);
    expect([goal, ...Object.values(moves)].filter((id) => !ids.includes(id))).toEqual([]);
    expect(Object.keys(moves).map((id) => move(id).id)).toEqual(Object.keys(moves));
  });
});
