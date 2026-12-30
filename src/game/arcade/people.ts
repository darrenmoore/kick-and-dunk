import type { Input } from '../input/input.ts';
import { openNewPlayer } from '../profiles/new_player.ts';
import { profiles } from '../profiles/profiles.ts';
import { openWho } from '../profiles/who_page.ts';
import { openHowMany } from './how_many.ts';
import { openJoin } from './join.ts';
import { howManyLast, setTwo, twoNow, wayNow } from './two.ts';

/** What is asked before the match itself, in this order. After it comes the screen in screen.ts, which goes back to `who`. */
export type Step = 'many' | 'who';

/** How many play, and who they are. It lies over the title, so nothing has to load in between. */
export function openPeople(menu: HTMLElement, { input, mute, from = 'many', onBack, onDone }: { input: Input; mute: boolean; from?: Step; onBack(): void; onDone(): void }): void {
  let last = howManyLast();
  const askMany = () => openHowMany(menu, {
    input, last, onBack,
    onPick(people) {
      last = people;
      if (people === 2) askBoth();
      else askOne();
    },
  });

  function askOne() {
    const isDone = (id: string) => {
      setTwo(undefined);
      profiles.play(id);
      onDone();
    };
    const somebodyNew = (back: () => void) => openNewPlayer(menu, { input, question: 'Who are you?', onDone: ({ id }) => isDone(id), onBack: back });
    if (profiles.all().length) openWho(menu, { input, question: 'Who is playing?', onPick: isDone, onNew: () => somebodyNew(askOne), onBack: askMany });
    else somebodyNew(askMany);
  }

  function askBoth() {
    const all = profiles.all();
    // There have to be two to choose from.
    if (all.length < 2) return openNewPlayer(menu, { input, question: `Player ${all.length + 1}: who are you?`, onDone: askBoth, onBack: askMany });
    openJoin(menu, {
      input, mute, onBack: askMany,
      onNew: () => openNewPlayer(menu, { input, question: 'Who are you?', onDone: askBoth, onBack: askBoth }),
      onDone(first, second) {
        setTwo(wayNow());
        profiles.play(first, second);
        onDone();
      },
    });
  }

  if (from === 'many') askMany();
  else if (twoNow()) askBoth();
  else askOne();
}
