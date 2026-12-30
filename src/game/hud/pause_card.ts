import { byId, el } from '../../../tools/shared/dom.ts';
import { twoNow } from '../arcade/two.ts';
import type { Input } from '../input/input.ts';
import { openControls } from '../menus/controls_screen.ts';
import { openMenu } from '../menus/navigate.ts';
import { openSettings } from '../menus/settings_card.ts';
import { gameNumber } from '../saved/game_number.ts';
import { gameAudio, volumes } from '../sound.ts';

/** A card over the stopped game, in silence. It stays until something on it is chosen. */
export function openPauseCard(parent: HTMLElement, { input, game, title, isBack = false, onCarryOn, onStop }: {
  input: Input;
  /** From one of its own pages, and not from play. */
  isBack?: boolean;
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
  const stop = button('Stop playing', () => close(onStop));
  stop.className = 'stop';
  const sound = button(soundText(), () => {
    volumes.set({ muted: !volumes.get().muted });
    sound.textContent = soundText();
  });
  const andBack = { input, onClose: () => openPauseCard(parent, { input, game, title, isBack: true, onCarryOn, onStop }) };
  const heading = el('h2', { className: 'dialog-title' }, '');
  const showTitle = () => {
    const text = title?.() ?? 'Having a rest';
    if (heading.textContent !== text) heading.textContent = text;
  };
  showTitle();
  const card = el('section', { className: 'pause-card resting', ariaLabel: 'Paused' },
    heading,
    carryOn,
    // With sound, or she could not hear what the sliders do.
    button('Settings', () => close(() => openSettings(byId('menu', HTMLElement), andBack))),
    button('Controls', () => close(() => openControls(byId('menu', HTMLElement), andBack), true)),
    sound,
    stop,
    gameNumber(game));
  parent.append(card);
  gameAudio().setPaused(true);
  const closeMenu = openMenu(card, { input, midPlay: !isBack && twoNow() !== undefined, back: () => close(onCarryOn) });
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
