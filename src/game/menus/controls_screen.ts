import { cfg } from '../../content/config.ts';
import { type ControlAction, namesIn } from '../../core/input.ts';
import { el } from '../../../tools/shared/dom.ts';
import { colorOfPerson } from '../../presentation/match/player.ts';
import { twoNow } from '../arcade/two.ts';
import type { ChoiceStore } from '../input/choice.ts';
import { devicePicture, deviceShort } from '../input/device_pictures.ts';
import { readGamepads } from '../input/gamepads.ts';
import type { Device, Hands, Input } from '../input/input.ts';
import { keyCap, padCap } from '../input/key_caps.ts';
import { keyName } from '../input/names.ts';
import { profiles } from '../profiles/profiles.ts';
import { gameAudio } from '../sound.ts';
import { openMenu } from './navigate.ts';

const label = (action: ControlAction) => cfg(`controls.actions.${action}`);

/**
 * Pick a preset, or give an action another key. Everything is remembered at once, so there is no Save. Two people have a tab each, with only
 * what they play on.
 */
export function openControls(root: HTMLElement, { input, onClose }: { input: Input; onClose: () => void }) {
  const people = twoNow() ? profiles.last().slice(0, input.seats.all.length) : [];
  const isShared = people.length > 1;
  /** Whose controls are shown. */
  let person = 0;
  let hands: Hands = isShared ? input.handsOf(0) : input;
  /** The number of the gamepad to listen to. On her own it is any of them. */
  const padNow = () => {
    const seat = isShared ? input.seats.all[person] : undefined;
    return readGamepads(typeof seat === 'number' ? seat : undefined);
  };
  let device: Device = isShared || readGamepads().connected ? hands.lastUsed() : 'keyboard';
  /** The other person, if they are at the same keyboard: only then can the two want the same key. */
  const rival = () => {
    const isOnHalf = (seat: unknown) => seat === 'left' || seat === 'right';
    return isShared && input.seats.all.every(isOnHalf) ? { name: people[1 - person]?.name ?? '', keyboard: input.handsOf(1 - person).keyboard } : undefined;
  };
  /** Every key that is down, also one that does nothing. Many keyboards leave some out when several are held, and here that can be seen. */
  const held = new Set<string>();
  /** The action that gets the next key or button pressed. */
  let changing: ControlAction | undefined;
  /** Held at the last look, so the button that chose the action does not become its new button. */
  let padDown: ReadonlySet<number> = new Set();
  let padConnected = false;

  const tabs = el('nav', { className: 'whose', hidden: !isShared, ariaLabel: 'Whose controls' });
  const presets = el('div', { className: 'presets' });
  const down = el('p', { className: 'down', ariaLabel: 'Held now' });
  const actions = el('div', { className: 'keys' });
  const message = el('p', { className: 'message' });
  message.setAttribute('role', 'status');
  const putBack = el('button', { type: 'button', textContent: 'Put it back' });
  const done = el('button', { type: 'button', className: 'yellow', textContent: 'Done' });
  root.replaceChildren(
    el('section', { className: 'controls' },
      el('h1', { className: 'dialog-title', textContent: 'Controls' }), tabs, presets, message, actions, el('footer', {}, putBack, down, done)),
  );

  const say = (text: string) => { message.textContent = text; };

  function sayWhatToDo() {
    if (device === 'keyboard') say('Choose something to give it a new key.');
    else if (padNow().connected) say('Choose something to give it a new button.');
    else say('No gamepad yet. Plug one in, then press any button on it.');
  }

  function tabButtons() {
    return people.map(({ name }, i) => {
      const seat = input.seats.all[i] ?? 'keyboard';
      const button = el('button', { type: 'button', id: `whose-${i}` });
      button.innerHTML = devicePicture(seat);
      button.append(el('b', {}, name), el('small', {}, deviceShort(seat)));
      button.style.setProperty('--person', colorOfPerson(i));
      if (i === person) button.setAttribute('aria-current', 'true');
      button.addEventListener('click', () => turnTo(i));
      return button;
    });
  }

  function turnTo(to: number) {
    person = to;
    hands = input.handsOf(to);
    device = hands.lastUsed();
    changing = undefined;
    draw();
    sayWhatToDo();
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

  function actionButtons<Key>(store: ChoiceStore<Key>, capOf: (hands: Hands, key: Key) => HTMLElement) {
    return namesIn(store.bindings()).map((action) => {
      const keys = store.bindings()[action];
      const names = keys.map((key) => store.nameOf(key) ?? '?');
      const caps = changing === action ? [el('kbd', {}, '?')] : keys.map((key) => {
        const cap = capOf(hands, key);
        cap.dataset.key = String(key);
        return cap;
      });
      const button = el('button', { type: 'button', id: `action-${action}` },
        el('span', { textContent: label(action) }), el('span', {}, ...caps));
      button.classList.toggle('changing', changing === action);
      button.addEventListener('click', () => {
        changing = action;
        padDown = padNow().down;
        draw();
        say(`Press the new ${device === 'keyboard' ? 'key' : 'button'} for ${label(action)}. Esc keeps ${names.join(' ')}.`);
      });
      return button;
    });
  }

  function draw() {
    const focused = document.activeElement?.id;
    if (isShared) tabs.replaceChildren(...tabButtons());
    const choices = [...(isShared && device !== 'keyboard' ? [] : presetButtons('keyboard', hands.keyboard)), ...(isShared && device !== 'gamepad' ? [] : presetButtons('gamepad', hands.gamepad))];
    presets.replaceChildren(...choices);
    // One is nothing to choose from.
    presets.hidden = choices.length < 2;
    actions.replaceChildren(...(device === 'keyboard' ? actionButtons(hands.keyboard, keyCap) : actionButtons(hands.gamepad, padCap)));
    putBack.disabled = !hands[device].isChanged();
    light();
    if (focused) document.getElementById(focused)?.focus();
  }

  /** Lights up whatever is held, on the card of what it does and once more at the bottom. */
  function light() {
    const pad = padNow().down;
    const isHeld = (key: string) => (device === 'keyboard' ? held.has(key) : pad.has(Number(key)));
    for (const cap of actions.querySelectorAll<HTMLElement>('kbd')) cap.classList.toggle('held', cap.dataset.key !== undefined && isHeld(cap.dataset.key));
    const caps = device === 'keyboard' ? [...held].filter((key) => keyName(key)).map((key) => keyCap(hands, key)) : [...pad].filter((button) => hands.gamepad.nameOf(button)).map((button) => padCap(hands, button));
    for (const cap of caps) cap.classList.add('held');
    down.replaceChildren(...(caps.length ? caps : [device === 'keyboard' ? 'Hold some keys to test them' : 'Hold a button to test it']));
  }

  /** Whatever changed for the other one at the same keyboard, in a few words. */
  function forTheOther(change: () => void): string | undefined {
    const other = rival();
    const before = other?.keyboard.bindings();
    change();
    const after = other?.keyboard.bindings();
    if (!other || !before || !after) return undefined;
    const [action] = namesIn(after).filter((each) => after[each].join() !== before[each].join());
    return action && `${other.name}'s ${label(action)} is now ${after[action].map((key) => other.keyboard.nameOf(key)).join(' ')}.`;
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
    const theirs = forTheOther(() => store.change(action, key));
    changing = undefined;
    gameAudio().play('menu-pick');
    draw();
    if (theirs) return say(`Swapped! ${theirs}`);
    const swappedTo = swapped && store.bindings()[swapped].map((other) => store.nameOf(other)).join(' ');
    say(swapped
      ? `Swapped! ${name} was ${label(swapped)}, so ${label(swapped)} is now ${swappedTo}.`
      : `${label(action)} is now ${name}.`);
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
    else if (device === 'keyboard') use(hands.keyboard, changing, event.code);
    else say(`Press a button on the gamepad for ${label(changing)}, or Esc to stop.`);
  }

  function onClick(event: MouseEvent) {
    if (changing && event.target instanceof Element && !event.target.closest('button')) stopChanging();
  }

  /** True while a gamepad press belongs to the action being changed and not to the menu. */
  function watchGamepad(): boolean {
    const pad = padNow();
    const pressed = [...pad.down].find((button) => !padDown.has(button));
    if (device === 'gamepad' && (pressed !== undefined || pad.down.size !== padDown.size)) light();
    padDown = pad.down;
    if (pad.connected !== padConnected) {
      padConnected = pad.connected;
      if (!changing) sayWhatToDo();
    }
    if (!changing) return false;
    if (pressed !== undefined) {
      if (device === 'gamepad') use(hands.gamepad, changing, pressed);
      else stopChanging();
    }
    return true;
  }

  putBack.addEventListener('click', () => {
    changing = undefined;
    const store = hands[device];
    const theirs = forTheOther(store.putBack);
    draw();
    // It is greyed out now, and a greyed-out button loses the focus.
    done.focus();
    say(`Back to ${store.presets()[store.preset()]?.label}. ${theirs ?? ''}`);
  });

  draw();
  sayWhatToDo();
  root.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey, { capture: true });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  const close = () => {
    closeMenu();
    root.removeEventListener('click', onClick);
    window.removeEventListener('keydown', onKey, { capture: true });
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    root.replaceChildren();
    onClose();
  };
  done.addEventListener('click', close, { once: true });
  const closeMenu = openMenu(root, { input, isBusy: watchGamepad, triesKeys: true, back: close, turnPage: () => { if (isShared) turnTo(1 - person); } });
}
