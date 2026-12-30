import { el } from '../../../../tools/shared/dom.ts';
import { cfg } from '../../../content/config.ts';
import type { Input } from '../../input/input.ts';
import { padCap } from '../../input/key_caps.ts';
import './pieces.css';

/** The one way back: a pink arrow at the top left, with the button that does the same. The menu it is in says what it does, as its `back`. */
export function backButton(input: Input): HTMLButtonElement {
  const [pad] = cfg('controls.menuButtons.back');
  const made = el('button', { type: 'button', className: 'piece back', ariaLabel: 'Back' });
  made.innerHTML = '<svg viewBox="0 0 120 50" preserveAspectRatio="none" aria-hidden="true"><path d="M3 25 32 3v9h82a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H32v9Z" /></svg>';
  made.append(el('b', {}, 'Back'), input.lastUsed() === 'gamepad' && pad !== undefined ? padCap(input, pad) : el('kbd', {}, 'Esc'));
  made.dataset.back = '';
  return made;
}
