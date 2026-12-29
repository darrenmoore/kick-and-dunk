import { cfg } from '../../content/config.ts';
import { type ControlAction, namesIn } from '../../core/input.ts';
import { el } from '../../../tools/shared/dom.ts';
import type { ChoiceStore } from '../input/choice.ts';
import { readGamepads } from '../input/gamepads.ts';
import type { Device, Input } from '../input/input.ts';
import { keyCap, padCap } from '../input/key_caps.ts';
import { gameAudio } from '../sound.ts';
import { openMenu } from './navigate.ts';

const label = (action: ControlAction) => cfg(`controls.actions.${action}`);

/** Pick a preset, or give an action another key. Everything is remembered at once, so there is no Save. */
export function openControls(root: HTMLElement, { input, onClose }: { input: Input; onClose: () => void }) {
  let device: Device = readGamepads().connected ? input.lastUsed() : 'keyboard';
  /** The action that gets the next key or button pressed. */
  let changing: ControlAction | undefined;
  /** Held at the last look, so the button that chose the action does not become its new button. */
  let padDown: ReadonlySet<number> = new Set();
  let padConnected = false;

  const presets = el('div', { className: 'presets' });
  const actions = el('div', { className: 'keys' });
  const message = el('p', { className: 'message' });
  message.setAttribute('role', 'status');
  const putBack = el('button', { type: 'button', textContent: 'Put it back' });
  const done = el('button', { type: 'button', className: 'yellow', textContent: 'Done' });
  done.dataset.back = '';
  root.replaceChildren(
    el('section', { className: 'controls' },
      el('h1', { textContent: 'Controls' }), presets, message, actions, el('footer', {}, putBack, done)),
  );

  const say = (text: string) => { message.textContent = text; };

  function sayWhatToDo() {
    if (device === 'keyboard') say('Choose something to give it a new key.');
    else if (readGamepads().connected) say('Choose something to give it a new button.');
    else say('No gamepad yet. Plug one in, then press any button on it.');
  }

  function presetButtons<Key>(kind: Device, store: ChoiceStore<Key>) {
    return Object.entries(store.presets()).map(([id, preset]) => {
      const button = el('button', { type: 'button', id: `preset-${id}`, textContent: preset.label });
      button.setAttribute('aria-pressed', String(kind === device && id === store.preset()));
      button.addEventListener('click', () => {
        device = kind;
        changing = undefined;
        store.pick(id);
        draw();
        sayWhatToDo();
      });
      return button;
    });
  }

  function actionButtons<Key>(store: ChoiceStore<Key>, capOf: (input: Input, key: Key) => HTMLElement) {
    return namesIn(store.bindings()).map((action) => {
      const keys = store.bindings()[action];
      const names = keys.map((key) => store.nameOf(key) ?? '?');
      const caps = changing === action ? [el('kbd', {}, '?')] : keys.map((key) => capOf(input, key));
      const button = el('button', { type: 'button', id: `action-${action}` },
        el('span', { textContent: label(action) }), el('span', {}, ...caps));
      button.classList.toggle('changing', changing === action);
      button.addEventListener('click', () => {
        changing = action;
        padDown = readGamepads().down;
        draw();
        say(`Press the new ${device === 'keyboard' ? 'key' : 'button'} for ${label(action)}. Esc keeps ${names.join(' ')}.`);
      });
      return button;
    });
  }

  function draw() {
    const focused = document.activeElement?.id;
    presets.replaceChildren(...presetButtons('keyboard', input.keyboard), ...presetButtons('gamepad', input.gamepad));
    actions.replaceChildren(...(device === 'keyboard' ? actionButtons(input.keyboard, keyCap) : actionButtons(input.gamepad, padCap)));
    putBack.disabled = !input[device].isChanged();
    if (focused) document.getElementById(focused)?.focus();
  }

  function stopChanging() {
    changing = undefined;
    gameAudio().play('menu-back');
    draw();
    sayWhatToDo();
  }

  function use<Key>(store: ChoiceStore<Key>, action: ControlAction, key: Key) {
    const name = store.nameOf(key);
    if (name === undefined) return say('That one has another job. Try a different one.');
    const before = store.bindings();
    const swapped = namesIn(before).find((other) => other !== action && before[other].includes(key));
    store.change(action, key);
    changing = undefined;
    gameAudio().play('menu-pick');
    draw();
    const swappedTo = swapped && store.bindings()[swapped].map((other) => store.nameOf(other)).join(' ');
    say(swapped
      ? `Swapped! ${name} was ${label(swapped)}, so ${label(swapped)} is now ${swappedTo}.`
      : `${label(action)} is now ${name}.`);
  }

  function onKey(event: KeyboardEvent) {
    if (!changing) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    // Holding the Enter that chose the action repeats it.
    if (event.repeat) return;
    if (event.code === 'Escape') stopChanging();
    else if (device === 'keyboard') use(input.keyboard, changing, event.code);
    else say(`Press a button on the gamepad for ${label(changing)}, or Esc to stop.`);
  }

  function onClick(event: MouseEvent) {
    if (changing && event.target instanceof Element && !event.target.closest('button')) stopChanging();
  }

  /** True while a gamepad press belongs to the action being changed and not to the menu. */
  function watchGamepad(): boolean {
    const pad = readGamepads();
    const pressed = [...pad.down].find((button) => !padDown.has(button));
    padDown = pad.down;
    if (pad.connected !== padConnected) {
      padConnected = pad.connected;
      if (!changing) sayWhatToDo();
    }
    if (!changing) return false;
    if (pressed !== undefined) {
      if (device === 'gamepad') use(input.gamepad, changing, pressed);
      else stopChanging();
    }
    return true;
  }

  putBack.addEventListener('click', () => {
    changing = undefined;
    const store = input[device];
    store.putBack();
    draw();
    // It is greyed out now, and a greyed-out button loses the focus.
    done.focus();
    say(`Back to ${store.presets()[store.preset()]?.label}.`);
  });

  draw();
  sayWhatToDo();
  root.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey, { capture: true });
  const closeMenu = openMenu(root, {
    input,
    isBusy: watchGamepad,
    back() {
      closeMenu();
      root.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey, { capture: true });
      root.replaceChildren();
      onClose();
    },
  });
}
