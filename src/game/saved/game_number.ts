import { el } from '../../../tools/shared/dom.ts';
import './game_number.css';

/** "Game 12", small, for telling somebody which one it was. Empty until there is a number, and for good if there never is. */
export function gameNumber(number?: Promise<number>): HTMLElement {
  const line = el('p', { className: 'game-number' });
  void number?.then((given) => void (line.textContent = `Game ${given}`));
  return line;
}
