import { cfg } from '../content/config.ts';
import readyWords from '../presentation/graphics/ready.ts';
import type { Audio } from '../presentation/audio/audio.ts';
import { addGraphic } from '../presentation/library/graphic.ts';
import { createAnyPress } from './input/any_press.ts';
import type { Input } from './input/input.ts';

/**
 * Before the first kick-off the match waits until somebody presses something, so that there is time to talk. It never starts by itself.
 * `layer` covers the picture, for the words.
 */
export function createMatchStart({ input, layer, audio }: { input: Input; layer: HTMLElement; audio?: Pick<Audio, 'play'> }) {
  const words = addGraphic(layer, readyWords);
  const press = createAnyPress(input);
  let isWaiting = true;
  let isAsking = false;
  /** Seconds without a press since the picture of the whole pitch is there, until the words come. */
  let quiet = 0;
  let untilReminder = 0;
  press.start();

  return {
    /** The match may not take a step yet. */
    get holds() { return isWaiting; },
    /** Whether somebody wants to begin. Once a picture. `seconds` is 0 while paused, and as long as the look round the arena goes on. */
    asked(seconds: number): boolean {
      if (!isWaiting) return false;
      if (seconds === 0 || !isAsking) untilReminder = cfg('hud.start.remindSeconds');
      const isPressed = press.came(seconds);
      if (!isAsking) {
        // She taps away to skip the look round, or on Again, and that is no answer to a question that is not there yet.
        quiet = isPressed ? 0 : quiet + seconds;
        if (quiet < cfg('hud.start.listenAfterSeconds')) return false;
        isAsking = true;
        words.show({ what: 'asks' });
        return false;
      }
      untilReminder -= seconds;
      if (untilReminder <= 0) {
        untilReminder = cfg('hud.start.againSeconds');
        words.show({ what: 'reminds' });
        audio?.play('match-reminder');
      }
      return isPressed;
    },
    /** The countdown may begin. The press that asked for it does nothing else. */
    begin(): void {
      isWaiting = false;
      press.stop();
      words.show({ what: 'answered' });
      audio?.play('menu-pick');
      input.startFresh();
    },
    dispose: press.stop,
  };
}
