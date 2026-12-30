import type { VolumeName } from '../../../presentation/audio/volumes.ts';
import { gameAudio, volumes } from '../../sound.ts';
import { openMenu } from '../navigate.ts';
import type { Icon } from '../pieces/icons.ts';
import { questionPage } from '../pieces/page.ts';
import { rows, sliderRow, switchRow } from '../pieces/rows.ts';
import type { SettingsPage } from './settings.ts';

const VOLUMES: readonly { of: VolumeName; name: string; icon: Icon }[] = [
  { of: 'everything', name: 'Everything', icon: 'sound' },
  { of: 'music', name: 'Music', icon: 'music' },
  { of: 'effects', name: 'Game sounds', icon: 'ball' },
  { of: 'crowd', name: 'Crowd', icon: 'two' },
];
/** What to play to hear how loud something is now. Music goes on for as long as this is open instead. */
const TRY_IT: Readonly<Record<Exclude<VolumeName, 'music'>, string>> = { everything: 'kick', effects: 'kick', crowd: 'crowd-cheer' };
const TRY_EVERY_MS = 250;
const MUSIC = ['match-music', 'menu-music'];

export function openSound(menu: HTMLElement, { input, onBack }: SettingsPage): void {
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

  const noMusic = switchRow({ name: 'Music off', icon: 'noMusic' }, () => volumes.get().musicOff, () => {
    // She switches it on again to hear it.
    change(volumes.get().musicOff ? { musicOff: false, muted: false } : { musicOff: true });
  });
  const muted = switchRow({ name: 'No sound', icon: 'noSound' }, () => volumes.get().muted, () => change({ muted: !volumes.get().muted }));
  function change(to: Parameters<typeof volumes.set>[0]) {
    volumes.set(to);
    noMusic.refresh();
    muted.refresh();
  }

  const sliders = VOLUMES.map(({ of, name, icon }) => sliderRow(name, icon, volumes.get()[of], (share) => {
    // She moved it to hear something.
    change({ [of]: share, muted: false, ...(of === 'music' ? { musicOff: false } : {}) });
    hear(of);
  }));
  const { element } = questionPage(menu, input, 'Sound', rows(...sliders, noMusic.element, muted.element));
  const closeMenu = openMenu(element, {
    input,
    back() {
      closeMenu();
      if (ourMusic) audio.stop('menu-music');
      onBack();
    },
  });
}
