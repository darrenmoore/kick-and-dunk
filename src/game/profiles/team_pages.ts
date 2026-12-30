import { el } from '../../../tools/shared/dom.ts';
import { cfg } from '../../content/config.ts';
import { kitPicture, teamPicture } from '../arcade/pictures.ts';
import { pictureButton } from '../campaign/buttons.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import { choiceCard, type Look } from '../menus/pieces/card.ts';
import { createNameBox } from '../menus/pieces/name_box.ts';
import { answerOnce, questionPage } from '../menus/pieces/page.ts';
import { type Club, colorIds } from '../my_player/kept.ts';
import { teamFrom } from '../my_player/team.ts';

const COLUMNS = 4;

/** A team, one question at a time: its colours, its badge and its name. Everything is chosen already, so a gamepad alone gets all the way through. */
export function openTeamPages(menu: HTMLElement, { input, club: first, onDone, onBack }: { input: Input; club: Club; onDone(club: Club): void; onBack(): void }): void {
  let club = first;

  /** The shirt, and the name under it, which the ring changes before anything is pressed. */
  function createPreview(...under: readonly HTMLElement[]) {
    const shirt = el('span', { className: 'kit' });
    const element = el('div', { className: 'new-team piece' }, shirt, ...under);
    return {
      element,
      show(now: Club) {
        const its = teamFrom(now, '');
        element.style.setProperty('--team', its.player.shirt);
        shirt.innerHTML = kitPicture(its);
      },
    };
  }

  /** A page of cards. The one it is now has the ring, and a press goes on. */
  function pick(question: string, options: readonly { club: Club; look: Look; isNow: boolean }[], onPick: () => void, back: () => void) {
    const answer = answerOnce(() => closeMenu());
    const preview = createPreview(el('b', {}, club.name));
    const cards = options.map(({ club: its, look, isNow }) => choiceCard(look, isNow, () => answer(() => {
      club = its;
      onPick();
    })));
    const grid = el('div', { className: 'team-choices' }, ...cards);
    grid.style.setProperty('--columns', String(COLUMNS));
    // The second half of a double click on the page before, which would pick whatever has come under the mouse.
    grid.addEventListener('click', (event) => { if (event.detail > 1) event.stopPropagation(); }, { capture: true });
    grid.addEventListener('focusin', ({ target }) => {
      const its = options[cards.findIndex((card) => card === target)];
      if (its) preview.show(its.club);
    });
    const { element } = questionPage(menu, input, question, grid, preview.element);
    preview.show(club);
    const closeMenu = openMenu(element, { input, back: () => answer(back) });
    cards[options.findIndex(({ isNow }) => isNow)]?.focus();
  }

  function askColor() {
    pick('Pick your colours', colorIds().map((color) => {
      const its = { ...club, color };
      const made = teamFrom(its, '');
      return { club: its, isNow: color === club.color, look: { name: cfg('profiles.teamColors')[color].label, picture: kitPicture(made), color: made.player.shirt } };
    }), askBadge, onBack);
  }
  function askBadge() {
    pick('Pick your badge', cfg('profiles.badges').map(({ id, label }) => {
      const its = { ...club, badge: id };
      const made = teamFrom(its, '');
      return { club: its, isNow: id === club.badge, look: { name: label, picture: teamPicture(made), color: made.player.shirt } };
    }), askName, askColor);
  }
  function askName() {
    const answer = answerOnce(() => closeMenu());
    const name = createNameBox(club.name, (typed) => { club = { ...club, name: typed }; });
    const preview = createPreview(name.element);
    const done = pictureButton('That is us!', 'play', 'start', () => {
      name.endTyping();
      answer(() => onDone(club));
    });
    const names = [first.name, ...cfg('profiles.teamNames')];
    // For whoever has only a gamepad, or no idea.
    const other = pictureButton('Another name', 'dice', 'quiet another-name', () => {
      club = { ...club, name: names[(names.indexOf(club.name) + 1) % names.length] ?? club.name };
      name.show(club.name);
    });
    preview.element.append(other);
    const { element } = questionPage(menu, input, 'Name your team', done, preview.element);
    element.classList.add('name-team');
    preview.show(club);
    const closeMenu = openMenu(element, {
      input,
      back() {
        if (name.isTyping()) return name.endTyping();
        answer(askBadge);
      },
    });
    done.focus();
  }
  askColor();
}
