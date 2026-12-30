import { gamepadPreset } from '../../src/content/lookup.ts';
import { actionsDown, createCommands, withDeadZone } from '../../src/core/input.ts';
import type { ChoiceStore } from '../../src/game/input/choice.ts';
import { readGamepads } from '../../src/game/input/gamepads.ts';
import type { Input } from '../../src/game/input/input.ts';
import { listenToKeyboard } from '../../src/game/input/keyboard.ts';
import type { Command } from '../../src/simulation/types.ts';

/**
 * For two people at one computer, with nobody asked who has what. Her friend has the gamepad and she all of her keys, or if there is none, each
 * has half of the keyboard, with the keys of the game.
 */
export function createTwoPeople(input: Input) {
  const [hers, friends] = [createCommands(), createCommands()];
  let on = false;

  const herKeyboard = () => (readGamepads().connected ? input.keyboard : input.keyboardOf(0, 'left'));
  const friendKeyboard = () => (readGamepads().connected ? undefined : input.keyboardOf(1, 'right'));
  const presetOf = (store: ChoiceStore<string>) => store.presets()[store.preset()]?.label;

  const keys = listenToKeyboard({
    isBound: (code) => on && [herKeyboard(), friendKeyboard()].some((store) => store && Object.values(store.bindings()).some((codes) => codes.includes(code))),
    inMenu: () => !on,
    onChange: update,
  });

  function update() {
    hers.update(actionsDown(herKeyboard().bindings(), keys));
    const store = friendKeyboard();
    friends.update(store ? actionsDown(store.bindings(), keys) : actionsDown(input.gamepad.bindings(), readGamepads().down));
  }

  return {
    /** Only while there are two. Otherwise nobody else's keys are listened to. */
    set(two: boolean) { on = two; },
    herKeyboard,
    /** Who has what, in words. */
    whose(her: string, friend: string): string {
      const store = friendKeyboard();
      return `${her}: ${presetOf(herKeyboard())}. ${friend}: ${store ? presetOf(store) : 'the controller'}.`;
    },
    /** For the next step. */
    commands(): { hers: Command; friends: Command } {
      update();
      const pad = withDeadZone(readGamepads().stick, gamepadPreset(input.gamepad.preset()).stickDeadZone);
      return { hers: hers.next({ x: 0, z: 0 }), friends: friends.next(pad) };
    },
  };
}
