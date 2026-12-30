import { el } from '../../../tools/shared/dom.ts';
import { cameraView, cameraViewIds } from '../../content/lookup.ts';
import type { VolumeName } from '../../presentation/audio/volumes.ts';
import type { Input } from '../input/input.ts';
import { type Settings, settings } from '../settings.ts';
import { gameAudio, volumes } from '../sound.ts';
import { changePlayerRows } from './change_player.ts';
import { openMenu } from './navigate.ts';
import './settings_card.css';

const VOLUMES: readonly (readonly [VolumeName, string])[] = [
  ['everything', 'Everything'], ['music', 'Music'], ['effects', 'Game sounds'], ['crowd', 'Crowd'],
];
/** What to play to hear how loud something is now. Music goes on for as long as this is open instead. */
const TRY_IT: Readonly<Record<Exclude<VolumeName, 'music'>, string>> = { everything: 'kick', effects: 'kick', crowd: 'crowd-cheer' };
const TRY_EVERY_MS = 250;
const MUSIC = ['match-music', 'menu-music'];

const ICONS = {
  sound: '<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500Z" /><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />',
  playing: '<circle cx="12" cy="12" r="9.500" /><path d="M12 7.500 16.300 10.600 14.700 15.700H9.300L7.700 10.600Z" />',
  picture: '<path d="M2.500 12Q12 1.500 21.500 12 12 22.500 2.500 12Z" /><circle cx="12" cy="12" r="3" />',
};

function group(title: string, icon: string, ...rows: HTMLElement[]) {
  const heading = el('h2', {}, title);
  heading.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`);
  return el('div', { className: 'group' }, heading, ...rows);
}

/** `share` is from 0 to 1. She sees ten steps. */
function slider(name: string, share: number, onMove: (share: number) => void) {
  const input = el('input', { type: 'range', min: '0', max: '10', step: '1', value: String(Math.round(share * 10)) });
  const fill = () => input.style.setProperty('--full', `${Number(input.value) * 10}%`);
  fill();
  input.addEventListener('input', () => {
    fill();
    onMove(Number(input.value) / 10);
  });
  return el('label', { className: 'slide' }, el('span', {}, name), input);
}

/** A button that is lit while it is on. `refresh` looks again, for when something else has changed it. */
function toggle(name: string, isOn: () => boolean, onPress: () => void) {
  const button = el('button', { type: 'button' }, name);
  const refresh = () => button.setAttribute('aria-pressed', String(isOn()));
  refresh();
  button.addEventListener('click', onPress);
  return { button, refresh };
}

/** How loud and how lively. Everything is remembered at once, so there is no Save. */
export function openSettings(root: HTMLElement, { input, onClose }: { input: Input; onClose: () => void }) {
  const audio = gameAudio();
  let lastTry = -Infinity;
  let ourMusic = false;

  function hear(name: VolumeName) {
    if (name === 'music') {
      if (MUSIC.some(audio.isPlaying)) return;
      ourMusic = true;
      audio.play('menu-music');
    } else if (performance.now() - lastTry > TRY_EVERY_MS) {
      lastTry = performance.now();
      audio.play(TRY_IT[name]);
    }
  }

  const muted = toggle('No sound', () => volumes.get().muted, () => {
    volumes.set({ muted: !volumes.get().muted });
    muted.refresh();
  });
  const look = <Name extends keyof Settings>(name: string, setting: Name, value: Settings[Name], other = value) =>
    toggle(name, () => settings.get()[setting] === value, () => {
      settings.set({ [setting]: settings.get()[setting] === value ? other : value });
      refreshLooks();
    });
  const best = look('Best picture', 'quality', 'high');
  const smooth = look('Fastest', 'quality', 'low');
  const calm = look('Calmer picture', 'calm', true, false);
  const help = look('Help to the ball', 'ballHelp', true, false);
  const views = cameraViewIds().map((id) => look(cameraView(id).label, 'view', id));
  function refreshLooks() {
    for (const { refresh } of [best, smooth, calm, help, ...views]) refresh();
    // The camera stays still then. What she chose is kept.
    for (const { button } of views) button.disabled = settings.get().calm;
  }
  refreshLooks();

  const done = el('button', { type: 'button', className: 'yellow' }, 'Done');
  root.replaceChildren(el('section', { className: 'controls settings', ariaLabel: 'Settings' },
    el('h1', { className: 'dialog-title' }, 'Settings'),
    el('div', { className: 'groups' },
      group('Sound', ICONS.sound,
        ...VOLUMES.map(([name, text]) => slider(text, volumes.get()[name], (share) => {
          // She moved it to hear something.
          volumes.set({ [name]: share, muted: false, ...(name === 'music' ? { musicOff: false } : {}) });
          muted.refresh();
          hear(name);
        })),
        muted.button),
      group('Picture', ICONS.picture,
        el('div', { className: 'either' }, best.button, smooth.button),
        slider('Fireworks', settings.get().effects, (effects) => settings.set({ effects })),
        slider('Shaking', settings.get().shake, (shake) => settings.set({ shake })),
        el('div', { className: 'views', role: 'group', ariaLabel: 'Camera' },
          el('span', {}, 'Camera'), ...views.map(({ button }) => button)),
        calm.button),
      group('Playing', ICONS.playing, help.button, ...changePlayerRows())),
    el('footer', {}, done)));

  const close = () => {
    closeMenu();
    if (ourMusic) audio.stop('menu-music');
    root.replaceChildren();
    onClose();
  };
  done.addEventListener('click', close, { once: true });
  const closeMenu = openMenu(root, { input, back: close });
}
