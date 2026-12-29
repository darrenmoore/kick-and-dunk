import { PerspectiveCamera } from 'three';
import { expect, test } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { createStepper } from '../../src/core/clock.ts';
import { createRandom } from '../../src/core/random.ts';
import { aimArenaCamera } from '../../src/presentation/arena/camera.ts';
import type { Quality } from '../../src/presentation/arena/piece.ts';
import { isSuper, lookOf } from '../../src/presentation/match/move_looks.ts';
import { createShow } from '../../src/presentation/match/show.ts';
import { effects } from '../../src/presentation/library/registry.ts';
import { createBots } from '../../src/simulation/ai/bot.ts';
import { createMatch } from '../../src/simulation/match.ts';
import { arrange } from '../../src/simulation/moves/scenes.ts';
import type { MatchState } from '../../src/simulation/types.ts';
import { setUp, withoutMoves } from '../simulation/bots.ts';
import { plainArena } from '../simulation/practice.ts';
import { withoutScreen } from './no_screen.ts';

withoutScreen();

const arena = plainArena();
// Only one team may score in it, and any new number for a move could change that.
const setup = withoutMoves(setUp(arena, 1));
const second = cfg('game.simulation.stepsPerSecond');

function start() {
  const match = createMatch(setup);
  const bots = createBots(setup, { people: [], difficulty: 'hard', seed: 3 });
  return { state: match.state, step: () => match.step(bots.commands(match.state)) };
}

/** Until a few seconds after the first score. */
function withoutPicture(): MatchState {
  const { state, step } = start();
  let until = 180 * second;
  while (state.tick < until) {
    if (step().some(({ type }) => type === 'goal' || type === 'hoop')) until = Math.min(until, state.tick + 4 * second);
  }
  return state;
}

/** As play.ts does it, with pictures that come unevenly. */
function withShow(until: number, myTeam: string, quality: Quality, calm: boolean, effects: number) {
  const { state, step } = start();
  const camera = new PerspectiveCamera(40, 16 / 9);
  aimArenaCamera(camera, arena);
  camera.updateMatrixWorld();
  const show = createShow({ arena, camera, quality, myTeam, settings: () => ({ effects, calm }) });
  const stepper = createStepper(second);
  const random = createRandom(9);
  let before = structuredClone(state);
  let slowest = 1;
  while (state.tick < until) {
    const seconds = 0.004 + random() * 0.04;
    slowest = Math.min(slowest, show.pace);
    const { steps, between } = stepper.advance(seconds * show.pace);
    for (let i = 0; i < steps && state.tick < until; i++) {
      before = structuredClone(state);
      for (const event of step()) show.onEvent(event, state);
    }
    show.draw(before, state, between, seconds);
  }
  show.dispose();
  return { state, slowest };
}

test('fireworks, slow motion and picture quality never change how a match goes', () => {
  const plain = withoutPicture();
  const scored = Object.keys(plain.score).filter((team) => plain.score[team]);
  expect(scored, 'one team scores, or this shows nothing').toHaveLength(1);
  const [ours = '', theirs = ''] = [scored[0], Object.keys(plain.score).find((team) => !scored.includes(team))];

  const best = withShow(plain.tick, ours, 'high', false, 1);
  expect(best.slowest).toBeCloseTo(cfg('effects.slowMotion.speed'));
  expect(best.state).toEqual(plain);

  const other = withShow(plain.tick, theirs, 'high', false, 1);
  expect(other.slowest, 'nothing slows down when the others score').toBe(1);
  expect(other.state).toEqual(plain);

  const calm = withShow(plain.tick, ours, 'low', true, 0.3);
  expect(calm.slowest, 'nothing slows down in a calmer picture').toBe(1);
  expect(calm.state).toEqual(plain);
}, 30_000);

/** Somebody does a move by the book, and nobody else does anything. */
function moveShown(moment: string, calm: boolean, watched = true) {
  const { rules: _, ...plain } = setUp(arena, 1);
  const match = createMatch(plain);
  const her = match.state.players.find(({ role }) => role !== 'keeper');
  if (!her) throw new Error('nobody plays');
  const { first, button, move } = arrange(match, plain, moment, { her: her.id });
  const camera = new PerspectiveCamera(40, 16 / 9);
  aimArenaCamera(camera, arena);
  camera.updateMatrixWorld();
  const show = createShow({ arena, camera, quality: 'high', myTeam: her.team, settings: () => ({ effects: 1, calm }) });
  const stepper = createStepper(second);
  const still = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };
  const commands = [...first, { ...still, move, [button]: true }];
  let before = structuredClone(match.state);
  let did: string | undefined;
  let scored = false;
  /** Real seconds since the last picture in which she was still winding up. */
  let since = 0;
  const seen: { pace: number; winds: boolean; since: number; scored: boolean }[] = [];
  while (match.state.tick < 4 * second) {
    const { steps, between } = stepper.advance((1 / 60) * (watched ? show.pace : 1));
    for (let i = 0; i < steps && match.state.tick < 4 * second; i++) {
      before = structuredClone(match.state);
      for (const event of match.step({ [her.id]: commands.shift() ?? { ...still, move } })) {
        if (event.type === 'move') did = event.move;
        scored ||= event.type === 'goal' || event.type === 'hoop';
        show.onEvent(event, match.state);
      }
    }
    show.draw(before, match.state, between, 1 / 60);
    const winds = (match.state.players.find(({ id }) => id === her.id)?.move?.through ?? 1) < 1;
    since = winds ? 0 : since + 1 / 60;
    seen.push({ pace: show.pace, winds, since, scored });
  }
  show.dispose();
  return { state: match.state, did, seen };
}

test.each(['super-kick', 'super-dunk'])('time slows down while she winds up a %s, and only then', (moment) => {
  const { did = '', seen, state } = moveShown(moment, false);
  expect(isSuper(did), 'she did one').toBe(true);
  expect(Math.min(...seen.filter(({ winds }) => winds).map(({ pace }) => pace))).toBeCloseTo(cfg('moves')[did]?.slow ?? 0);
  // A blink of standing still as it is hit, and then back. What comes after a score is another matter.
  const { backSeconds } = cfg('effects.stopped');
  const after = seen.filter((each) => each.since > backSeconds + (lookOf(did).stop ?? 0) + 0.1 && !each.scored);
  expect(after.every(({ pace }) => pace === 1)).toBe(true);
  expect(seen.at(-1)?.pace).toBe(1);

  const calm = moveShown(moment, true);
  expect(calm.seen.every(({ pace }) => pace === 1), 'never in a calmer picture').toBe(true);
  // Nor does any of it change what happens.
  expect(calm.state).toEqual(state);
}, 30_000);

test('time does not slow down for a move that comes often', () => {
  const { did = '', seen } = moveShown('round-them', false);
  expect(did).not.toBe('');
  expect(seen.every(({ pace, scored }) => pace === 1 || scored)).toBe(true);
}, 30_000);

test('every effect that a move asks for is there', () => {
  const asked = Object.entries(cfg('moves')).flatMap(([id, { cues }]) => {
    const { act = [], ground = [], land = [], mark } = lookOf(id);
    return [...Object.values(cues).map(({ effect }) => effect), ...act, ...ground, ...land, mark === 'skid' ? null : mark];
  });
  expect(asked.filter((name) => name && !Object.hasOwn(effects, name))).toEqual([]);
  expect(Object.keys(cfg('effects.moves')).filter((id) => !Object.hasOwn(cfg('moves'), id)), 'a look without a move').toEqual([]);
});
