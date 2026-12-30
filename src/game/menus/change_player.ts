import { el } from '../../../tools/shared/dom.ts';
import { twoNow } from '../arcade/two.ts';
import { profiles } from '../profiles/profiles.ts';
import { who } from '../profiles/who.ts';
import type { ChangeHow } from '../../simulation/steering.ts';
import { settings } from '../settings.ts';

const WAYS: readonly { how: ChangeHow | undefined; name: string }[] = [
  { how: undefined, name: 'Off' },
  { how: 'button', name: 'Button' },
  { how: 'itself', name: 'By itself' },
];

/** Taking over a teammate in the middle of play: a row for whoever plays now, or one for each of two people. */
export function changePlayerRows(): HTMLElement[] {
  const people = twoNow() ? profiles.last() : [];
  const shown = people.length > 1 ? people.map(({ id, name }) => ({ id, title: `Change player: ${name}` })) : [{ id: who.now(), title: 'Change player' }];
  const rows = shown.map(({ id, title }) => {
    const buttons = WAYS.map(({ how, name }) => {
      const button = el('button', { type: 'button' }, name);
      button.addEventListener('click', () => {
        const { [id]: _was, ...others } = settings.get().changePlayer;
        settings.set({ changePlayer: how ? { ...others, [id]: how } : others });
        refresh();
      });
      return { how, button };
    });
    const refresh = () => {
      for (const { how, button } of buttons) button.setAttribute('aria-pressed', String(settings.get().changePlayer[id] === how));
    };
    refresh();
    return el('div', { className: 'views change', role: 'group', ariaLabel: title }, el('span', {}, title), ...buttons.map(({ button }) => button));
  });
  // A match keeps to what was chosen before it, or it could not be played again as it was.
  return document.querySelector('.hud') ? [...rows, el('p', { className: 'later' }, 'From the next match')] : rows;
}
