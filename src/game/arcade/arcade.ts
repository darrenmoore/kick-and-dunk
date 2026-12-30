import type { Quality } from '../../presentation/arena/piece.ts';
import type { Input } from '../input/input.ts';
import type { Plan } from '../setup.ts';
import { keptChoice } from './choice.ts';
import { type ArcadeScreen, createArcadeScreen } from './screen.ts';

export interface ArcadeOptions {
  stage: HTMLElement;
  menu: HTMLElement;
  input: Input;
  address: URLSearchParams;
  quality(): Quality;
  /** Sweeps the page away, changes what is there and sweeps it back: `change()` in main.ts. */
  change(behindTheWipe: () => void | Promise<void>, onSeen?: () => void): void;
  /** Puts a match on the page, behind the wipe. */
  play(plan: Plan): Promise<void>;
  /** The menu's music goes with what is on the page now. */
  onShown(): void;
  /** To who is playing, over the title. */
  onBack(): void;
}

/**
 * Arcade once it is known who plays (people.ts): the screen to set a match up on, and then the match. With `takeAway`, which clears what was there, she comes back to it from a match.
 * The choice is made of plain words and a match only of a `Plan`, so what comes out can be kept, watched again, or decided by something else.
 */
export function openArcade({ stage, menu, input, address, quality, change, play, onShown, onBack }: ArcadeOptions, takeAway?: () => void): void {
  let screen: ArcadeScreen | undefined;
  function clear() {
    screen?.dispose();
    screen = undefined;
    menu.replaceChildren();
  }
  const begin = (plan: Plan) => change(() => {
    clear();
    return play(plan);
  });

  change(async () => {
    takeAway?.();
    clear();
    onShown();
    try {
      screen = createArcadeScreen({
        stage, menu, input, address, quality: quality(), mute: address.has('mute'), kept: keptChoice, onPlay: begin,
        onBack: () => change(() => {
          clear();
          onBack();
        }),
      });
      await screen.ready;
    } catch (error) {
      // Whatever is there of it may not stay behind the title.
      clear();
      throw error;
    }
  }, () => screen?.begin());
}
