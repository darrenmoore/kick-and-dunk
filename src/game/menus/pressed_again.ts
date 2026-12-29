import { cfg } from '../../content/config.ts';
import { onAnyPress } from '../../presentation/audio/presses.ts';

const NOT_IN_A_HURRY = ['back', 'up', 'down', 'left', 'right'] as const;
const isPadElsewhere = () => navigator.getGamepads().some((pad) =>
  NOT_IN_A_HURRY.some((action) => cfg('controls.menuButtons')[action].some((button) => pad?.buttons[button]?.pressed)));

/**
 * Whether she presses something again after now. The press of this moment does not count, however long she holds it or if she taps twice, and
 * neither does going back or looking round: that is not somebody in a hurry to play.
 */
export function pressedAgain() {
  const from = performance.now() + cfg('tour.pressAgainAfterSeconds') * 1000;
  let isHeld = false;
  let tell = () => {};
  const pressed = new Promise<true>((done) => { tell = () => done(true); });
  const hold = (event: KeyboardEvent) => { isHeld = event.repeat || event.key === 'Escape' || event.key.startsWith('Arrow'); };
  window.addEventListener('keydown', hold, { capture: true });
  const stopListening = onAnyPress(() => {
    if (performance.now() > from && !isHeld && !isPadElsewhere()) tell();
    isHeld = false;
  });
  return {
    pressed,
    stop() {
      window.removeEventListener('keydown', hold, { capture: true });
      stopListening();
    },
  };
}
