import { el } from '../../../../tools/shared/dom.ts';
import type { ChoiceStore } from '../../input/choice.ts';
import { devicePicture } from '../../input/device_pictures.ts';
import type { Device } from '../../input/input.ts';
import { openMenu } from '../navigate.ts';
import { pictureButton } from '../pieces/button.ts';
import { choiceCard } from '../pieces/card.ts';
import { answerOnce, questionPage } from '../pieces/page.ts';
import { openChangeButtons } from './change_buttons.ts';
import type { SettingsPage } from './settings.ts';
import { createWhose, keepingTheRing, type Whose } from './whose.ts';

/** Which keys or buttons to play with, all at once. One by one is a page further. Two people have a tab each. */
export function openControls(menu: HTMLElement, { input, onBack }: SettingsPage, whose: Whose = createWhose(input), isBack = false): void {
  const answer = answerOnce(() => closeMenu());
  const presets = el('div', { className: 'presets' });
  const message = el('p', { className: 'message' });
  message.setAttribute('role', 'status');
  const change = pictureButton('Change buttons', 'controller', 'purple', () => answer(() =>
    openChangeButtons(menu, { input, onBack: () => openControls(menu, { input, onBack }, whose, true) }, whose)));
  const putBack = pictureButton('Put it back', 'again', 'purple', () => {
    const said = whose.putBack();
    draw();
    message.replaceChildren(...said);
  });
  const tabs = whose.tabs(draw);

  function presetCards<Key>(kind: Device, store: ChoiceStore<Key>) {
    return Object.entries(store.presets()).map(([id, preset]) => {
      const isPicked = kind === whose.device() && id === store.preset();
      const card = choiceCard({ name: preset.label, picture: devicePicture(kind === 'keyboard' ? 'keyboard' : 0) }, isPicked, () => {
        whose.setDevice(kind);
        store.pick(id);
        draw();
      });
      card.id = `preset-${id}`;
      return card;
    });
  }

  let isPadThere = false;
  function draw() {
    keepingTheRing(() => {
      const [hands, device] = [whose.hands(), whose.device()];
      tabs.draw();
      const cards = [...(whose.isShared && device !== 'keyboard' ? [] : presetCards('keyboard', hands.keyboard)), ...(whose.isShared && device !== 'gamepad' ? [] : presetCards('gamepad', hands.gamepad))];
      presets.replaceChildren(...cards);
      // One is nothing to choose from.
      presets.hidden = cards.length < 2;
      putBack.hidden = putBack.disabled = !hands[device].isChanged();
      isPadThere = whose.pad().connected;
      message.textContent = device === 'gamepad' && !isPadThere ? 'No controller yet. Plug one in, then press any button on it.' : '';
    }, () => change);
  }
  draw();
  const { element } = questionPage(menu, input, 'Controls', el('div', { className: 'controls' }, tabs.element, presets, message, change, putBack));
  const closeMenu = openMenu(element, {
    input, turnPage: tabs.turn, back: () => answer(onBack),
    isBusy() {
      if (whose.pad().connected !== isPadThere) draw();
      return false;
    },
  });
  (isBack ? change : presets.hidden ? change : presets.querySelector<HTMLElement>('[aria-current]'))?.focus();
}
