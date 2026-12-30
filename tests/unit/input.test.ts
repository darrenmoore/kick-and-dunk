import { describe, expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { keyboardPreset } from '../../src/content/lookup.ts';
import {
  actionsDown, changesFrom, createCommands, createPresses, rebind, withChanges, withDeadZone,
} from '../../src/core/input.ts';

const { bindings } = keyboardPreset('arrows');
const still = { x: 0, z: 0 };

/** The command for a step with these keys down. */
function held(...keys: string[]) {
  const commands = createCommands();
  commands.update(actionsDown(bindings, new Set(keys)));
  return commands.next(still);
}

describe('which way to run', () => {
  it('goes away from the camera for up, and to the right for right', () => {
    expect(held('ArrowUp').move).toEqual({ x: 0, z: -1 });
    expect(held('ArrowRight').move).toEqual({ x: 1, z: 0 });
  });

  it('is no faster on a diagonal', () => {
    const { x, z } = held('ArrowDown', 'ArrowRight').move;
    expect(Math.hypot(x, z)).toBeCloseTo(1);
    expect(x).toBeCloseTo(z);
  });

  it('stands still when opposite keys are down, and lets the other way through', () => {
    expect(held('ArrowLeft', 'ArrowRight').move).toEqual(still);
    expect(held('ArrowLeft', 'ArrowRight', 'ArrowUp').move).toEqual({ x: 0, z: -1 });
  });

  it('walks with half a stick, and a key beats the stick', () => {
    const commands = createCommands();
    expect(commands.next({ x: 0.5, z: 0 }).move).toEqual({ x: 0.5, z: 0 });
    commands.update(new Set(['up']));
    expect(commands.next({ x: 0.5, z: 0 }).move).toEqual({ x: 0, z: -1 });
  });
});

describe('the dead zone of a stick', () => {
  it('ignores a stick that is nearly at rest', () => {
    expect(withDeadZone({ x: 0.2, z: -0.1 }, 0.25)).toEqual(still);
  });

  it('starts slowly past the zone, and is never more than full speed', () => {
    expect(withDeadZone({ x: 0.3, z: 0 }, 0.25).x).toBeCloseTo(0.0667, 3);
    expect(withDeadZone({ x: 1, z: 0 }, 0.25).x).toBeCloseTo(1);
    const corner = withDeadZone({ x: 1, z: 1 }, 0.25);
    expect(Math.hypot(corner.x, corner.z)).toBeCloseTo(1);
  });
});

describe('buttons', () => {
  const nothing = new Set<never>();

  it('gives a tap shorter than a step to exactly one step', () => {
    const commands = createCommands();
    commands.update(new Set(['shoot', 'left']));
    commands.update(nothing);
    expect(commands.next(still)).toMatchObject({ shoot: true, move: { x: -1 } });
    expect(commands.next(still)).toMatchObject({ shoot: false, move: { x: 0 } });
  });

  it('stays down for as long as it is held', () => {
    const commands = createCommands();
    commands.update(new Set(['shoot']));
    expect([1, 2, 3].map(() => commands.next(still).shoot)).toEqual([true, true, true]);
    commands.update(nothing);
    expect(commands.next(still).shoot).toBe(false);
  });

  it('shows two presses as two, even with no step in between', () => {
    const commands = createCommands();
    commands.update(new Set(['pass']));
    expect(commands.next(still).pass).toBe(true);
    commands.update(nothing);
    commands.update(new Set(['pass']));
    expect([1, 2, 3].map(() => commands.next(still).pass)).toEqual([false, true, true]);
  });

  it('does not shoot with the press that chose Play, but keeps running', () => {
    const commands = createCommands();
    commands.update(new Set(['shoot', 'right']));
    commands.startFresh();
    expect(commands.next(still)).toMatchObject({ shoot: false, move: { x: 1 } });
    commands.update(new Set(['right']));
    commands.update(new Set(['shoot', 'right']));
    expect(commands.next(still).shoot).toBe(true);
  });

  it('goes on running faster after a pause if the button never came up', () => {
    const commands = createCommands();
    commands.update(new Set(['run', 'right']));
    commands.startFresh();
    expect(commands.next(still)).toMatchObject({ run: true, move: { x: 1 } });
  });

  it('answers once for each press of something like pause', () => {
    const presses = createPresses<'pause'>();
    presses.update(new Set(['pause']));
    presses.update(new Set(['pause']));
    expect([presses.take('pause'), presses.take('pause')]).toEqual([true, false]);
  });
});

describe('changing a key', () => {
  const keysOf = (all: typeof bindings) => Object.values(all).flat();

  it('gives the action the new key and leaves the rest alone', () => {
    expect(rebind(bindings, 'pass', 'KeyJ')).toEqual({ ...bindings, pass: ['KeyJ'] });
  });

  it('swaps when another action has the key', () => {
    expect(rebind(bindings, 'pass', 'KeyX')).toEqual({ ...bindings, pass: ['KeyX'], shoot: ['KeyZ'] });
  });

  it('leaves an action its other key instead of swapping', () => {
    const two = { ...bindings, shoot: ['KeyX', 'Space'] };
    expect(rebind(two, 'pass', 'KeyX')).toEqual({ ...two, pass: ['KeyX'], shoot: ['Space'] });
  });

  it('comes back the same from only what was changed, however often keys were swapped', () => {
    let now = rebind(bindings, 'pass', 'KeyX');
    now = rebind(now, 'shoot', 'KeyC');
    now = rebind(now, 'up', 'KeyX');
    const changes = changesFrom(bindings, now);
    expect(Object.keys(changes).sort()).toEqual(['pass', 'shoot', 'special', 'up']);
    expect(withChanges(bindings, changes)).toEqual(now);
  });

  it('still has a key of its own for every action when the preset gains the changed key', () => {
    const newer = { ...bindings, special: ['KeyJ'] };
    const now = withChanges(newer, { pass: 'KeyJ' });
    expect(now.pass).toEqual(['KeyJ']);
    expect(now.special).toEqual(['KeyZ']);
    expect(new Set(keysOf(now)).size).toBe(Object.keys(cfg('controls.actions')).length);
  });
});
