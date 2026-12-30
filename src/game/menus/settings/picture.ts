import { cameraView, cameraViewIds } from '../../../content/lookup.ts';
import { type Settings, settings } from '../../settings.ts';
import { gameAudio } from '../../sound.ts';
import type { Icon } from '../pieces/icons.ts';
import { choiceRow, rows, sliderRow, switchRow } from '../pieces/rows.ts';
import { pageWithChoices } from './choices.ts';
import type { SettingsPage } from './settings.ts';

/** The pitch, with a frame round as much of it as is seen. */
const viewPicture = (id: string): string => {
  const { near } = cameraView(id);
  const [width, height] = [96 * near, 52 * near];
  return `<svg viewBox="0 0 120 68" aria-hidden="true"><path fill="#3f9b3f" d="M-60-60H180V130H-60Z" /><path fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" d="M12 8H108V60H12ZM60 8V60M72 34A12 12 0 1 1 48 34 12 12 0 0 1 72 34Z" />
    <circle cx="60" cy="36" r="5" fill="#1f5fe0" /><rect x="${60 - width / 2}" y="${34 - height / 2}" width="${width}" height="${height}" rx="4" fill="none" stroke="#2a1259" stroke-width="7" /><rect x="${60 - width / 2}" y="${34 - height / 2}" width="${width}" height="${height}" rx="4" fill="none" stroke="#ffd21f" stroke-width="4" /></svg>`;
};

/** How strong the picture is, and where it is seen from. */
export function openPicture(menu: HTMLElement, { input, onBack }: SettingsPage): void {
  const look = <Name extends keyof Settings>(name: string, icon: Icon, setting: Name, value: Settings[Name], other = value) =>
    switchRow({ name, icon }, () => settings.get()[setting] === value, () => {
      settings.set({ [setting]: settings.get()[setting] === value ? other : value });
      refresh();
    });
  const slider = (name: string, icon: Icon, setting: 'effects' | 'shake') => sliderRow(name, icon, settings.get()[setting], (share) => {
    settings.set({ [setting]: share });
    gameAudio().play('menu-move');
  });
  const best = look('Best picture', 'star', 'quality', 'high');
  const smooth = look('Fastest', 'bolt', 'quality', 'low');
  const calm = look('Calmer picture', 'calm', 'calm', true, false);
  const camera = choiceRow({ name: 'Camera', icon: 'camera' }, () => page.choose(camera.element, {
    question: 'Where do you look from?',
    options: cameraViewIds().map((id) => ({ id, name: cameraView(id).label, picture: viewPicture(id), wide: true })),
    picked: settings.get().view,
    onPick(view) {
      settings.set({ view });
      refresh();
    },
  }));
  function refresh() {
    for (const each of [best, smooth, calm]) each.refresh();
    // The camera stays still then. What she chose is kept.
    camera.element.disabled = settings.get().calm;
    camera.show(settings.get().calm ? 'Calmer picture is on' : cameraView(settings.get().view).label);
  }
  refresh();

  const page = pageWithChoices(menu, input, 'Picture', onBack, rows(
    best.element,
    smooth.element,
    slider('Fireworks', 'fireworks', 'effects'),
    slider('Shaking', 'shaking', 'shake'),
    camera.element,
    calm.element));
}
