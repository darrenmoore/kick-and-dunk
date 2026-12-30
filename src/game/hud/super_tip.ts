import { move } from '../../content/lookup.ts';
import { momentCalled } from '../../simulation/moves/moments.ts';
import type { BallState } from '../../simulation/types.ts';

/** What to do for one of these supers once the bar is full and its button does nothing yet. `held` is how somebody of hers has the ball, if at all. */
export function superTip(supers: readonly string[], held: BallState['held'] | undefined): string {
  const atHoop = (id: string) => momentCalled(move(id).moment)?.seeks === 'hoop';
  const [dunks, kicks] = [supers.some(atHoop), supers.some((id) => !atHoop(id))];
  if (held === undefined || held === 'free') return 'Get the ball!';
  // In her hands the button only puts it down, unless there is a hoop. At her feet a kick needs no more than a moment.
  if (held === 'hands') return dunks ? 'To the hoop!' : 'Put it down!';
  return kicks ? '' : 'To the hoop!';
}
