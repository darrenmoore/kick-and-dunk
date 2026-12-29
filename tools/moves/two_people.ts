import { cfg } from '../../src/content/config.ts';
import { gamepadPreset, keyboardPreset, keyboardPresetIds } from '../../src/content/lookup.ts';
import { actionsDown, type Bindings, createCommands, withDeadZone } from '../../src/core/input.ts';
import { readGamepads } from '../../src/game/input/gamepads.ts';
import type { Input } from '../../src/game/input/input.ts';
import { listenToKeyboard } from '../../src/game/input/keyboard.ts';
import type { Command } from '../../src/simulation/types.ts';

/**
 * For two people at one computer, while the game's own input takes every key and gamepad for one. She keeps her keys. Her friend has the
 * gamepad, or if there is none, the other half of the keyboard.
 */
export function createTwoPeople(input: Input) {
  const [hers, friends] = [createCommands(), createCommands()];
  let on = false;

  const otherPreset = () => keyboardPresetIds().find((id) => id !== input.keyboard.preset()) ?? cfg('controls.defaultKeyboard');
  /** Without the keys that she uses too, such as the space bar. */
  function friendKeys(): Bindings<string> {
    const taken = new Set(Object.values(input.keyboard.bindings()).flat());
    const { bindings } = keyboardPreset(otherPreset());
    return Object.fromEntries(Object.entries(bindings).map(([action, keys]) => [action, keys.filter((key) => !taken.has(key))])) as unknown as Bindings<string>;
  }

  const keys = listenToKeyboard({
    isBound: (code) => on && Object.values(friendKeys()).some((codes) => codes.includes(code)),
    inMenu: () => !on,
    onChange: update,
  });
  // The game's own input keeps her keys from scrolling the page. This only wants to know which are down.
  const herKeys = listenToKeyboard({
    isBound: (code) => on && Object.values(input.keyboard.bindings()).some((codes) => codes.includes(code)),
    inMenu: () => true,
    onChange: update,
  });

  function update() {
    hers.update(actionsDown(input.keyboard.bindings(), herKeys));
    friends.update(new Set([...actionsDown(friendKeys(), keys), ...actionsDown(input.gamepad.bindings(), readGamepads().down)]));
  }

  return {
    /** Only while there are two. Otherwise nobody else's keys are listened to. */
    set(two: boolean) { on = two; },
    /** Who has what, in words. */
    whose: (her: string, friend: string) =>
      `${her}: ${keyboardPreset(input.keyboard.preset()).label}. ${friend}: ${readGamepads().connected ? 'the controller' : keyboardPreset(otherPreset()).label}.`,
    /** For the next step. */
    commands(): { hers: Command; friends: Command } {
      update();
      const pad = withDeadZone(readGamepads().stick, gamepadPreset(input.gamepad.preset()).stickDeadZone);
      return { hers: hers.next({ x: 0, z: 0 }), friends: friends.next(pad) };
    },
  };
}
