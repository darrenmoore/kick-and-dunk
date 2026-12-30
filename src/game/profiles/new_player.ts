import { el } from '../../../tools/shared/dom.ts';
import { facesOf } from '../arcade/faces.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import { pictureButton } from '../menus/pieces/button.ts';
import { choiceCard } from '../menus/pieces/card.ts';
import { createNameBox } from '../menus/pieces/name_box.ts';
import { answerOnce, questionPage } from '../menus/pieces/page.ts';
import { lookFrom, type MyLook } from '../my_player/kept.ts';
import { type Profile, profiles } from './profiles.ts';
import { openTeamPages } from './team_pages.ts';

/** Somebody new: a look, a name that is there already, "That is me!", and then their team. A gamepad alone gets all the way through. */
export function openNewPlayer(menu: HTMLElement, options: {
  input: Input; question: string; onDone(made: Profile): void; onBack(): void;
  /** What they had chosen, when they come back from their team. */
  before?: { look: string; name?: string };
}): void {
  const { input, question, onDone, onBack, before } = options;
  const looks = profiles.looks();
  const first = looks.find(({ id }) => id === before?.look) ?? looks[0];
  if (!first) throw new Error('There is nobody to look like');
  const faces = facesOf(looks);
  let now = first;
  /** She has typed one, so another look does not change it. */
  let ownName = before?.name;

  const face = el('span', { className: 'face-big' });
  const name = createNameBox(ownName ?? now.name, (typed) => { ownName = typed; });
  const cards = looks.map((look) => choiceCard({ name: `Look like ${look.name}`, picture: `<img src="${faces.get(look.id) ?? ''}" alt="">` }, false, () => {
    show(look);
    done.focus();
  }));
  function show(look: typeof first & object) {
    now = look;
    face.replaceChildren(el('img', { src: faces.get(look.id) ?? '', alt: '' }));
    if (ownName === undefined) name.show(look.name);
    cards.forEach((card, i) => (looks[i] === look ? card.setAttribute('aria-current', 'true') : card.removeAttribute('aria-current')));
  }
  const answer = answerOnce(() => closeMenu());
  const done = pictureButton('That is me!', 'play', 'yellow', () => {
    name.endTyping();
    const look: MyLook = { ...lookFrom(now), name: ownName ?? now.name };
    answer(() => openTeamPages(menu, {
      input, club: profiles.newTeam(look.name),
      onDone: (club) => onDone(profiles.add(look, club)),
      onBack: () => openNewPlayer(menu, { ...options, before: { look: now.id, name: ownName } }),
    }));
  });
  const grid = el('div', { className: 'looks' }, ...cards);
  // The big picture shows whoever the ring is on, so there is nothing to press to see them.
  grid.addEventListener('focusin', ({ target }) => {
    const look = looks[cards.findIndex((card) => card === target)];
    if (look) show(look);
  });
  const { element } = questionPage(menu, input, question, grid, el('div', { className: 'new-you' }, face, el('label', {}, el('span', {}, 'Name'), name.element)), done);
  show(now);
  const closeMenu = openMenu(element, {
    input,
    back() {
      if (name.isTyping()) return name.endTyping();
      answer(onBack);
    },
  });
}
