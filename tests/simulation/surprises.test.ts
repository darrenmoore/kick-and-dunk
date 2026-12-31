import { afterEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { arenaShape } from '../../src/simulation/arena_shape.ts';
import { createMatch } from '../../src/simulation/match.ts';
import { surprises } from '../../src/simulation/surprises/index.ts';
import { createBots } from '../../src/simulation/ai/bot.ts';
import { createPlayback } from '../../src/game/saved/playback.ts';
import { replay } from '../../src/game/saved/replay.ts';
import type { Command, MatchEvent, MatchSetup, MatchState, Vec3 } from '../../src/simulation/types.ts';
import { playMatch, setUp } from './bots.ts';
import { only, plainArena } from './practice.ts';
import { playAndKeep } from './saved.ts';

const arena = plainArena();
const STILL: Command = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };
const IDS = Object.keys(surprises);
const others = (id: string) => IDS.filter((each) => each !== id);
afterEach(resetCfg);

type Told = Extract<MatchEvent, { type: 'surprise' }>;
interface Seen extends Pick<MatchState, 'tick'> { event: Told; state: MatchState }

function watch(setup: MatchSetup): { seen: Seen[]; events: MatchEvent[] } {
  const seen: Seen[] = [];
  const all: MatchEvent[] = [];
  playMatch(setup, 'medium', 'clumsy', (state, events) => {
    all.push(...events);
    for (const event of only(events, 'surprise')) seen.push({ event, tick: state.tick, state: structuredClone(state) });
  });
  return { seen, events: all };
}

/** A match of two teams where nobody does anything unless told, with just this surprise in it. */
function quietMatch(id: string, { clock = 60, seed = 1, setup: more = {} }: { clock?: number; seed?: number; setup?: Partial<MatchSetup> } = {}) {
  setCfg('surprises.many', { none: 0, two: 0 });
  setCfg('surprises.rocket.chance', 1);
  const setup: MatchSetup = { ...setUp(arena, seed, 2, { halves: 1, secondsPerHalf: clock }), surprises: { last: others(id) }, ...more };
  const match = createMatch(setup);
  const events: MatchEvent[] = [];
  const step = (commands: Record<string, Command> = {}) => {
    const now = match.step(commands);
    events.push(...now);
    return now;
  };
  const until = (done: () => boolean, most = 90) => {
    for (let i = 0; i < most * 60 && !done(); i++) step();
    expect(done()).toBe(true);
  };
  const who = (name: string) => {
    const found = match.state.players.find((each) => each.id === name);
    if (!found) throw new Error(name);
    return found;
  };
  const [ball] = match.state.balls;
  if (!ball) throw new Error('No ball');
  return { match, events, step, until, who, ball };
}

describe('surprises in whole matches', () => {
  it('begin only in play, one at a time, two and a rocket at most, and never what there was last time', { timeout: 60_000 }, () => {
    const came: Record<string, number> = {};
    for (let seed = 1; seed <= 24; seed++) {
      const last = [IDS[seed % IDS.length] ?? ''];
      const { seen } = watch({ ...setUp(arena, seed, 2, { secondsPerHalf: 45 }), surprises: { last } });
      let now: string | null = null;
      const here = seen.filter(({ event }) => event.stage === 'here').map(({ event }) => event.surprise);
      for (const { event, state } of seen) {
        expect(last).not.toContain(event.surprise);
        if (event.stage === 'coming') {
          expect(now).toBeNull();
          expect(state.clock).toMatchObject({ phase: 'play', golden: false });
        }
        if (event.stage === 'here') expect(state.clock?.phase).toBe('play');
        now = event.stage === 'coming' || event.stage === 'here' ? event.surprise : null;
      }
      expect(here.filter((id) => !surprises[id]?.onTop).length).toBeLessThanOrEqual(2);
      expect(new Set(here).size).toBe(here.length);
      for (const id of here) came[id] = (came[id] ?? 0) + 1;
    }
    expect(came.star).toBeGreaterThan(0);
  });

  it('change nothing about what a goal and a hoop count', { timeout: 60_000 }, () => {
    const { points } = setUp(arena, 1);
    for (let seed = 1; seed <= 8; seed++) {
      const { events } = watch({ ...setUp(arena, seed, 2, { secondsPerHalf: 45 }), surprises: { last: [] } });
      for (const event of events) {
        if (event.type === 'goal') expect(event.points).toBe(points.goal);
        if (event.type === 'hoop') expect(event.points).toBe(event.long ? points.longHoop : points.hoop);
      }
    }
  });

  it('are not there when nobody asked for them', { timeout: 60_000 }, () => {
    expect(watch(setUp(arena, 4)).seen).toEqual([]);
  });

  it('play out the same again from a saved game, and are there when it is looked at', { timeout: 60_000 }, () => {
    setCfg('surprises.many', { none: 0, two: 1 });
    const setup: MatchSetup = { ...setUp(arena, 5, 2, { secondsPerHalf: 40 }), surprises: { last: ['golden-hoops'] } };
    const { game } = playAndKeep({ setup, people: ['blue-1'], computer: { difficulty: 'medium', seed: 6 } });
    const told = game.parts.flatMap(({ events }) => events).filter((event) => event.type === 'surprise');
    expect(told.map(({ stage }) => stage)).toContain('here');
    expect(replay(game)).toMatchObject({ result: 'same' });
    const [first] = told;
    if (!first) throw new Error('None');
    const playback = createPlayback(game);
    expect(playback.stateAt(first.step - 1).surprise).toBeNull();
    expect(playback.stateAt(first.step + 1).surprise).toMatchObject({ id: first.surprise, stage: 'coming' });
  });
});

describe('the star', () => {
  it('fills the bar of whoever runs to it, and lies nearer the team that is behind', () => {
    const { match, until, events, who } = quietMatch('star');
    match.state.score.red = 2;
    until(() => match.state.surprise?.stage === 'here');
    const at = match.state.surprise?.at;
    // Blue scores on the right, so its own half is on the left.
    expect(at?.x).toBeLessThan(0);
    Object.assign(who('blue-1').position, { x: at?.x, z: at?.z });
    until(() => match.state.surprise === null, 1);
    expect(only(events, 'surprise').at(-1)).toMatchObject({ stage: 'taken', team: 'blue', player: 'blue-1' });
    expect(match.state.hype.blue?.full).toBe(1);
    expect(match.state.hype.red?.full).toBe(0);
  });

  it('goes away when nobody wants it, and does not come to a team without a super', () => {
    const { match, until, events } = quietMatch('star');
    until(() => events.some((event) => event.type === 'surprise' && event.stage === 'gone'));
    expect(match.state.hype.blue?.full).toBe(0);

    const without = quietMatch('star', { setup: { moves: { blue: ['header'], red: cfg('tricks.usual') } } });
    without.until(() => (without.match.state.clock?.seconds ?? 60) < 1);
    expect(only(without.events, 'surprise')).toEqual([]);
  });

  it('is fetched by the computer', { timeout: 30_000 }, () => {
    setCfg('surprises.many', { none: 0, two: 0 });
    let fetched = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const setup: MatchSetup = { ...setUp(arena, seed, 2, { halves: 1, secondsPerHalf: 60 }), surprises: { last: others('star') } };
      const match = createMatch(setup);
      const bots = createBots(setup, { people: [], difficulty: 'medium', seed });
      while (match.state.clock?.phase !== 'over') {
        for (const event of match.step(bots.commands(match.state))) if (event.type === 'surprise' && event.stage === 'taken') fetched++;
      }
    }
    expect(fetched).toBeGreaterThan(4);
  });
});

describe('the golden hoops', () => {
  /** After a while without a score, with everybody in the middle. */
  function golden() {
    const game = quietMatch('golden-hoops', { clock: 120 });
    const players = game.match.state.players.filter(({ role }) => role === 'player');
    return { ...game, players };
  }

  it('begin only when nobody but a keeper is near a hoop', () => {
    const { match, until, players, step } = golden();
    const [first, second] = players;
    if (!first || !second) throw new Error('Nobody');
    const atHoop = arena.pitch.length / 2 - 2;
    const wait = (seconds: number) => {
      for (let i = 0; i < 60 * seconds; i++) step();
    };
    second.position.x = 0;
    first.position.x = atHoop;
    wait(cfg('surprises.goldenHoops.quietSeconds') + 8);
    expect(match.state.surprise).toBeNull();
    first.position.x = 0;
    until(() => match.state.surprise?.stage === 'coming', 1);
    // Off again while it is coming.
    first.position.x = atHoop;
    wait(cfg('surprises.goldenHoops.comingSeconds') + 1);
    expect(match.state.surprise?.stage).toBe('coming');
    first.position.x = 0;
    step();
    expect(match.state.surprise?.stage).toBe('here');
  });

  it('stay through a goal, and pay for the first hoop', () => {
    const { match, until, ball, players, events } = golden();
    until(() => {
      for (const { position } of players) position.x = 0;
      return match.state.surprise?.stage === 'here';
    });
    const [, right] = arenaShape(arena).ends;
    const put = (position: Vec3, velocity: Vec3) => {
      for (const player of match.state.players) Object.assign(player, { ball: null, position: { x: 0, y: 0, z: 3 } });
      Object.assign(ball, { held: 'free', holder: null, live: true, lastTouch: 'blue-1', position, velocity });
    };
    put({ x: right.goal.x - 0.4, y: 0.3, z: 0 }, { x: 20, y: 0, z: 0 });
    until(() => events.some(({ type }) => type === 'goal'), 1);
    expect(match.state.surprise?.stage).toBe('here');
    expect(match.state.hype.blue?.full).toBe(0);
    until(() => match.state.clock?.phase === 'play' && (match.state.clock.phaseTime > 0.1), 10);
    put({ ...right.hoop, y: right.hoop.y + 0.5 }, { x: 0, y: -2, z: 0 });
    until(() => match.state.surprise === null, 1);
    expect(only(events, 'surprise').at(-1)).toMatchObject({ stage: 'taken', team: 'blue' });
    expect(match.state.hype).toMatchObject({ blue: { full: 1 }, red: { full: 0 } });
  });
});

describe('the present', () => {
  it('comes when the match drags, also in one that was to have no surprises, and not before', () => {
    setCfg('surprises.many', { none: 1, two: 0 });
    const match = createMatch({ ...setUp(arena, 1, 2, { halves: 1, secondsPerHalf: 60 }), surprises: { last: others('present') } });
    let before = 0;
    for (let i = 0; i < 60 * 40 && !match.state.surprise; i++) {
      before = match.state.dragging;
      match.step({});
    }
    expect(match.state.surprise).toMatchObject({ id: 'present', stage: 'coming' });
    expect(before).toBeCloseTo(1, 1);
  });

  it('cannot be taken out of the air, and makes whoever takes it faster, without a press and without getting tired', () => {
    const { match, until, events, who, step } = quietMatch('present');
    until(() => match.state.surprise?.stage === 'here');
    const at = match.state.surprise?.at;
    if (!at) throw new Error('No place');
    const blue = who('blue-1');
    Object.assign(blue.position, { x: at.x, z: at.z });
    const from = match.state.tick;
    until(() => match.state.surprise === null, 3);
    expect((match.state.tick - from) / 60).toBeCloseTo(cfg('surprises.present.fliesSeconds'), 1);
    expect(only(events, 'surprise').at(-1)).toMatchObject({ stage: 'taken', surprise: 'present', player: 'blue-1' });
    expect(match.state.hype.blue?.full, 'that is what the star is for').toBe(0);

    // As fast as anybody runs with the ball while they hold the button.
    const { runSpeed, sprintSpeed } = cfg('game.player');
    const fastest = runSpeed + (sprintSpeed - runSpeed) * cfg('game.sprint.withBall');
    const along: Command = { ...STILL, move: { x: 0, z: blue.position.z > 0 ? -1 : 1 } };
    for (let i = 0; i < 30; i++) step({ 'blue-1': along });
    expect(Math.hypot(blue.velocity.x, blue.velocity.z)).toBeCloseTo(fastest * cfg('surprises.present.faster'), 1);
    expect(blue.energy).toBe(1);
    for (let i = 0; i < 60 * cfg('surprises.present.quickSeconds'); i++) step();
    expect(blue.quick).toBe(0);
    along.move.z *= -1;
    for (let i = 0; i < 30; i++) step({ 'blue-1': along });
    expect(Math.hypot(blue.velocity.x, blue.velocity.z)).toBeCloseTo(cfg('game.player.runSpeed'), 1);
  });
});

describe('the rocket', () => {
  it('is only for the team that is behind and can still catch up', () => {
    const { match, until, events } = quietMatch('rocket');
    match.state.score.red = 2;
    until(() => match.state.surprise === null && events.some(({ type }) => type === 'surprise'));
    expect(only(events, 'surprise').at(-1)).toMatchObject({ stage: 'taken', team: 'blue' });
    expect(match.state.hype).toMatchObject({ blue: { full: 1 }, red: { full: 0 } });
  });

  it.each([0, 9])('does not come with %i points between them', (points) => {
    const { match, until, events } = quietMatch('rocket');
    match.state.score.red = points;
    until(() => (match.state.clock?.seconds ?? 0) < 1 && match.state.tick > 600);
    expect(only(events, 'surprise')).toEqual([]);
  });
});

it('goes on sooner after a score of the others', () => {
  const times = (team: string) => {
    const { match, until, ball } = quietMatch('star', { setup: { quickAfter: ['red'] } });
    until(() => match.state.clock?.phase === 'play');
    for (const player of match.state.players) Object.assign(player, { ball: null, position: { x: 0, y: 0, z: 3 } });
    const end = team === 'blue' ? 1 : -1;
    Object.assign(ball, { held: 'free', holder: null, live: true, lastTouch: `${team}-1`, position: { x: end * (arena.pitch.length / 2 - 0.4), y: 0.3, z: 0 }, velocity: { x: end * 20, y: 0, z: 0 } });
    until(() => match.state.clock?.phase === 'scored', 2);
    const from = match.state.tick;
    until(() => match.state.clock?.phase === 'kick-off', 5);
    return (match.state.tick - from) / 60;
  };
  expect(times('red')).toBeCloseTo(cfg('game.match.scoredByOthersSeconds'), 1);
  expect(times('blue')).toBeCloseTo(cfg('game.match.scoredSeconds'), 1);
});
