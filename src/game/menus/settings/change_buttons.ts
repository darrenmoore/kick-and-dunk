import { el } from '../../../../tools/shared/dom.ts';
import { type ControlAction, namesIn } from '../../../core/input.ts';
import type { ChoiceStore } from '../../input/choice.ts';
import type { Hands } from '../../input/input.ts';
import { keyCap, padCap } from '../../input/key_caps.ts';
import { keyName } from '../../input/names.ts';
import { gameAudio } from '../../sound.ts';
import { openMenu } from '../navigate.ts';
import { pictureButton } from '../pieces/button.ts';
import { questionPage } from '../pieces/page.ts';
import type { SettingsPage } from './settings.ts';
import { inARow, keepingTheRing, label, type Whose, type Words } from './whose.ts';

/** Another key or button for one thing. Everything is remembered at once, so there is no Save. */
export function openChangeButtons(menu: HTMLElement, { input, onBack }: SettingsPage, whose: Whose): void {
  /** Every key that is down, also one that does nothing. Many keyboards leave some out when several are held, and here that can be seen. */
  const held = new Set<string>();
  /** The action that gets the next key or button pressed. */
  let changing: ControlAction | undefined;
  /** Held at the last look, so the button that chose the action does not become its new button. */
  let padDown: ReadonlySet<number> = new Set();
  let padConnected = false;

  const down = el('p', { className: 'down', ariaLabel: 'Held now' });
  const actions = el('div', { className: 'keys' });
  const message = el('p', { className: 'message' });
  message.setAttribute('role', 'status');
  const say = (...words: Words) => message.replaceChildren(...words);
  const tabs = whose.tabs(() => {
    changing = undefined;
    draw();
    sayWhatToDo();
  });
  const putBack = pictureButton('Put it back', 'again', 'purple', () => {
    changing = undefined;
    const said = whose.putBack();
    draw();
    say(...said);
  });

  function sayWhatToDo() {
    if (whose.device() === 'keyboard') say('Choose something to give it a new key.');
    else if (whose.pad().connected) say('Choose something to give it a new button.');
    else say('No controller yet. Plug one in, then press any button on it.');
  }

  function actionButtons<Key>(store: ChoiceStore<Key>, capOf: (hands: Hands, key: Key) => HTMLElement) {
    return namesIn(store.bindings()).map((action) => {
      const keys = store.bindings()[action];
      const caps = changing === action ? [el('kbd', {}, '?')] : keys.map((key) => {
        const cap = capOf(whose.hands(), key);
        cap.dataset.key = String(key);
        return cap;
      });
      const button = el('button', { type: 'button', id: `action-${action}`, className: 'action' },
        el('span', { textContent: label(action) }), el('span', {}, ...caps));
      button.classList.toggle('changing', changing === action);
      button.addEventListener('click', () => {
        changing = action;
        padDown = whose.pad().down;
        draw();
        const [isKeys, name] = [whose.device() === 'keyboard', whose.name()];
        const what = `${name === undefined ? 'Press' : `${name}, press`} the new ${isKeys ? 'key' : 'button'} for ${label(action)}`;
        const old = inARow(keys.map((key) => capOf(whose.hands(), key)));
        if (isKeys) say(`${what}. `, el('kbd', {}, 'Esc'), ' keeps ', ...old, '.');
        else say(`${what}, or `, ...old, ' to keep it.');
      });
      return button;
    });
  }

  function draw() {
    const { keyboard, gamepad } = whose.hands();
    const [isKeys, isChanged] = [whose.device() === 'keyboard', whose.hands()[whose.device()].isChanged()];
    keepingTheRing(() => {
      tabs.draw();
      actions.replaceChildren(...(isKeys ? actionButtons(keyboard, keyCap) : actionButtons(gamepad, padCap)), ...(isChanged ? [putBack] : []));
      // Beside Put it back, which is what may have gone.
    }, () => actions.querySelector<HTMLElement>('button:last-of-type'));
    light();
  }

  /** Lights up whatever is held, on the card of what it does and once more at the bottom. */
  function light() {
    const [hands, isKeys, pad] = [whose.hands(), whose.device() === 'keyboard', whose.pad().down];
    const isHeld = (key: string) => (isKeys ? held.has(key) : pad.has(Number(key)));
    for (const cap of actions.querySelectorAll<HTMLElement>('kbd')) cap.classList.toggle('held', cap.dataset.key !== undefined && isHeld(cap.dataset.key));
    const caps = isKeys ? [...held].filter((key) => keyName(key)).map((key) => keyCap(hands, key)) : [...pad].filter((button) => hands.gamepad.nameOf(button)).map((button) => padCap(hands, button));
    for (const cap of caps) cap.classList.add('held');
    down.replaceChildren(...(caps.length ? caps : [isKeys ? 'Hold some keys to test them' : 'Hold a button to test it']));
  }

  function stopChanging() {
    changing = undefined;
    gameAudio().play('menu-back');
    draw();
    sayWhatToDo();
  }

  function use<Key>(store: ChoiceStore<Key>, capOf: (hands: Hands, key: Key) => HTMLElement, action: ControlAction, key: Key) {
    if (store.nameOf(key) === undefined) return say('That one has another job. Try a different one.');
    const before = store.bindings();
    // Run faster may have two, and would lose the other one.
    if (before[action].includes(key)) return stopChanging();
    const cap = () => capOf(whose.hands(), key);
    const swapped = namesIn(before).find((other) => other !== action && before[other].includes(key));
    const theirs = whose.forTheOther(() => store.change(action, key));
    changing = undefined;
    gameAudio().play('menu-pick');
    draw();
    if (theirs) return say('Swapped! ', ...theirs);
    if (!swapped) return say(`${label(action)} is now `, cap(), '.');
    const swappedTo = store.bindings()[swapped].map((other) => capOf(whose.hands(), other));
    say('Swapped! ', cap(), ` was ${label(swapped)}, so ${label(swapped)} is now `, ...inARow(swappedTo), '.');
  }

  function onKeyUp(event: KeyboardEvent) {
    // Some browsers press the button only now.
    if (event.code === 'Space') event.preventDefault();
    if (held.delete(event.code)) light();
  }
  /** The keys may come up while another window has the keyboard. */
  function onBlur() {
    held.clear();
    light();
  }

  function onKey(event: KeyboardEvent) {
    if (!event.repeat) {
      held.add(event.code);
      light();
    }
    // It is one of the keys to try out, so it must not press whatever is chosen.
    if (event.code === 'Space') event.preventDefault();
    if (!changing) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    // Holding the Enter that chose the action repeats it.
    if (event.repeat) return;
    if (event.code === 'Escape') stopChanging();
    else if (whose.device() === 'keyboard') use(whose.hands().keyboard, keyCap, changing, event.code);
    else say(`Press a button on the controller for ${label(changing)}, or `, el('kbd', {}, 'Esc'), ' to stop.');
  }

  function onClick(event: MouseEvent) {
    if (changing && event.target instanceof Element && !event.target.closest('button')) stopChanging();
  }

  /** True while a gamepad press belongs to the action being changed and not to the menu. */
  function watchGamepad(): boolean {
    const pad = whose.pad();
    const isStopped = whose.otherGoesBack();
    const isPads = whose.device() === 'gamepad';
    const pressed = [...pad.down].find((button) => !padDown.has(button));
    if (isPads && (pressed !== undefined || pad.down.size !== padDown.size)) light();
    padDown = pad.down;
    if (pad.connected !== padConnected) {
      padConnected = pad.connected;
      if (!changing) sayWhatToDo();
    }
    if (!changing) return false;
    if (pressed !== undefined) {
      if (isPads) use(whose.hands().gamepad, padCap, changing, pressed);
      else stopChanging();
    } else if (isStopped) stopChanging();
    return true;
  }

  draw();
  sayWhatToDo();
  const { element } = questionPage(menu, input, 'Change buttons', el('div', { className: 'controls change-buttons' }, tabs.element, message, actions, down));
  element.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey, { capture: true });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  const closeMenu = openMenu(element, {
    input, isBusy: watchGamepad, triesKeys: true, turnPage: tabs.turn,
    back() {
      closeMenu();
      window.removeEventListener('keydown', onKey, { capture: true });
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      onBack();
    },
  });
  actions.querySelector('button')?.focus();
}
