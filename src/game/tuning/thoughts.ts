import { type Camera, Vector3 } from 'three';
import { el } from '../../../tools/shared/dom.ts';
import type { MatchState } from '../../simulation/types.ts';

/** Metres. Over everybody's head. */
const ABOVE = 2.1;

/** For the owner: over each player of the computer, in a few words, what it is trying to do. */
export function createThoughts() {
  const element = el('div', { className: 'thoughts', hidden: true, ariaHidden: 'true' });
  const labels = new Map<string, HTMLElement>();
  const at = new Vector3();
  return {
    element,
    draw({ players }: MatchState, notes: Readonly<Record<string, string>>, camera: Camera) {
      if (element.hidden) return;
      for (const { id, position } of players) {
        const label = labels.get(id) ?? el('span');
        if (!labels.has(id)) {
          labels.set(id, label);
          element.append(label);
        }
        const note = notes[id] ?? '';
        label.hidden = !note;
        if (label.textContent !== note) label.textContent = note;
        at.set(position.x, position.y + ABOVE, position.z).project(camera);
        label.style.left = `${(at.x + 1) * 50}%`;
        label.style.top = `${(1 - at.y) * 50}%`;
      }
    },
  };
}
