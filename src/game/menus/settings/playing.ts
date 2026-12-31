import { el } from '../../../../tools/shared/dom.ts';
import type { ChangeHow } from '../../../simulation/steering.ts';
import { twoNow } from '../../arcade/two.ts';
import { profiles } from '../../profiles/profiles.ts';
import { who } from '../../profiles/who.ts';
import { settings } from '../../settings.ts';
import { iconPicture } from '../pieces/card.ts';
import type { Icon } from '../pieces/icons.ts';
import { choiceRow, rows, switchRow } from '../pieces/rows.ts';
import { pageWithChoices } from './choices.ts';
import type { SettingsPage } from './settings.ts';

/** Taking over a teammate in the middle of play. */
const WAYS: readonly { how: ChangeHow | undefined; id: string; name: string; words: string; icon: Icon }[] = [
  { how: undefined, id: 'off', name: 'Off', words: 'You are always the same one', icon: 'one' },
  { how: 'button', id: 'button', name: 'Button', words: 'You press to be somebody else', icon: 'controller' },
  { how: 'itself', id: 'itself', name: 'By itself', words: 'It changes for you', icon: 'again' },
];

/** What helps in a match. Whoever plays has a row for changing player, or each of two people. */
export function openPlaying(menu: HTMLElement, { input, onBack }: SettingsPage): void {
  const help = switchRow({ name: 'Help to the ball', icon: 'ball', words: 'You run to a pass more easily' }, () => settings.get().ballHelp, () => {
    settings.set({ ballHelp: !settings.get().ballHelp });
    help.refresh();
  });
  const surprises = switchRow({ name: 'Surprises', icon: 'star', words: 'A star, a present and more' }, () => settings.get().surprises, () => {
    settings.set({ surprises: !settings.get().surprises });
    surprises.refresh();
  });
  const people = twoNow() ? profiles.last() : [];
  const shown = people.length > 1 ? people.map(({ id, name }) => ({ id, name: `Change player: ${name}` })) : [{ id: who.now(), name: 'Change player' }];
  const changes = shown.map(({ id, name }) => {
    const now = () => WAYS.find(({ how }) => how === settings.get().changePlayer[id]) ?? WAYS[0]!;
    const row = choiceRow({ name, icon: 'two', words: 'Be somebody else in your team' }, () => page.choose(row.element, {
      question: name,
      options: WAYS.map((way) => ({ id: way.id, name: way.name, words: way.words, picture: iconPicture(way.icon) })),
      picked: now().id,
      onPick(picked) {
        const how = WAYS.find((way) => way.id === picked)?.how;
        const { [id]: _was, ...others } = settings.get().changePlayer;
        settings.set({ changePlayer: how ? { ...others, [id]: how } : others });
        row.show(now().name);
      },
    }));
    row.show(now().name);
    return row.element;
  });
  // A match keeps to what was chosen before it, or it could not be played again as it was.
  const later = document.querySelector('.hud') ? [el('p', { className: 'line' }, 'Surprises and Change player: from the next match')] : [];
  const page = pageWithChoices(menu, input, 'Playing', onBack, rows(help.element, surprises.element, ...changes), ...later);
}
