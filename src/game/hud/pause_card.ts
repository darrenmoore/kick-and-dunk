import { byId, el } from '../../../tools/shared/dom.ts';
import { twoNow } from '../arcade/two.ts';
import type { Input } from '../input/input.ts';
import { openMenu } from '../menus/navigate.ts';
import { pictureButton } from '../menus/pieces/button.ts';
import { openSettings } from '../menus/settings/settings.ts';
import { gameNumber } from '../saved/game_number.ts';
import { gameAudio } from '../sound.ts';

/** A card over the stopped game, in silence. It stays until something on it is chosen. */
export function openPauseCard(parent: HTMLElement, { input, game, title, isBack = false, onCarryOn, onStop }: {
  input: Input;
  /** From Settings, and not from play. */
  isBack?: boolean;
  /** What it says on top, asked for every picture. Left out, that this is a rest. */
  title?: () => string | undefined;
  /** What this game is kept as, if it is. */
  game?: Promise<number>;
  onCarryOn: () => void;
  onStop: () => void;
}) {
  const andBack = { input, onClose: () => openPauseCard(parent, { input, game, title, isBack: true, onCarryOn, onStop }) };
  const heading = el('h2', { className: 'dialog-title' }, '');
  const showTitle = () => {
    const text = title?.() ?? 'Having a rest';
    if (heading.textContent !== text) heading.textContent = text;
  };
  showTitle();
  // With sound, or she could not hear what the sliders do.
  const settings = pictureButton('Settings', 'gear', 'purple', () => close(() => openSettings(byId('menu', HTMLElement), andBack)));
  const card = el('section', { className: 'pause-card resting', ariaLabel: 'Paused' },
    heading,
    pictureButton('Carry on', 'play', 'yellow', () => close(onCarryOn)),
    settings,
    pictureButton('Stop playing', 'stop', 'purple', () => close(onStop)),
    gameNumber(game));
  parent.append(card);
  gameAudio().setPaused(true);
  const closeMenu = openMenu(card, { input, midPlay: !isBack && twoNow() !== undefined, back: () => close(onCarryOn) });
  if (isBack) settings.focus();
  // What stopped the game carries on with it too. A menu knows only its own few buttons.
  let frame = requestAnimationFrame(function look() {
    frame = requestAnimationFrame(look);
    showTitle();
    if (input.pressed('pause')) close(onCarryOn);
  });

  function close(then: () => void) {
    cancelAnimationFrame(frame);
    closeMenu();
    card.remove();
    gameAudio().setPaused(false);
    then();
  }
}
