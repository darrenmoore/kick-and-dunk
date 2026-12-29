import type { Quality } from '../../presentation/arena/piece.ts';
import type { Input } from '../input/input.ts';
import { pressedAgain } from '../menus/pressed_again.ts';
import type { Plan } from '../setup.ts';
import { keptChoice } from './choice.ts';
import { planArcade } from './plan.ts';
import { twoNow } from './two.ts';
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
  onHome(): void;
}

/**
 * Arcade: the screen to set a match up on, and then the match. With `takeAway`, which clears what was there, she comes back to it from a match.
 * The choice is made of plain words and a match only of a `Plan`, so what comes out can be kept, watched again, or decided by something else.
 */
export function openArcade({ stage, menu, input, address, quality, change, play, onShown, onHome }: ArcadeOptions, takeAway?: () => void): void {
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

  /** From the title only: after a match she is still hammering. */
  const again = takeAway ? undefined : pressedAgain();
  let isSkipped = false;
  change(async () => {
    takeAway?.();
    clear();
    onShown();
    try {
      // One picture later, so that a press during the sweep has been heard.
      const hurry = again?.pressed ?? new Promise<never>(() => {});
      isSkipped = await Promise.race([hurry, new Promise<false>((done) => setTimeout(() => done(false)))]);
      if (!isSkipped) {
        screen = createArcadeScreen({
          stage, menu, input, address, quality: quality(), mute: address.has('mute'), kept: keptChoice, onPlay: begin,
          onHome: () => change(() => {
            clear();
            onHome();
          }),
        });
        isSkipped = await Promise.race([hurry, screen.ready.then(() => false)]);
      }
      if (!isSkipped) return;
      // She is in a hurry: straight on to the match, behind the same sweep.
      clear();
      await play(planArcade(keptChoice.now(), address, twoNow()));
    } catch (error) {
      // Whatever is there of it may not stay behind the title.
      clear();
      throw error;
    } finally {
      again?.stop();
    }
  }, () => isSkipped || screen?.begin());
}
