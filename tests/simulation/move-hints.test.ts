import { expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { move } from '../../src/content/lookup.ts';
import { createSteadyHints, hintsFor } from '../../src/game/hud/hints.ts';
import { createMatch } from '../../src/simulation/match.ts';
import { momentCalled } from '../../src/simulation/moves/moments.ts';
import { arrange } from '../../src/simulation/moves/scenes.ts';
import type { Command, MatchSetup } from '../../src/simulation/types.ts';
import { plainArena, seconds } from './practice.ts';

const STILL: Command = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };
const STEP = 1 / 60;

/** Ann, just before the moment of this move. She has all of them. */
function scene(id: string) {
  const setup: MatchSetup = {
    arena: plainArena(), seed: 3, points: { goal: 1, hoop: 2, longHoop: 3 },
    players: [{ id: 'ann', team: 'blue', role: 'player' }, { id: 'joe', team: 'blue', role: 'player' }, { id: 'bo', team: 'red', role: 'player' }, { id: 'lee', team: 'red', role: 'keeper' }],
    attacks: { blue: ['right'], red: ['left'] },
    moves: { blue: cfg('tricks.usual'), red: cfg('tricks.usual') },
  };
  const match = createMatch(setup);
  const { first, button, move: stick } = arrange(match, setup, move(id).moment, { her: 'ann' });
  const steady = createSteadyHints();
  const step = (command: Partial<Command> = {}) => {
    const events = match.step({ ann: { ...STILL, move: stick, ...command } });
    return { events, hints: steady(match.state, 'ann', match.passNow('ann'), STEP) };
  };
  for (const command of first) step(command);
  if (!first.length) step();
  return { match, button, step };
}

it.each(cfg('tricks.usual'))('the button that would do %s says so, and gold is only for a super', (id) => {
  const { match, button, step } = scene(id);
  const hint = hintsFor(match.state, 'ann', match.passNow('ann'))[button];
  expect(hint?.does).toBe(move(id).hint);
  expect(hint?.tone === 'super').toBe(momentCalled(move(id).moment)?.super === true);
  // A jump shot starts as she lets go, everything else as she presses.
  expect([...step({ [button]: true }).events, ...step().events]).toContainEqual(expect.objectContaining({ type: 'move', stage: 'start', move: id }));
});

it('shows a header in time to press it, although it is there for only half a second', () => {
  const { button, step } = scene('header');
  const shown = Array.from({ length: seconds(0.15) }, () => step().hints[button]?.does);
  expect(shown).toContain(move('header').hint);
});

it('does not change what the buttons say while she winds up a dunk', () => {
  const { match, step } = scene('slam-dunk');
  const before = step().hints;
  const during: unknown[] = [];
  step({ shoot: true });
  for (let { hints } = step(); (match.state.players[0]?.move?.through ?? 1) < 1; { hints } = step()) during.push(hints);
  expect(during.length).toBeGreaterThan(10);
  for (const hints of during) expect(hints).toEqual(before);
});

it('does not flicker while somebody comes and goes in front of her', () => {
  const { match, step } = scene('rainbow-flick');
  const [, bo] = match.state.players;
  if (!bo) throw new Error('No Bo');
  const near = bo.position.x;
  const said = Array.from({ length: seconds(3) }, (_, i) => {
    // Out of reach five times a second.
    bo.position.x = Math.floor(i / 6) % 2 ? near + 4 : near;
    return step({ move: STILL.move }).hints.special?.does;
  }).slice(seconds(0.3));
  expect(new Set(said)).toEqual(new Set([move('rainbow-flick').hint]));
});
