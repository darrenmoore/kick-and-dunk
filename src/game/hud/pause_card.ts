import { byId, el } from '../../../tools/shared/dom.ts';
import type { Input } from '../input/input.ts';
import { openControls } from '../menus/controls_screen.ts';
import { openMenu } from '../menus/navigate.ts';
import { openSettings } from '../menus/settings_card.ts';
import { gameNumber } from '../saved/game_number.ts';
import { gameAudio, volumes } from '../sound.ts';
import { openMovesCard, type Person } from './moves_card.ts';

/** A small card over the stopped game, in silence. It stays until something on it is chosen. */
export function openPauseCard(parent: HTMLElement, { input, people, game, title, onCarryOn, onStop }: {
  input: Input;
  /** Whose buttons the list of moves shows. */
  people: readonly Person[];
  /** What it says on top, asked for every picture. Left out, that this is a rest. */
  title?: () => string | undefined;
  /** What this game is kept as, if it is. */
  game?: Promise<number>;
  onCarryOn: () => void;
  onStop: () => void;
}) {
  const button = (text: string, onPick: () => void) => {
    const made = el('button', { type: 'button' }, text);
    made.addEventListener('click', onPick);
    return made;
  };
  const soundText = () => (volumes.get().muted ? 'Sound: off' : 'Sound: on');

  const carryOn = button('Carry on', () => close(onCarryOn));
  carryOn.className = 'yellow';
  const sound = button(soundText(), () => {
    volumes.set({ muted: !volumes.get().muted });
    sound.textContent = soundText();
  });
  const andBack = { input, onClose: () => openPauseCard(parent, { input, people, game, title, onCarryOn, onStop }) };
  const heading = el('h2', {}, '');
  const showTitle = () => {
    const text = title?.() ?? 'Having a rest';
    if (heading.textContent !== text) heading.textContent = text;
  };
  showTitle();
  const card = el('section', { className: 'pause-card', ariaLabel: 'Paused' },
    heading,
    carryOn,
    button('Moves', () => close(() => openMovesCard(parent, { input, people, onClose: andBack.onClose }), true)),
    // With sound, or she could not hear what the sliders do.
    button('Settings', () => close(() => openSettings(byId('menu', HTMLElement), andBack))),
    button('Controls', () => close(() => openControls(byId('menu', HTMLElement), andBack), true)),
    sound,
    button('Stop playing', () => close(onStop)),
    gameNumber(game));
  parent.append(card);
  gameAudio().setPaused(true);
  const closeMenu = openMenu(card, { input, back: () => close(onCarryOn) });
  // What stopped the game carries on with it too. A menu knows only its own few buttons.
  let frame = requestAnimationFrame(function look() {
    frame = requestAnimationFrame(look);
    showTitle();
    if (input.pressed('pause')) close(onCarryOn);
  });

  function close(then: () => void, quiet = false) {
    cancelAnimationFrame(frame);
    closeMenu();
    card.remove();
    gameAudio().setPaused(quiet);
    then();
  }
}
