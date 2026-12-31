import { describe, expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { createBots } from '../../src/simulation/ai/bot.ts';
import { isStyle, numbersOf, skillOf, styleIds } from '../../src/simulation/ai/numbers.ts';
import { createEyes } from '../../src/simulation/ai/sight.ts';
import { arenaShape } from '../../src/simulation/arena_shape.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { MatchState } from '../../src/simulation/types.ts';
import { playMatch, setUp, withoutMoves } from './bots.ts';
import { plainArena } from './practice.ts';

const arena = plainArena();
const short = { secondsPerHalf: 40 };

// Balance and hundreds of matches are for scripts/matches.mjs. These only see that everything holds together.
describe('the computer against itself', () => {
  it.each([[1, 'easy'], [2, 'easy'], [2, 'hard'], [3, 'medium'], [5, 'hard']] as const)('finishes a match of %i a side on %s', (side, level) => {
    let crowded = 0;
    let steps = 0;
    const { problems, untouched, counts } = playMatch(setUp(arena, 11, side, short), level, null, ({ players, balls, clock }) => {
      if (clock?.phase !== 'play') return;
      steps++;
      const [ball] = balls;
      const near = players.filter(({ team, role, position }) => ball && team === 'blue' && role === 'player'
        && Math.hypot(position.x - ball.position.x, position.z - ball.position.z) < 2);
      if (near.length > 2) crowded++;
    });
    expect(problems).toEqual([]);
    expect(untouched).toBeLessThan(10);
    expect((counts.blue?.kick ?? 0) + (counts.blue?.throw ?? 0) + (counts.blue?.pass ?? 0)).toBeGreaterThan(5);
    expect((counts.red?.kick ?? 0) + (counts.red?.throw ?? 0) + (counts.red?.pass ?? 0)).toBeGreaterThan(5);
    expect(crowded / steps).toBeLessThan(0.1);
  }, 30_000);

  it('comes out exactly the same a second time, and differently with other luck', () => {
    const play = (seed: number) => {
      let last: MatchState | undefined;
      playMatch(setUp(arena, seed, 2, { secondsPerHalf: 15 }), 'medium', 'clumsy', (state) => void (last = state));
      return structuredClone(last);
    };
    const [one, same, other] = [play(4), play(4), play(5)];
    expect(same).toEqual(one);
    expect(other).not.toEqual(one);
  }, 30_000);
});

it.each(styleIds().filter(isStyle))('never stands still for ever with the ball: %s, with nobody coming for it', (style) => {
  let longest = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const all = setUp(arena, seed, 2, { secondsPerHalf: 40 });
    const setup = { ...all, players: all.players.filter(({ id }) => id !== 'blue-1') };
    const match = createMatch(setup);
    const bots = createBots(setup, { people: [], difficulty: 'hard', style, seed });
    let since = 0;
    let at = { x: 0, z: 0 };
    for (let i = 0; i < 60 * 40; i++) {
      match.step(bots.commands(match.state));
      const { players, balls, clock } = match.state;
      const holder = players.find(({ id, team, role }) => id === balls[0]?.holder && team === 'red' && role === 'player');
      if (!holder || clock?.phase !== 'play' || Math.hypot(holder.position.x - at.x, holder.position.z - at.z) > 0.5) {
        at = { ...(holder?.position ?? at) };
        since = i;
      }
      longest = Math.max(longest, i - since);
    }
  }
  expect(longest / 60).toBeLessThan(4);
}, 30_000);

describe('the players on a person\'s team', () => {
  /** Everything the bots press in one match that somebody else plays, for each of them. */
  const pressed = (difficulty: 'easy' | 'hard', side: number) => {
    const setup = setUp(arena, 3, side, { secondsPerHalf: 20 });
    const bots = createBots(setup, { people: ['blue-1'], difficulty, seed: 8 });
    const all: Record<string, string> = {};
    playMatch(setup, 'medium', null, (state) => {
      for (const [id, command] of Object.entries(bots.commands(state))) all[id] = (all[id] ?? '') + JSON.stringify(command);
    });
    return all;
  };

  it('have the level of the match, but her keeper is as good on easy as on hard while she has no friends from the computer', () => {
    const same = (side: number) => {
      const [easy, hard] = [pressed('easy', side), pressed('hard', side)];
      return Object.keys(easy).filter((id) => easy[id] === hard[id]);
    };
    expect(same(2)).toEqual(['blue-0']);
    expect(same(3)).toEqual([]);
  }, 30_000);
});

it('nobody sees what happened before their reaction time is over', () => {
  const { state } = createMatch(setUp(arena, 1));
  const [left, right] = arenaShape(arena).ends;
  const look = createEyes('red-1', { own: right, theirs: left });
  const perSecond = cfg('game.simulation.stepsPerSecond');
  const ballSeen = () => look(state, 0.25)?.ball.position.z;
  Object.assign(state.balls[0]!, { held: 'free', holder: null });
  for (let i = 0; i < perSecond; i++) ballSeen();
  state.balls[0]!.position.z = 3;
  const seen = Array.from({ length: perSecond }, ballSeen);
  expect(seen.indexOf(3) / perSecond).toBeCloseTo(0.25, 1);
});

describe('somebody who only stands there with the ball', () => {
  /** Seconds after the whistle until somebody else has it, and how far the other keeper walked before that. */
  const stand = (seed: number) => {
    const setup = setUp(arena, seed);
    const match = createMatch(setup);
    const bots = createBots(setup, { people: ['blue-1'], difficulty: 'easy', seed });
    const [ball] = match.state.balls;
    const keeper = match.state.players.find(({ id }) => id === 'red-0');
    let walked = 0;
    while (match.state.clock?.phase === 'kick-off') match.step(bots.commands(match.state));
    const began = match.state.tick;
    while (ball?.holder === 'blue-1' && match.state.tick - began < 1200) {
      match.step(bots.commands(match.state));
      walked += Math.hypot(keeper?.velocity.x ?? 0, keeper?.velocity.z ?? 0) / 60;
    }
    return { left: (match.state.tick - began) / 60, walked };
  };
  const stands = [1, 2, 3, 4, 5].map(stand);

  it('is given time to read the buttons at the first kick-off, but not for ever', () => {
    for (const { left } of stands) {
      expect(left).toBeGreaterThan(4);
      expect(left).toBeLessThan(8);
    }
  });

  it('does not see the other keeper run to and fro', () => {
    const sum = (of: 'walked' | 'left') => stands.reduce((so, each) => so + each[of], 0);
    expect(sum('walked') / sum('left')).toBeLessThan(0.4);
  });
});

describe('somebody who stays in their own corner with the ball', () => {
  /** She runs to and fro there for a while. How near the closest of them comes in each second, and how often somebody tackles. */
  const corner = (difficulty: 'easy' | 'medium' | 'hard', seed: number) => {
    const setup = withoutMoves(setUp(arena, seed));
    const match = createMatch(setup);
    const bots = createBots(setup, { people: ['blue-1'], difficulty, style: 'thailand', seed });
    const { state } = match;
    const [ball, her, foe] = [state.balls[0]!, state.players.find(({ id }) => id === 'blue-1')!, state.players.find(({ id }) => id === 'red-1')!];
    while (state.clock?.phase === 'kick-off') match.step(bots.commands(state));
    const deep = -(arena.pitch.length / 2 - 2.5);
    const near: number[] = [];
    let tackles = 0;
    for (let step = 0; step < 25 * 60; step++) {
      // Whatever a tackle did, she has it again: this is about when they come, not about who wins it.
      if (ball.holder !== 'blue-1' || Math.abs(her.position.x - deep) > 4) {
        her.position = { x: deep, y: 0, z: 0 };
        ball.position = { x: deep, y: cfg('game.ball.radius'), z: 0.1 };
        ball.velocity = { x: 0, y: 0, z: 0 };
      }
      const move = { x: 0, z: Math.floor(step / 60) % 2 ? 1 : -1 };
      tackles += match.step({ ...bots.commands(state), 'blue-1': { move, pass: false, shoot: false, special: false, run: false } }).filter(({ type, ...event }) => type === 'tackle' && 'player' in event && event.player === 'red-1').length;
      const second = Math.floor(step / 60);
      near[second] = Math.min(near[second] ?? Infinity, Math.hypot(foe.position.x - her.position.x, foe.position.z - her.position.z));
    }
    return { near, tackles, first: near.findIndex((metres) => metres < 3) };
  };
  const seeds = [1, 2, 3, 4];

  it('is left in peace for a while, then somebody comes, and goes back again', { timeout: 30_000 }, () => {
    for (const seed of seeds) {
      const { near, first } = corner('medium', seed);
      expect(first, `seed ${seed}`).toBeGreaterThanOrEqual(4);
      expect(first, `seed ${seed}`).toBeLessThanOrEqual(11);
      expect(near.slice(first).some((metres) => metres > 4.5), `seed ${seed} goes back`).toBe(true);
    }
  });

  it('is left longer on easy than on hard', { timeout: 30_000 }, () => {
    const sum = (level: 'easy' | 'hard') => seeds.reduce((so, seed) => so + corner(level, seed).first, 0);
    expect(sum('easy')).toBeGreaterThan(sum('hard'));
  });
});

describe('a computer keeper with the ball', () => {
  // Metres from the keeper to their own player, and from that player to an opponent.
  it.each([
    ['up the pitch', { x: 5, z: 2 }, 9],
    ['covered by an opponent', { x: 5, z: 2 }, 1.2],
    ['right beside them', { x: 0.2, z: 1.2 }, 9],
  ])('gives it to their own player who is %s', (_, mate, room) => {
    const { rules: _none, ...setup } = setUp(arena, 5);
    const match = createMatch(setup);
    const bots = createBots(setup, { people: ['blue-1'], difficulty: 'easy', seed: 3 });
    const [keeper, player, , foe] = match.state.players;
    const [ball] = match.state.balls;
    if (!keeper || !player || !foe || !ball) throw new Error('Nobody there');
    Object.assign(player.position, { x: keeper.position.x + mate.x, z: mate.z });
    Object.assign(foe.position, { x: player.position.x + room, z: mate.z });
    Object.assign(ball, { position: { x: keeper.position.x + 1, y: 0.8, z: 0 }, velocity: { x: -6, y: 1, z: 0 } });
    const had: string[] = [];
    for (let i = 0; i < 360; i++) {
      match.step({ 'blue-0': bots.commands(match.state)['blue-0'] ?? { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false } });
      if (ball.holder && had.at(-1) !== ball.holder) had.push(ball.holder);
    }
    expect(had.slice(0, 2)).toEqual(['blue-0', 'blue-1']);
  });

  it('waits a moment while their player is rushing about, because nobody can say where they will be', () => {
    /** Seconds until it throws, to somebody who is there and going this fast. */
    const throwsAfter = (speed: number) => {
      const { rules: _none, ...setup } = setUp(arena, 5);
      const match = createMatch(setup);
      const bots = createBots(setup, { people: ['blue-1'], difficulty: 'easy', seed: 3 });
      const [keeper, player] = match.state.players;
      const [ball] = match.state.balls;
      if (!keeper || !player || !ball) throw new Error('Nobody there');
      Object.assign(ball, { position: { x: keeper.position.x + 1, y: 0.8, z: 0 }, velocity: { x: -6, y: 1, z: 0 } });
      for (let i = 0; i < 360; i++) {
        Object.assign(player, { position: { x: keeper.position.x + 5, y: 0, z: 2 }, velocity: { x: 0, y: 0, z: speed } });
        const events = match.step({ 'blue-0': bots.commands(match.state)['blue-0'] ?? { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false } });
        if (events.some(({ type }) => type === 'throw' || type === 'pass')) return i / 60;
      }
      return Infinity;
    };
    expect(throwsAfter(cfg('game.player.sprintSpeed'))).toBeGreaterThan(throwsAfter(0) + 1);
  });
});

it('never writes to the match, and never runs faster than a person can ask to', () => {
  const setup = setUp(arena, 2);
  const match = createMatch(setup);
  const bots = createBots(setup, { people: ['blue-1'], difficulty: 'hard', seed: 3 });
  for (let i = 0; i < 900; i++) {
    const before = structuredClone(match.state);
    const commands = bots.commands(match.state);
    expect(match.state).toEqual(before);
    expect(Object.keys(commands).sort()).toEqual(['blue-0', 'red-0', 'red-1']);
    for (const { move } of Object.values(commands)) expect(Math.hypot(move.x, move.z)).toBeLessThan(1.001);
    match.step(commands);
  }
  expect(bots.notes()['red-1']).not.toBe('');
});

describe('running faster', () => {
  /** What one of them does in a match against the same level: the share of the time it runs faster, the longest, and when. */
  const rushes = (difficulty: 'easy' | 'hard') => {
    let steps = 0, running = 0, longest = 0, now = 0;
    const moments = { withBall: 0, without: 0, keeper: 0 };
    for (const seed of [3, 4, 5]) {
      playMatch(setUp(arena, seed, 2, { secondsPerHalf: 60 }), difficulty, null, ({ players, clock }) => {
        if (clock?.phase !== 'play') return;
        for (const { role, sprinting, ball } of players) if (sprinting) moments[role === 'keeper' ? 'keeper' : ball === null ? 'without' : 'withBall']++;
        const one = players.find(({ id }) => id === 'red-1');
        steps++;
        now = one?.sprinting ? now + 1 : 0;
        running += Number(now > 0);
        longest = Math.max(longest, now);
      });
    }
    return { share: running / steps, longest: longest / cfg('game.simulation.stepsPerSecond'), moments };
  };

  it('is rare on easy, often enough on hard, with the ball and without, and never for long', () => {
    const [easy, hard] = [rushes('easy'), rushes('hard')];
    expect(easy.share).toBeLessThan(0.05);
    expect(hard.share).toBeGreaterThan(easy.share * 2);
    expect(hard.share).toBeLessThan(0.25);
    expect(Math.max(easy.longest, hard.longest)).toBeLessThan(1.5);
    expect(hard.moments.withBall).toBeGreaterThan(0);
    expect(hard.moments.without).toBeGreaterThan(0);
    expect(easy.moments.keeper + hard.moments.keeper).toBe(0);
  }, 30_000);
});

it('levels differ in how they notice, choose and aim, and have nothing to do with speed', () => {
  const [easy, medium, hard] = (['easy', 'medium', 'hard'] as const).map((level) => skillOf(numbersOf(level)).reactions.reactionSeconds);
  expect(JSON.stringify([cfg('ai'), cfg('difficulty')])).not.toMatch(/speed/i);
  expect(easy).toBeGreaterThan(medium ?? 0);
  expect(medium).toBeGreaterThan(hard ?? 0);
});
